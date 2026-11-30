import json
import os

from fastapi import APIRouter, Request

from backend.core.llm import embed
from backend.core.rag import retrieve
from backend.errores import DemoReadOnlyError, InvalidRequestError
from backend.settings import get_settings


APP_VERSION = os.getenv("APP_VERSION", "0.1.0")


router = APIRouter()


@router.get("/healthz")
def healthz():
    return {"ok": True, "version": APP_VERSION}


@router.get("/version")
def version():
    return {"version": APP_VERSION}


@router.post("/debug/retrieval", openapi_extra={"requestBody": {
    "required": True, "content": {"application/json": {"schema": {"type": "object"}}},
}})
async def debug_retrieval(request: Request):
    if get_settings().demo_mode:
        raise DemoReadOnlyError()
    try:
        payload = await request.json()
    except (json.JSONDecodeError, UnicodeDecodeError) as error:
        raise InvalidRequestError("El cuerpo debe ser un objeto JSON.") from error
    if not isinstance(payload, dict):
        raise InvalidRequestError("El cuerpo debe ser un objeto JSON.")
    collection = payload.get("collection")
    question = payload.get("question")
    if not isinstance(collection, str) or not collection.strip():
        raise InvalidRequestError("La colección es obligatoria.")
    if not isinstance(question, str) or not question.strip():
        raise InvalidRequestError("La pregunta es obligatoria.")
    k = payload.get("k", 8)
    if type(k) is not int or not 1 <= k <= 20:
        raise InvalidRequestError("El parámetro k debe ser un entero entre 1 y 20.")

    docs = retrieve(collection.strip(), question.strip(), embed_fn=embed, k=k)
    # Devolvemos texto y metadatos para que veas si llegó algo útil
    return {
        "hits": [{"meta": d["meta"], "excerpt": (d["text"] or "")[:400]} for d in docs]
    }
