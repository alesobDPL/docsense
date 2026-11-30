import logging
import uuid
from io import BytesIO

import pdfplumber
from fastapi import APIRouter, Form, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.routing import APIRoute
from pdfminer.psparser import PSException
from starlette.exceptions import HTTPException

from backend.core.llm import embed, require_api_key
from backend.core.pdf import chunk_text
from backend.core.vectorstore import upsert_chunks
from backend.errores import ApiError, DemoReadOnlyError
from backend.schemas import IngestResponse
from backend.settings import get_settings
from backend.storage import _chunk_id, _sha1_hex, normalize_title, save_pdf, validate_collection


logger = logging.getLogger(__name__)


class _IngestRoute(APIRoute):
    def get_route_handler(self):
        handler = super().get_route_handler()

        async def handle(request):
            if get_settings().demo_mode:
                raise DemoReadOnlyError()
            try:
                return await handler(request)
            except ApiError:
                raise
            except RequestValidationError as error:
                raise ApiError(422, "invalid_form", "Completa la colección y adjunta los PDFs.") from error
            except HTTPException as error:
                raise ApiError(error.status_code, "invalid_form", "No se pudo leer el formulario de subida.") from error
            except Exception as error:
                logger.exception("Falló la indexación.")
                raise ApiError(500, "indexing_failed", "Falló la indexación del PDF.") from error

        return handle


router = APIRouter(route_class=_IngestRoute)


def _extract_chunks(data: bytes):
    with pdfplumber.open(BytesIO(data)) as pdf:
        for page_idx, page in enumerate(pdf.pages, start=1):
            text = page.extract_text()
            if text and text.strip():
                for chunk_idx, chunk in enumerate(chunk_text(text)):
                    yield page_idx, chunk_idx, chunk


@router.post("/ingest")
async def ingest(
    request: Request, collection: str = Form(""), files: list[UploadFile] | None = None
) -> IngestResponse:
    if not collection and "collection" not in await request.form():
        raise ApiError(400, "missing_collection", "El campo de colección es obligatorio.")
    collection = validate_collection(collection)
    if not files:
        raise ApiError(400, "missing_files", "Debes subir al menos un PDF.")
    max_files = get_settings().max_files
    if len(files) > max_files:
        raise ApiError(400, "too_many_files", f"Puedes subir hasta {max_files} PDFs.")

    require_api_key()
    chunks, metas, ids = [], [], []
    documents = {}
    for file in files:
        name = normalize_title(file.filename or f"doc-{uuid.uuid4()}.pdf")
        if not name.lower().endswith(".pdf"):
            raise ApiError(400, "not_pdf", f"El archivo '{name}' no es un PDF.")
        data = await file.read()
        if not data:
            raise ApiError(400, "empty_file", f"El archivo '{name}' está vacío.")
        if not data.startswith(b"%PDF"):
            raise ApiError(400, "not_pdf", f"El archivo '{name}' no es un PDF.")

        doc_id = _sha1_hex(data)
        if doc_id in documents:
            continue
        title = name[:-4].rstrip()
        try:
            extracted = list(_extract_chunks(data))
        except PSException as error:
            raise ApiError(400, "not_pdf", f"No se pudo leer el PDF '{name}'.") from error
        if not extracted:
            raise ApiError(400, "no_text", f"El PDF '{name}' no contiene texto extraíble.")

        documents[doc_id] = (title, data)
        for page_idx, chunk_idx, chunk in extracted:
            chunks.append(chunk)
            metas.append({
                "doc_title": title,
                "page": page_idx,
                "chunk_index": chunk_idx,
                "doc_id": doc_id,
            })
            ids.append(_chunk_id(doc_id, page_idx, chunk_idx, chunk))

    upsert_chunks(collection, chunks, metas, ids, embed_fn=embed)
    doc_ids = sorted(documents, key=lambda doc_id: documents[doc_id][0])
    for doc_id in doc_ids:
        save_pdf(collection, doc_id, documents[doc_id][1])
    return IngestResponse(
        ok=True,
        chunks=len(chunks),
        docs=[documents[doc_id][0] for doc_id in doc_ids],
        doc_ids=doc_ids,
    )
