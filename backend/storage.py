import hashlib
import os
import re
import unicodedata
from pathlib import Path

from backend.errores import InvalidDocIdError
from backend.settings import get_settings


def _sha1_hex(data: bytes, n: int = 16) -> str:
    return hashlib.sha1(data).hexdigest()[:n]


def _chunk_id(doc_hash: str, page_idx: int, c_idx: int, chunk_text_str: str) -> str:
    chunk_hash = _sha1_hex(chunk_text_str.encode("utf-8"), n=12)
    return f"{doc_hash}|p{page_idx:04d}|c{c_idx:04d}|{chunk_hash}"


def normalize_title(name: str) -> str:
    base = os.path.basename(name or "")
    base = unicodedata.normalize("NFKC", base).strip()
    return re.sub(r"\s+", " ", base)


def validate_doc_id(doc_id: str) -> str:
    if not isinstance(doc_id, str) or re.fullmatch(r"[0-9a-f]{16}", doc_id) is None:
        raise InvalidDocIdError()
    return doc_id


def collection_dir(collection: str) -> Path:
    return get_settings().data_dir / "files" / _sha1_hex(collection.encode("utf-8"))


def pdf_path(collection: str, doc_id: str) -> Path:
    return collection_dir(collection) / f"{validate_doc_id(doc_id)}.pdf"


def has_file(collection: str, doc_id: str) -> bool:
    return pdf_path(collection, doc_id).is_file()
