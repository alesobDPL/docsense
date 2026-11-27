export type Config = {
  demo: boolean;
  model: string;
  max_files: number;
  version: string;
};

export type Collection = {
  name: string;
  docs: number;
  chunks: number;
};

export type Doc = {
  doc_id: string;
  doc_title: string;
  pages: number;
  chunks: number;
  has_file: boolean;
};

export type Rect = {
  x0: number;
  top: number;
  x1: number;
  bottom: number;
};

export type Highlight = {
  page_width: number;
  page_height: number;
  rects: Rect[];
};

export type Citation = {
  n: number;
  doc_id: string;
  doc_title: string;
  page: number;
  chunk_id: string;
  score: number;
  quote: string;
  highlight: Highlight | null;
};

export type ChunkUsed = {
  doc: string;
  doc_id: string;
  page: number;
  chunk_id: string;
  score: number;
};

export type ChatRequest = {
  question: string;
  collection: string;
  suggestion_id?: string | null;
};

export type ChatResponse = {
  answer: string;
  intent: string;
  abstained: boolean;
  citations: Citation[];
  chunks_used: ChunkUsed[];
  metrics: Record<string, unknown>;
};

export type IngestResponse = {
  ok: boolean;
  chunks: number;
  docs: string[];
  doc_ids: string[];
};

export type ApiErrorBody = {
  code: string;
  message: string;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  response?: ChatResponse;
};
