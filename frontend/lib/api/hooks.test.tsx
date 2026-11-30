import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { textos } from "../textos";
import { ApiError } from "./errores";
import { useAnalytics, useChat, useCollections, useConfig, useDocs, useIngest, useRecalcular } from "./hooks";
import type { Analytics, ChatResponse } from "./types";

const mockFetch = vi.fn<typeof fetch>();
const collection = "actas";
const analyticsKey = ["analytics", collection];
const analytics: Analytics = {
  status: "insufficient", reason: "min_docs", fingerprint: null, computed_at: null,
  stats: { docs: 1, pages: 2, chunks: 4, words: 75 },
  topics: [], docs: [], points: [], similarity: { doc_ids: [], matrix: [] },
};
const question = "¿Cuándo se firmó el acta?";
const answer: ChatResponse = {
  answer: "El acta se firmó el 3 de mayo.",
  intent: "lookup",
  abstained: false,
  citations: [],
  chunks_used: [],
  metrics: {},
};

function queryContext() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  function wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return { queryClient, wrapper };
}

beforeEach(() => {
  mockFetch.mockReset();
  vi.stubGlobal("fetch", mockFetch);
});

afterEach(() => vi.unstubAllGlobals());

test("las consultas guardan sus respuestas con las claves previstas", async () => {
  const config = { demo: false, model: "de prueba", max_files: 5, version: "1" };
  const collections = [{ name: collection, docs: 1, chunks: 2 }];
  const docs = [{ doc_id: "0123456789abcdef", doc_title: "Acta", pages: 1, chunks: 2, has_file: true }];
  mockFetch.mockImplementation(async (url) => {
    if (url === "/api/config") return Response.json(config);
    if (url === "/api/collections") return Response.json(collections);
    if (url === `/api/collections/${collection}/docs`) return Response.json(docs);
    return new Response(null, { status: 404 });
  });
  const { queryClient, wrapper } = queryContext();
  const { result } = renderHook(() => [useConfig(), useCollections(), useDocs(collection)], { wrapper });

  await waitFor(() => expect(result.current.every((query) => query.isSuccess)).toBe(true));
  expect(queryClient.getQueryData(["config"])).toEqual(config);
  expect(queryClient.getQueryData(["collections"])).toEqual(collections);
  expect(queryClient.getQueryData(["docs", collection])).toEqual(docs);
});

test.each(["", null])("useDocs no consulta sin colección (%j)", (value) => {
  const { wrapper } = queryContext();
  const { result } = renderHook(() => useDocs(value), { wrapper });

  expect(result.current.fetchStatus).toBe("idle");
  expect(mockFetch).not.toHaveBeenCalled();
});

test("useAnalytics espera la colección y mantiene vigente el análisis recibido", async () => {
  const { queryClient, wrapper } = queryContext();
  mockFetch.mockResolvedValueOnce(Response.json(analytics));
  const { result, rerender } = renderHook((name: string | null) => useAnalytics(name), {
    wrapper, initialProps: null as string | null,
  });
  expect(result.current.fetchStatus).toBe("idle");
  expect(mockFetch).not.toHaveBeenCalled();
  rerender(collection);
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.isStale).toBe(false);
  expect(queryClient.getQueryData(analyticsKey)).toEqual(analytics);
});

test("useAnalytics no reintenta el error HTTP 503", async () => {
  const { wrapper } = queryContext();
  mockFetch.mockResolvedValue(Response.json({ code: "missing_api_key" }, { status: 503 }));
  const { result } = renderHook(() => useAnalytics(collection), { wrapper });

  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(result.current.error).toBeInstanceOf(ApiError);
  expect(result.current.error).toMatchObject({ status: 503, code: "missing_api_key" });
  expect(mockFetch).toHaveBeenCalledTimes(1);
});

test("useAnalytics reintenta una vez tras un fallo de red", async () => {
  const { wrapper } = queryContext();
  mockFetch.mockRejectedValue(new TypeError("Fallo de red simulado"));
  const { result } = renderHook(() => useAnalytics(collection), { wrapper });

  await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 2500 });
  expect(result.current.error).toMatchObject({ status: 0, code: "network" });
  expect(mockFetch).toHaveBeenCalledTimes(2);
});

test("useRecalcular conserva los datos si falla el cálculo", async () => {
  const { queryClient, wrapper } = queryContext();
  queryClient.setQueryData(analyticsKey, analytics);
  mockFetch.mockResolvedValueOnce(Response.json({ code: "analytics_failed" }, { status: 500 }));
  const { result } = renderHook(() => useRecalcular(collection), { wrapper });
  await act(async () => {
    await expect(result.current.mutateAsync()).rejects.toMatchObject({ code: "analytics_failed" });
  });
  expect(queryClient.getQueryData(analyticsKey)).toBe(analytics);
});

test("useRecalcular reemplaza los datos con la respuesta del nuevo cálculo", async () => {
  const { queryClient, wrapper } = queryContext();
  queryClient.setQueryData(analyticsKey, analytics);
  const updated: Analytics = { ...analytics, reason: "min_chunks", stats: { docs: 2, pages: 4, chunks: 8, words: 150 } };
  mockFetch.mockResolvedValueOnce(Response.json(updated));
  const { result } = renderHook(() => useRecalcular(collection), { wrapper });
  await act(async () => { await result.current.mutateAsync(); });
  expect(mockFetch.mock.calls[0][0]).toBe("/api/collections/actas/analytics?refresh=1");
  expect(queryClient.getQueryData(analyticsKey)).toEqual(updated);
});

test("useIngest invalida los documentos y el análisis de su colección y la lista de colecciones", async () => {
  const uploadResponse = { ok: true, chunks: 1, docs: ["acta"], doc_ids: ["a"] };
  vi.stubGlobal("XMLHttpRequest", vi.fn(function () {
    return {
      status: 200,
      responseText: JSON.stringify(uploadResponse),
      upload: {},
      open: vi.fn(),
      onload: null as (() => void) | null,
      send() { this.onload?.(); },
    };
  }));
  const { queryClient, wrapper } = queryContext();
  const docsKey = ["docs", collection];
  const otherDocsKey = ["docs", "otra"];
  queryClient.setQueryData(docsKey, []);
  queryClient.setQueryData(otherDocsKey, []);
  queryClient.setQueryData(analyticsKey, analytics);
  queryClient.setQueryData(["analytics", "otra"], analytics);
  queryClient.setQueryData(["collections"], []);
  const { result } = renderHook(() => useIngest(collection), { wrapper });

  await act(async () => {
    await expect(result.current.mutateAsync({ files: [new File(["a"], "acta.pdf")] })).resolves.toEqual(uploadResponse);
  });

  expect(queryClient.getQueryState(docsKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(["collections"])?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(otherDocsKey)?.isInvalidated).toBe(false);
  expect(queryClient.getQueryState(analyticsKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(["analytics", "otra"])?.isInvalidated).toBe(false);
});

test.each(["s2", undefined])("useChat agrega pregunta y respuesta con sugerencia %j", async (suggestionId) => {
  mockFetch.mockResolvedValueOnce(Response.json(answer));
  const { wrapper } = queryContext();
  const { result } = renderHook(() => useChat(collection), { wrapper });

  act(() => { void result.current.send(question, suggestionId); });
  expect(result.current.pending).toBe(true);
  expect(result.current.messages).toEqual([{ id: expect.any(String), role: "user", text: question }]);
  expect(mockFetch).toHaveBeenCalledWith("/api/chat", expect.objectContaining({ method: "POST" }));
  expect(JSON.parse(String(mockFetch.mock.calls[0][1]?.body))).toEqual({
    question,
    collection,
    ...(suggestionId === undefined ? {} : { suggestion_id: suggestionId }),
  });

  await waitFor(() => expect(result.current.pending).toBe(false));
  expect(result.current.messages[1]).toEqual({ id: expect.any(String), role: "assistant", text: answer.answer, response: answer });
  expect(new Set(result.current.messages.map(({ id }) => id)).size).toBe(2);
  expect(result.current.error).toBeNull();
});

test("useChat reintenta la última pregunta con la sugerencia y conserva un solo mensaje del usuario", async () => {
  mockFetch
    .mockResolvedValueOnce(Response.json({ code: "chat_failed", message: "Mensaje del servidor" }, { status: 500 }))
    .mockResolvedValueOnce(Response.json(answer));
  const { wrapper } = queryContext();
  const { result } = renderHook(() => useChat(collection), { wrapper });
  await act(async () => { await result.current.send(question, "s2"); });

  expect(result.current.pending).toBe(false);
  expect(result.current.error).toBeInstanceOf(ApiError);
  expect(result.current.error).toMatchObject({ status: 500, code: "chat_failed", message: textos.errores.imprevisto });
  expect(result.current.messages.map(({ role }) => role)).toEqual(["user"]);
  const [userMessage] = result.current.messages;

  act(() => { void result.current.retry(); });
  expect(result.current.error).toBeNull();
  expect(result.current.pending).toBe(true);
  expect(mockFetch).toHaveBeenCalledTimes(2);
  expect(mockFetch.mock.calls[1]).toEqual(mockFetch.mock.calls[0]);
  expect(JSON.parse(String(mockFetch.mock.calls[1][1]?.body))).toEqual({ question, collection, suggestion_id: "s2" });
  await waitFor(() => expect(result.current.pending).toBe(false));

  expect(result.current.error).toBeNull();
  expect(result.current.messages).toEqual([
    userMessage,
    { id: expect.any(String), role: "assistant", text: answer.answer, response: answer },
  ]);
});
