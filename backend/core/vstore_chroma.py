# backend/core/vstore_chroma.py
import os
import re
from functools import lru_cache
from pathlib import Path
from typing import List, Dict, Any, Optional
import chromadb
from chromadb.config import Settings
from chromadb.errors import NotFoundError

from backend.settings import get_settings
from backend.storage import _sha1_hex

# En Windows, cargar los bindings después de SciPy puede fallar al escribir vectores.
if os.name == "nt":
    import chromadb.api.rust  # noqa: F401

COLLECTION_PREFIX = "docs__"
HASHED_PREFIX = "docs_hashed__"


@lru_cache(maxsize=16)
def _client_for_path(path: Path):
    return chromadb.PersistentClient(path=str(path), settings=Settings(allow_reset=True))


def _client():
    return _client_for_path((get_settings().data_dir / "chroma").resolve())


def _collection_key(collection_name: str) -> str:
    name = COLLECTION_PREFIX + collection_name
    # Conserva las claves existentes y deriva una clave para nombres fuera del formato de Chroma.
    if ".." not in name and re.fullmatch(r"[a-zA-Z0-9._-]{2,511}[a-zA-Z0-9]", name):
        return name
    return HASHED_PREFIX + _sha1_hex(collection_name.encode("utf-8"))


def _get_collection(collection_name: str):
    try:
        return _client().get_collection(name=_collection_key(collection_name))
    except NotFoundError:
        return None


def _chunked(iterable, size: int):
    for i in range(0, len(iterable), size):
        yield i, iterable[i : i + size]


def upsert_chunks(
    collection_name: str,
    chunks: List[str],
    metas: List[Dict[str, Any]],
    ids: List[str],
    embed_fn,
):
    vecs = embed_fn(chunks)
    col = _client().get_or_create_collection(
        name=_collection_key(collection_name),
        metadata={"space": "cosine", "collection_name": collection_name},
    )

    # Algunas versiones de Chroma ya traen 'upsert'; si no, hacemos delete+add
    has_upsert = hasattr(col, "upsert")

    BATCH = 256
    for i, docs_batch in _chunked(chunks, BATCH):
        ids_batch = ids[i : i + len(docs_batch)]
        metas_batch = metas[i : i + len(docs_batch)]
        embs_batch = vecs[i : i + len(docs_batch)]

        if has_upsert:
            col.upsert(
                ids=ids_batch,
                documents=docs_batch,
                metadatas=metas_batch,
                embeddings=embs_batch,
            )
        else:
            # Borrado “best-effort” (si no existían, no falla) y luego add
            try:
                col.delete(ids=ids_batch)
            except Exception:
                pass
            col.add(
                ids=ids_batch,
                documents=docs_batch,
                metadatas=metas_batch,
                embeddings=embs_batch,
            )


def query(
    collection_name: str,
    query_texts: List[str],
    embed_fn,
    k: int = 6,
    where: Optional[Dict[str, Any]] = None,
):
    col = _get_collection(collection_name)
    if col is None:
        return {key: [[] for _ in query_texts] for key in ("documents", "metadatas", "ids", "scores")}
    q_embs = embed_fn(query_texts)


    res = col.query(
    query_embeddings=q_embs,
    n_results=k,
    where=where,
    include=["documents", "metadatas", "distances"],  # <-- sin "ids"
)
    documents = res.get("documents", [[]])
    metadatas = res.get("metadatas", [[]])
    ids = res.get("ids", [[]])  # <-- Chroma los trae de todas formas
    distances = res.get("distances", [[]])
    scores = [[1.0 - d for d in row] for row in distances] if distances else None
    return {"documents": documents, "metadatas": metadatas, "ids": ids, "scores": scores}


def load_collection(collection_name: str):
    col = _get_collection(collection_name)
    if col is None:
        return [], [], []
    # 'ids' no se pasa en include (no es válido). Igual viene en la respuesta.
    got = col.get(include=["documents", "metadatas"])
    docs = got.get("documents", []) or []
    metas = got.get("metadatas", []) or []
    ids = got.get("ids", []) or []  # viene aunque no lo pidas en include
    return docs, metas, ids


def load_with_embeddings(collection: str) -> tuple[list[str], list[dict], list[str], list[list[float]]]:
    col = _get_collection(collection)
    if col is None:
        return [], [], [], []
    got = col.get(include=["documents", "metadatas", "embeddings"])
    embeddings = got.get("embeddings")
    if hasattr(embeddings, "tolist"):
        vectors = embeddings.tolist()
    else:
        vectors = [[float(value) for value in row] for row in (embeddings or [])]
    return got.get("documents") or [], got.get("metadatas") or [], got.get("ids") or [], vectors


def clear_collection(collection_name: str):
    try:
        _client().delete_collection(_collection_key(collection_name))
    except NotFoundError:
        pass


def list_collections() -> list[str]:
    names = []
    for collection in _client().list_collections():
        if collection.name.startswith(COLLECTION_PREFIX):
            names.append(collection.name.removeprefix(COLLECTION_PREFIX))
        elif collection.name.startswith(HASHED_PREFIX):
            name = (collection.metadata or {}).get("collection_name")
            if isinstance(name, str):
                names.append(name)
    return sorted(names)
