import json
import os
import re
import tempfile
from io import BytesIO
from pathlib import Path

import numpy as np

from backend.settings import get_settings
from backend.storage import _sha1_hex


def _data_dir() -> Path:
    return get_settings().data_dir / "mini_store"


def _file_base(name: str) -> tuple[Path, str]:
    # Conserva las rutas existentes de nombres utilizables como nombres de archivo.
    if len(name.encode("utf-8")) <= 245 and not re.search(r'[<>:"/\\|?*\x00-\x1f]', name):
        return _data_dir(), name
    return _data_dir() / ".names", _sha1_hex(name.encode("utf-8"))


def _paths(name):
    directory, stem = _file_base(name)
    return tuple(directory / f"{stem}_{suffix}" for suffix in ("vecs.npy", "meta.json", "docs.json", "ids.json"))


def _atomic_write(path, data_bytes: bytes):
    fd, tmp = tempfile.mkstemp(dir=path.parent, prefix=".swap_", suffix=".tmp")
    try:
        with os.fdopen(fd, "wb") as file:
            file.write(data_bytes)
        os.replace(tmp, path)
    finally:
        Path(tmp).unlink(missing_ok=True)


def _read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def _write_json(path, value):
    _atomic_write(path, json.dumps(value, ensure_ascii=False).encode("utf-8"))


def upsert_chunks(collection_name, chunks, metas, ids, embed_fn):
    vecs_path, meta_path, docs_path, ids_path = _paths(collection_name)
    embs = np.asarray(embed_fn(chunks), dtype=np.float32)

    if vecs_path.is_file():
        old_docs, old_meta, old_ids = load_collection(collection_name)
        embs = np.concatenate([np.load(vecs_path), embs], axis=0)
        metas = old_meta + metas
        chunks = old_docs + chunks
        ids = old_ids + ids

    latest_index = {chunk_id: index for index, chunk_id in enumerate(ids)}
    keep = list(latest_index.values())
    buf = BytesIO()
    np.save(buf, embs[keep])

    directory, stem = _file_base(collection_name)
    directory.mkdir(parents=True, exist_ok=True)
    if directory.name == ".names":
        _write_json(directory / f"{stem}_name.json", collection_name)
    _write_json(meta_path, [metas[index] for index in keep])
    _write_json(docs_path, [chunks[index] for index in keep])
    _write_json(ids_path, list(latest_index))
    _atomic_write(vecs_path, buf.getvalue())


def query(collection_name, query_texts, embed_fn, k=6, where=None):
    vecs_path, _, _, _ = _paths(collection_name)
    if not vecs_path.is_file():
        return {"documents": [[]], "metadatas": [[]], "ids": [[]]}

    embs = np.load(vecs_path, mmap_mode="r")
    docs, metas, ids = load_collection(collection_name)

    mask = np.ones(len(docs), dtype=bool)
    if where and "doc_title" in where:
        target = where["doc_title"]
        mask = np.array([meta.get("doc_title") == target for meta in metas], dtype=bool)
    idx_all = np.where(mask)[0]
    if idx_all.size == 0:
        return {"documents": [[]], "metadatas": [[]], "ids": [[]]}

    A = np.asarray(embed_fn(query_texts), dtype=np.float32)
    A = A / (np.linalg.norm(A, axis=1, keepdims=True) + 1e-9)
    B = np.asarray(embs[idx_all])
    B = B / (np.linalg.norm(B, axis=1, keepdims=True) + 1e-9)
    sims = A @ B.T
    topk_local = np.argsort(-sims, axis=1)[:, :k]

    out_docs, out_meta, out_ids = [], [], []
    for row in topk_local:
        selected = idx_all[row]
        out_docs.append([docs[index] for index in selected])
        out_meta.append([metas[index] for index in selected])
        out_ids.append([ids[index] for index in selected])
    return {"documents": out_docs, "metadatas": out_meta, "ids": out_ids}


def load_collection(collection_name):
    vecs_path, meta_path, docs_path, ids_path = _paths(collection_name)
    if not vecs_path.is_file():
        return [], [], []
    return _read_json(docs_path), _read_json(meta_path), _read_json(ids_path)


def load_with_embeddings(collection: str) -> tuple[list[str], list[dict], list[str], list[list[float]]]:
    docs, metas, ids = load_collection(collection)
    if not ids:
        return [], [], [], []
    vecs_path, _, _, _ = _paths(collection)
    return docs, metas, ids, np.load(vecs_path).tolist()


def clear_collection(collection_name):
    for path in _paths(collection_name):
        path.unlink(missing_ok=True)
    directory, stem = _file_base(collection_name)
    if directory.name == ".names":
        (directory / f"{stem}_name.json").unlink(missing_ok=True)


def list_collections() -> list[str]:
    base = _data_dir()
    names = [path.name.removesuffix("_vecs.npy") for path in base.glob("*_vecs.npy") if path.is_file()]
    for path in (base / ".names").glob("*_vecs.npy"):
        name_path = path.with_name(path.name.removesuffix("_vecs.npy") + "_name.json")
        names.append(_read_json(name_path))
    return sorted(names)
