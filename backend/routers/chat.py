from fastapi import APIRouter

import backend.core.orchestrator as orch
from backend import demo
from backend.core.citas import select_quote, locate_quote
from backend.core.llm import chat as llm_chat
from backend.core.llm import embed, require_api_key
from backend.core.marcadores import process_markers, sentence_with_marker
from backend.core.rag import retrieve
from backend.errores import ApiError, InvalidDocIdError
from backend.schemas import ChatRequest, ChatResponse, ChunkUsed, Citation, Highlight
from backend.settings import get_settings
from backend.storage import has_file, pdf_path, validate_doc_id


router = APIRouter()


def _quote_highlight(collection: str, doc_id: str, page: int, quote: str) -> Highlight | None:
    try:
        validate_doc_id(doc_id)
    except InvalidDocIdError:
        return None
    if has_file(collection, doc_id):
        return locate_quote(pdf_path(collection, doc_id), page, quote)
    return None


@router.post("/chat", response_model=ChatResponse)
async def chat_rag(payload: ChatRequest) -> ChatResponse:
    try:
        q = payload.question.strip()
        collection = payload.collection.strip()
        if not q:
            raise ApiError(400, "empty_question", "Escribe una pregunta.")
        if get_settings().demo_mode:
            saved = demo.demo_answer(payload.suggestion_id)
            if saved is not None:
                return saved
            return ChatResponse(
                answer="", intent="demo_free_question", abstained=True,
                citations=[], chunks_used=[], metrics={},
            )
        if not collection:
            raise ApiError(400, "empty_collection", "El campo 'collection' es obligatorio.")

        require_api_key()

        def _retrieve(coll, query, k=8):
            return retrieve(coll, query, embed_fn=embed, k=k)

        def _complete(system, user):
            return llm_chat(
                [
                    {"role": "system", "content": system},
                    {"role": "user", "content": user},
                ]
            )

        out = orch.run_chat(q, collection, _retrieve, _complete)
        evidence = out["evidence"]
        answer, indices = process_markers(out["answer"], len(evidence))
        chunks_used = [ChunkUsed(**item) for item in out["chunks_used"]]
        citations = []
        for number, index in enumerate(indices, start=1):
            chunk = chunks_used[index - 1]
            sentence = sentence_with_marker(answer, number)
            quote = select_quote(evidence[index - 1].get("text") or "", sentence)
            citations.append(Citation(
                n=number,
                doc_id=chunk.doc_id,
                doc_title=chunk.doc,
                page=chunk.page,
                chunk_id=chunk.chunk_id,
                score=chunk.score,
                quote=quote,
                highlight=_quote_highlight(collection, chunk.doc_id, chunk.page, quote),
            ))

        return ChatResponse(
            answer=answer,
            intent=out["intent"],
            abstained=out["abstained"],
            citations=citations,
            chunks_used=chunks_used,
            metrics=out["metrics"],
        )

    except ApiError:
        raise
    except Exception as e:
        print("[/chat] ERROR:", repr(e))
        raise ApiError(
            500, "chat_failed", "Falló el chat. Revisa la consola del backend para el error exacto."
        ) from e
