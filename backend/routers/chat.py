from fastapi import APIRouter, Body, HTTPException

import backend.core.orchestrator as orch
from backend.core.llm import chat as llm_chat
from backend.core.llm import embed, require_api_key
from backend.core.rag import retrieve
from backend.errores import ApiError


router = APIRouter()


@router.post("/chat")
async def chat_rag(payload: dict = Body(...)):
    try:
        q = payload.get("question", "").strip()
        collection = payload.get("collection", "").strip()
        if not collection:
            raise HTTPException(
                status_code=400, detail="El campo 'collection' es obligatorio."
            )
        if not q:
            raise HTTPException(
                status_code=400, detail="El campo 'question' es obligatorio."
            )

        require_api_key()

        def _retrieve(coll, query, k=8):
            return retrieve(coll, query, embed_fn=lambda xs: embed(xs), k=k)

        def _complete(system, user):
            return llm_chat(
                [
                    {"role": "system", "content": system},
                    {"role": "user", "content": user},
                ]
            )

        out = orch.run_chat(q, collection, _retrieve, _complete)

        # Tu heurística de reintento si no cita nada (opcional, ya lo hace el orquestador):
        if "(Doc:" not in out["answer"]:
            out = orch.run_chat(q, collection, _retrieve, _complete)

        return out

    except (ApiError, HTTPException):
        raise
    except Exception as e:
        print("[/chat] ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Falló el chat. Revisa la consola del backend para el error exacto.",
        )
