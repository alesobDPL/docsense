import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { textos } from "../textos";
import {
  chat,
  deleteCollection,
  fileUrl,
  getAnalytics,
  getCollections,
  getConfig,
  getDocs,
  ingest,
  mensajeDeError,
} from "./client";
import { ApiError } from "./errores";

const mockFetch = vi.fn<typeof fetch>();
const request = { question: "¿Qué dice el PDF?", collection: "mi colección" };

function reply(status: number, body: unknown) {
  mockFetch.mockResolvedValueOnce(Response.json(body, { status }));
}

beforeEach(() => {
  mockFetch.mockReset();
  vi.stubGlobal("fetch", mockFetch);
});

afterEach(() => vi.unstubAllGlobals());

describe("cliente de la API", () => {
  test("consulta la configuración, las colecciones y los documentos", async () => {
    const config = { demo: false, model: "de prueba", max_files: 5, version: "1" };
    const collections = [{ name: "mi col/../x", docs: 1, chunks: 2 }];
    const docs = [{ doc_id: "0123456789abcdef", doc_title: "Acta", pages: 1, chunks: 2, has_file: true }];
    reply(200, config);
    reply(200, collections);
    reply(200, docs);

    await expect(getConfig()).resolves.toEqual(config);
    await expect(getCollections()).resolves.toEqual(collections);
    await expect(getDocs("mi col/../x")).resolves.toEqual(docs);
    expect(mockFetch.mock.calls.map(([url, init]) => [url, init?.method ?? "GET"])).toEqual([
      ["/api/config", "GET"],
      ["/api/collections", "GET"],
      ["/api/collections/mi%20col%2F..%2Fx/docs", "GET"],
    ]);
  });

  test("consulta el análisis de la colección codificada y pide recalcular solo si se indica", async () => {
    const data = { status: "insufficient", reason: "min_docs" };
    reply(200, data);
    reply(200, data);
    await expect(getAnalytics("Guías y notas")).resolves.toEqual(data);
    await expect(getAnalytics("Guías y notas", true)).resolves.toEqual(data);
    expect(mockFetch.mock.calls.map(([url]) => url)).toEqual([
      "/api/collections/Gu%C3%ADas%20y%20notas/analytics?refresh=0",
      "/api/collections/Gu%C3%ADas%20y%20notas/analytics?refresh=1",
    ]);
  });

  test("el análisis conserva el código de un error 503", async () => {
    reply(503, { code: "missing_api_key", message: "Falta la clave" });
    const result = getAnalytics("Guías");
    await expect(result).rejects.toBeInstanceOf(ApiError);
    await expect(result).rejects.toMatchObject({ status: 503, code: "missing_api_key" });
  });

  test("fileUrl codifica la colección y el identificador del documento", () => {
    expect(fileUrl("mi col/../x", "0123456789abcdef")).toBe(
      "/api/collections/mi%20col%2F..%2Fx/docs/0123456789abcdef/file",
    );
    expect(fileUrl("mi col", "id/x?")).toBe("/api/collections/mi%20col/docs/id%2Fx%3F/file");
  });

  test("borra la colección y descarta la respuesta", async () => {
    reply(200, { ok: true, cleared: "mi col/../x" });

    await expect(deleteCollection("mi col/../x")).resolves.toBeUndefined();
    expect(mockFetch).toHaveBeenCalledWith(
      "/api/collections/mi%20col%2F..%2Fx",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  test("ApiError lleva el código del cuerpo y el texto de la interfaz", async () => {
    reply(503, { code: "missing_api_key", message: "x" });

    const result = chat(request);
    await expect(result).rejects.toBeInstanceOf(ApiError);
    await expect(result).rejects.toMatchObject({
      status: 503,
      code: "missing_api_key",
      message: textos.errores.missing_api_key,
    });
  });

  test.each([
    ["missing_collection", 400],
    ["missing_files", 400],
    ["invalid_form", 422],
    ["indexing_failed", 500],
    ["collection_failed", 500],
    ["empty_collection", 400],
    ["chat_failed", 500],
    ["constructor", 500],
    ["toString", 500],
  ])("conserva %s y usa el texto general", async (code, status) => {
    reply(status, { code, message: "Mensaje del servidor" });

    expect(mensajeDeError(code)).toBe(textos.errores.imprevisto);
    await expect(chat(request)).rejects.toMatchObject({
      status,
      code,
      message: textos.errores.imprevisto,
    });
  });

  test.each([
    [422, JSON.stringify({ detail: [] })],
    [502, "<html></html>"],
    [500, "null"],
    [500, JSON.stringify({ code: 42 })],
  ])("conserva el estado %s de una respuesta sin código válido", async (status, body) => {
    mockFetch.mockResolvedValueOnce(new Response(body, { status }));

    await expect(getConfig()).rejects.toMatchObject({
      status,
      code: "network",
      message: textos.errores.imprevisto,
    });
  });

  test("un fallo de fetch sin respuesta tiene estado 0", async () => {
    mockFetch.mockRejectedValueOnce(new TypeError());

    await expect(getConfig()).rejects.toMatchObject({
      status: 0,
      code: "network",
      message: textos.errores.imprevisto,
    });
  });
});

function mockUpload() {
  const xhr = {
    open: vi.fn(),
    send: vi.fn<(form: FormData) => void>(),
    upload: { onprogress: null as ((event: ProgressEvent) => void) | null },
    onload: null as (() => void) | null,
    onerror: null as (() => void) | null,
    status: 0,
    responseText: "",
  };
  vi.stubGlobal("XMLHttpRequest", vi.fn(function () { return xhr; }));
  return xhr;
}

describe("subida de documentos", () => {
  test("envía el formulario y comunica el porcentaje entero de subida", async () => {
    const xhr = mockUpload();
    const files = [new File(["a"], "acta.pdf"), new File(["b"], "anexo.pdf")];
    const onProgress = vi.fn();
    const result = ingest("mi colección", files, onProgress);

    expect(xhr.open).toHaveBeenCalledWith("POST", "/api/ingest");
    const [[form]] = xhr.send.mock.calls;
    expect(form.getAll("collection")).toEqual(["mi colección"]);
    expect(form.getAll("files")).toEqual(files);

    xhr.upload.onprogress?.(new ProgressEvent("progress", { loaded: 1 }));
    for (const loaded of [0, 1, 3]) {
      xhr.upload.onprogress?.(new ProgressEvent("progress", { loaded, total: 3, lengthComputable: true }));
    }
    expect(onProgress.mock.calls).toEqual([[0], [33], [100]]);

    const response = { ok: true, chunks: 2, docs: ["acta", "anexo"], doc_ids: ["a", "b"] };
    xhr.status = 200;
    xhr.responseText = JSON.stringify(response);
    xhr.onload?.();
    await expect(result).resolves.toEqual(response);
  });

  test.each([
    [400, JSON.stringify({ code: "no_text", message: "Mensaje del servidor" }), "no_text", textos.errores.no_text],
    [502, "<html></html>", "network", textos.errores.imprevisto],
  ])("convierte la respuesta %s del XHR en ApiError", async (status, body, code, message) => {
    const xhr = mockUpload();
    const result = ingest("c", []);

    xhr.status = status;
    xhr.responseText = body;
    xhr.onload?.();

    await expect(result).rejects.toMatchObject({ name: "ApiError", status, code, message });
  });

  test("un fallo del XHR sin respuesta tiene estado 0", async () => {
    const xhr = mockUpload();
    const result = ingest("c", []);

    xhr.onerror?.();

    await expect(result).rejects.toMatchObject({
      name: "ApiError",
      status: 0,
      code: "network",
      message: textos.errores.imprevisto,
    });
  });
});
