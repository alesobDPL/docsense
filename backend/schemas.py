from typing import Literal

from pydantic import BaseModel


ANALYTICS_MIN_DOCS = 2
ANALYTICS_MIN_CHUNKS = 20


class AnalyticsTerm(BaseModel):
    term: str
    weight: float


class AnalyticsTopic(BaseModel):
    id: int
    label: str
    size: int
    color_slot: int | None
    terms: list[AnalyticsTerm]


class AnalyticsShare(BaseModel):
    topic: int
    share: float


class AnalyticsDoc(BaseModel):
    doc_id: str
    doc_title: str
    pages: int
    chunks: int
    words: int
    topic_mix: list[AnalyticsShare]


class AnalyticsPoint(BaseModel):
    chunk_id: str
    doc_id: str
    page: int
    topic: int
    x: float
    y: float


class AnalyticsSimilarity(BaseModel):
    doc_ids: list[str]
    matrix: list[list[float]]


class AnalyticsStats(BaseModel):
    docs: int
    pages: int
    chunks: int
    words: int


class AnalyticsOut(BaseModel):
    status: Literal["ok", "insufficient"]
    reason: Literal["min_docs", "min_chunks"] | None
    fingerprint: str | None
    computed_at: str | None
    stats: AnalyticsStats
    topics: list[AnalyticsTopic]
    docs: list[AnalyticsDoc]
    points: list[AnalyticsPoint]
    similarity: AnalyticsSimilarity

    @classmethod
    def insufficient(cls, reason: Literal["min_docs", "min_chunks"], stats: AnalyticsStats) -> "AnalyticsOut":
        return cls(
            status="insufficient", reason=reason, fingerprint=None, computed_at=None, stats=stats,
            topics=[], docs=[], points=[], similarity=AnalyticsSimilarity(doc_ids=[], matrix=[]),
        )


class ConfigOut(BaseModel):
    demo: bool
    model: str
    max_files: int
    version: str


class CollectionOut(BaseModel):
    name: str
    docs: int
    chunks: int


class DocOut(BaseModel):
    doc_id: str
    doc_title: str
    pages: int
    chunks: int
    has_file: bool


class Rect(BaseModel):
    x0: float
    top: float
    x1: float
    bottom: float


class Highlight(BaseModel):
    page_width: float
    page_height: float
    rects: list[Rect]


class Citation(BaseModel):
    n: int
    doc_id: str
    doc_title: str
    page: int
    chunk_id: str
    score: float
    quote: str
    highlight: Highlight | None


class ChunkUsed(BaseModel):
    doc: str
    doc_id: str
    page: int
    chunk_id: str
    score: float


class ChatRequest(BaseModel):
    question: str
    collection: str
    suggestion_id: str | None = None


class ChatResponse(BaseModel):
    answer: str
    intent: str
    abstained: bool
    citations: list[Citation]
    chunks_used: list[ChunkUsed]
    metrics: dict


class IngestResponse(BaseModel):
    ok: bool
    chunks: int
    docs: list[str]
    doc_ids: list[str]


class ErrorOut(BaseModel):
    code: str
    message: str


class DemoChunk(BaseModel):
    id: str
    text: str
    meta: dict
    embedding: list[float]


class DemoCollectionFile(BaseModel):
    collection: str
    docs: list[DocOut]
    chunks: list[DemoChunk]


class DemoChatFile(BaseModel):
    suggestion_id: str
    question: str
    response: ChatResponse
