from pydantic import BaseModel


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
