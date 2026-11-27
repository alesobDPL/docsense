from fastapi import APIRouter

from backend.core.vectorstore import clear_collection, load_collection
from backend.errores import ApiError


router = APIRouter()


@router.get("/collections/{collection}/docs")
def list_docs(collection: str):
    try:
        docs, metas, ids = load_collection(collection)
        titles = sorted({(m.get("doc_title") or "").strip() for m in metas})
        return {"collection": collection, "docs": titles, "count": len(titles)}
    except ApiError:
        raise
    except Exception as e:
        # Evita 500 y entrega mensaje útil al frontend
        return {"collection": collection, "docs": [], "count": 0, "error": str(e)}


@router.delete("/collections/{collection}")
def clear(collection: str):
    clear_collection(collection)
    return {"ok": True, "cleared": collection}
