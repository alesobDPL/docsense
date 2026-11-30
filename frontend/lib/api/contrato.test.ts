import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { textos } from "../textos";
import type {
  Analytics, AnalyticsDoc, AnalyticsPoint, AnalyticsSimilarity, AnalyticsStats, AnalyticsTopic,
  ChatResponse, ChunkUsed, Citation, Highlight, Rect,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isRect(value: unknown): value is Rect {
  return isRecord(value) && isNumber(value.x0) && isNumber(value.top)
    && isNumber(value.x1) && isNumber(value.bottom);
}

function isHighlight(value: unknown): value is Highlight {
  return isRecord(value) && isNumber(value.page_width) && isNumber(value.page_height)
    && Array.isArray(value.rects) && value.rects.every(isRect);
}

function isCitation(value: unknown): value is Citation {
  return isRecord(value) && isNumber(value.n) && typeof value.doc_id === "string"
    && typeof value.doc_title === "string" && isNumber(value.page)
    && typeof value.chunk_id === "string" && isNumber(value.score)
    && typeof value.quote === "string" && (value.highlight === null || isHighlight(value.highlight));
}

function isChunkUsed(value: unknown): value is ChunkUsed {
  return isRecord(value) && typeof value.doc === "string" && typeof value.doc_id === "string"
    && isNumber(value.page) && typeof value.chunk_id === "string" && isNumber(value.score);
}

function isChatResponse(value: unknown): value is ChatResponse {
  return isRecord(value) && typeof value.answer === "string" && typeof value.intent === "string"
    && typeof value.abstained === "boolean" && isRecord(value.metrics)
    && Array.isArray(value.citations) && value.citations.every(isCitation)
    && Array.isArray(value.chunks_used) && value.chunks_used.every(isChunkUsed);
}

function isAnalyticsStats(value: unknown): value is AnalyticsStats {
  return isRecord(value) && isNumber(value.docs) && isNumber(value.pages)
    && isNumber(value.chunks) && isNumber(value.words);
}

function isAnalyticsTopic(value: unknown): value is AnalyticsTopic {
  return isRecord(value) && isNumber(value.id) && typeof value.label === "string"
    && isNumber(value.size) && (value.color_slot === null || isNumber(value.color_slot))
    && Array.isArray(value.terms) && value.terms.every((term: unknown) =>
      isRecord(term) && typeof term.term === "string" && isNumber(term.weight));
}

function isAnalyticsDoc(value: unknown): value is AnalyticsDoc {
  return isRecord(value) && typeof value.doc_id === "string" && typeof value.doc_title === "string"
    && isNumber(value.pages) && isNumber(value.chunks) && isNumber(value.words)
    && Array.isArray(value.topic_mix) && value.topic_mix.every((share: unknown) =>
      isRecord(share) && isNumber(share.topic) && isNumber(share.share));
}

function isAnalyticsPoint(value: unknown): value is AnalyticsPoint {
  return isRecord(value) && typeof value.chunk_id === "string" && typeof value.doc_id === "string"
    && isNumber(value.page) && isNumber(value.topic) && isNumber(value.x) && isNumber(value.y);
}

function isAnalyticsSimilarity(value: unknown): value is AnalyticsSimilarity {
  return isRecord(value) && Array.isArray(value.doc_ids)
    && value.doc_ids.every((id: unknown) => typeof id === "string")
    && Array.isArray(value.matrix)
    && value.matrix.every((row: unknown) => Array.isArray(row) && row.every(isNumber));
}

function isAnalytics(value: unknown): value is Analytics {
  return isRecord(value) && (value.status === "ok" || value.status === "insufficient")
    && (value.reason === null || value.reason === "min_docs" || value.reason === "min_chunks")
    && (value.fingerprint === null || typeof value.fingerprint === "string")
    && (value.computed_at === null || typeof value.computed_at === "string")
    && isAnalyticsStats(value.stats)
    && Array.isArray(value.topics) && value.topics.every(isAnalyticsTopic)
    && Array.isArray(value.docs) && value.docs.every(isAnalyticsDoc)
    && Array.isArray(value.points) && value.points.every(isAnalyticsPoint)
    && isAnalyticsSimilarity(value.similarity);
}

function load(id: string) {
  const file = resolve(dirname(fileURLToPath(import.meta.url)), `../../../demo/chat/${id}.json`);
  return JSON.parse(readFileSync(file, "utf8"));
}

test.each(textos.demo.sugeridas)("el chat $id cumple el contrato", ({ id, text }) => {
  const chat = load(id);
  expect(chat.suggestion_id).toBe(id);
  expect(chat.question).toBe(text);
  expect(isChatResponse(chat.response)).toBe(true);
});

test("rechaza una cita sin pasaje", () => {
  const { response } = load("s1");
  delete response.citations[0].quote;
  expect(isChatResponse(response)).toBe(false);
});

test("el análisis de la demo cumple el contrato", () => {
  const file = resolve(dirname(fileURLToPath(import.meta.url)), "../../../demo/analytics.json");
  const analytics: unknown = JSON.parse(readFileSync(file, "utf8"));
  if (!isAnalytics(analytics)) {
    throw new Error("El análisis de la demo no cumple el contrato.");
  }
  expect(analytics.status).toBe("ok");
  const docIds = new Set(analytics.docs.map((doc) => doc.doc_id));
  for (const point of analytics.points) {
    expect(docIds.has(point.doc_id)).toBe(true);
  }
});

test("rechaza un análisis sin similitud", () => {
  const analytics = {
    status: "insufficient",
    reason: "min_docs",
    fingerprint: null,
    computed_at: null,
    stats: { docs: 0, pages: 0, chunks: 0, words: 0 },
    topics: [],
    docs: [],
    points: [],
  };
  expect(isAnalytics(analytics)).toBe(false);
  expect(isAnalytics({ ...analytics, similarity: { doc_ids: [], matrix: [] } })).toBe(true);
});
