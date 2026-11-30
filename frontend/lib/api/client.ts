import { textos } from "../textos";
import { ApiError } from "./errores";
import type { Analytics, ChatRequest, ChatResponse, Collection, Config, Doc, IngestResponse } from "./types";

const base = "/api";

export function mensajeDeError(code: string): string {
  const errors = textos.errores;
  return Object.hasOwn(errors, code) ? errors[code as keyof typeof errors] : errors.imprevisto;
}

function apiError(status: number, body?: unknown): ApiError {
  const code = typeof body === "object" && body !== null && "code" in body && typeof body.code === "string"
    ? body.code
    : "network";
  return new ApiError(status, code, mensajeDeError(code));
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(path, init);
  } catch {
    throw apiError(0);
  }
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => undefined);
    throw apiError(response.status, body);
  }
  return response;
}

async function readJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await request(path, init);
  try {
    return await response.json();
  } catch {
    throw apiError(response.status);
  }
}

function collectionUrl(c: string): string {
  return `${base}/collections/${encodeURIComponent(c)}`;
}

export function getConfig(): Promise<Config> {
  return readJson(`${base}/config`);
}

export function getCollections(): Promise<Collection[]> {
  return readJson(`${base}/collections`);
}

export function getDocs(c: string): Promise<Doc[]> {
  return readJson(`${collectionUrl(c)}/docs`);
}

export function getAnalytics(collection: string, refresh = false): Promise<Analytics> {
  return readJson(`${collectionUrl(collection)}/analytics?refresh=${refresh ? 1 : 0}`);
}

export function fileUrl(c: string, docId: string): string {
  return `${collectionUrl(c)}/docs/${encodeURIComponent(docId)}/file`;
}

export function ingest(c: string, files: File[], onProgress?: (pct: number) => void): Promise<IngestResponse> {
  const form = new FormData();
  form.append("collection", c);
  for (const file of files) form.append("files", file);

  return new Promise((resolve, reject) => {
    try {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${base}/ingest`);
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          onProgress?.(Math.min(100, Math.round(100 * event.loaded / event.total)));
        }
      };
      const fail = () => reject(apiError(xhr.status));
      xhr.onerror = xhr.onabort = xhr.ontimeout = fail;
      xhr.onload = () => {
        let body: IngestResponse;
        try {
          body = JSON.parse(xhr.responseText);
        } catch {
          fail();
          return;
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(body);
        } else {
          reject(apiError(xhr.status, body));
        }
      };
      xhr.send(form);
    } catch {
      reject(apiError(0));
    }
  });
}

export function chat(req: ChatRequest): Promise<ChatResponse> {
  return readJson(`${base}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
}

export async function deleteCollection(c: string): Promise<void> {
  await request(collectionUrl(c), { method: "DELETE" });
}
