import os

from fastapi import APIRouter, Body, HTTPException

from backend.core.llm import embed
from backend.core.rag import retrieve


APP_VERSION = os.getenv("APP_VERSION", "0.1.0")


router = APIRouter()


@router.get("/healthz")
def healthz():
    return {"ok": True, "version": APP_VERSION}


@router.get("/version")
def version():
    return {"version": APP_VERSION}


@router.post("/debug/retrieval")
async def debug_retrieval(payload: dict = Body(...)):
    q = payload.get("question", "").strip()
    collection = payload.get("collection", "").strip()
    k = int(payload.get("k", 8))
    if not collection or not q:
        raise HTTPException(
            status_code=400, detail="Campos requeridos: collection, question."
        )

    docs = retrieve(collection, q, embed_fn=lambda xs: embed(xs), k=k)
    # Devolvemos texto y metadatos para que veas si llegó algo útil
    return {
        "hits": [{"meta": d["meta"], "excerpt": (d["text"] or "")[:400]} for d in docs]
    }
