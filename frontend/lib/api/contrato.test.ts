import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { textos } from "../textos";
import type { ChatResponse, ChunkUsed, Citation, Highlight, Rect } from "./types";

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
