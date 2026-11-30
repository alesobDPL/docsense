# backend/core/vectorstore.py
from backend.settings import get_settings

BACKEND = get_settings().vstore_backend.lower()

if BACKEND == "chroma":
    from .vstore_chroma import (
        upsert_chunks, query, load_collection, load_with_embeddings, clear_collection, list_collections
    )
else:
    # tu mini-store actual
    from .vstore_mini import (
        upsert_chunks, query, load_collection, load_with_embeddings, clear_collection, list_collections
    )


def collection_docs(collection: str) -> list[dict]:
    _, metas, ids = load_collection(collection)
    docs = {}
    for meta, chunk_id in zip(metas, ids):
        meta = meta or {}
        doc_id = meta.get("doc_id", chunk_id.split("|", 1)[0])
        doc = docs.setdefault(doc_id, {
            "doc_id": doc_id,
            "doc_title": meta.get("doc_title") or "",
            "pages": 0,
            "chunks": 0,
        })
        doc["pages"] = max(doc["pages"], int(meta.get("page") or 0))
        doc["chunks"] += 1
    return sorted(docs.values(), key=lambda doc: (doc["doc_title"], doc["doc_id"]))
