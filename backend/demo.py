import logging
import os
from dataclasses import dataclass
from pathlib import Path

from backend.core.vectorstore import upsert_chunks
from backend.errores import FileNotFoundApiError
from backend.schemas import (
    ANALYTICS_MIN_DOCS, AnalyticsOut, AnalyticsStats, ChatResponse, CollectionOut, DemoChatFile,
    DemoCollectionFile, DocOut,
)
from backend.storage import validate_doc_id


DEMO_DIR: Path = Path(os.environ.get("DEMO_DIR", Path(__file__).resolve().parents[1] / "demo"))
logger = logging.getLogger(__name__)


@dataclass
class _LoadedDemo:
    directory: Path
    collection: CollectionOut
    docs: dict[str, DocOut]
    answers: dict[str, ChatResponse]
    analytics: AnalyticsOut | None
    stats: AnalyticsStats


_loaded: _LoadedDemo | None = None


def load_demo(dir: Path) -> None:
    global _loaded
    try:
        data = (dir / "collection.json").read_bytes()
    except FileNotFoundError:
        _loaded = None
        logger.warning("Falta collection.json en la carpeta de demo.")
        return

    manifest = DemoCollectionFile.model_validate_json(data)
    docs = {validate_doc_id(doc.doc_id): doc for doc in manifest.docs}
    answers = {}
    for path in sorted((dir / "chat").glob("*.json")):
        saved = DemoChatFile.model_validate_json(path.read_bytes())
        answers[saved.suggestion_id] = saved.response

    chunks = manifest.chunks
    if chunks:
        upsert_chunks(
            manifest.collection,
            [chunk.text for chunk in chunks],
            [chunk.meta for chunk in chunks],
            [chunk.id for chunk in chunks],
            embed_fn=lambda _: [chunk.embedding for chunk in chunks],
        )
    try:
        analytics = AnalyticsOut.model_validate_json((dir / "analytics.json").read_bytes())
    except FileNotFoundError:
        analytics = None
    stats = AnalyticsStats(
        docs=len(docs), pages=sum(doc.pages for doc in docs.values()),
        chunks=len(chunks), words=sum(len(chunk.text.split()) for chunk in chunks),
    )
    collection = CollectionOut(name=manifest.collection, docs=stats.docs, chunks=stats.chunks)
    _loaded = _LoadedDemo(dir, collection, docs, answers, analytics, stats)


def demo_analytics(collection: str) -> AnalyticsOut:
    if _loaded is None or collection != _loaded.collection.name:
        return AnalyticsOut.insufficient("min_docs", AnalyticsStats(docs=0, pages=0, chunks=0, words=0))
    if _loaded.analytics is not None:
        return _loaded.analytics
    stats = _loaded.stats
    return AnalyticsOut.insufficient("min_docs" if stats.docs < ANALYTICS_MIN_DOCS else "min_chunks", stats)


def demo_answer(suggestion_id: str | None) -> ChatResponse | None:
    if _loaded is None or suggestion_id is None:
        return None
    return _loaded.answers.get(suggestion_id)


def demo_collections() -> list[CollectionOut]:
    return [_loaded.collection] if _loaded else []


def demo_docs(collection: str) -> list[DocOut]:
    if _loaded is None or collection != _loaded.collection.name:
        return []
    return [
        doc.model_copy(update={"has_file": demo_pdf_path(collection, doc.doc_id).is_file()})
        for doc in _loaded.docs.values()
    ]


def demo_pdf_path(collection: str, doc_id: str) -> Path:
    validate_doc_id(doc_id)
    if _loaded is None or collection != _loaded.collection.name or doc_id not in _loaded.docs:
        raise FileNotFoundApiError()
    return _loaded.directory / "files" / f"{doc_id}.pdf"
