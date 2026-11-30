import { expect, type Page, type Route } from "@playwright/test";
import type { Analytics, Collection } from "../../lib/api/types";
import { textos } from "../../lib/textos";
import { collection, demoPath } from "./demo";

export const analisisPath = demoPath + "/analisis";
const labels = textos.analisis;
const computedAt = "2026-11-30T12:00:00Z";
const maxFiles = 5;
const isAnalytics = (url: URL) => url.pathname.endsWith("/analytics");
const isLoad = (url: URL) => isAnalytics(url) && url.searchParams.get("refresh") === "0";
const isRefresh = (url: URL) => isAnalytics(url) && url.searchParams.get("refresh") === "1";

export const insufficientAnalytics = {
  status: "insufficient",
  reason: "min_docs",
  fingerprint: null,
  computed_at: null,
  stats: { docs: 1, pages: 1, chunks: 1, words: 100 },
  topics: [],
  docs: [],
  points: [],
  similarity: { doc_ids: [], matrix: [] },
} satisfies Analytics;

const documentCount = 8;
const chunksPerDoc = 5;
const wordsPerDoc = 500;
const topicLabels = ["Operaciones", "Inventario", "Distribución"];
const points = Array.from({ length: documentCount }, (_, row) =>
  Array.from({ length: chunksPerDoc }, (_, column) => ({
    chunk_id: `fragmento-${row + 1}-${column + 1}`,
    doc_id: `informe-${row + 1}`,
    page: column + 1,
    topic: (row + column) % topicLabels.length,
    x: column / (chunksPerDoc - 1),
    y: row / (documentCount - 1),
  })),
).flat();
const topics = topicLabels.map((label, id) => ({
  id, label, size: points.filter(point => point.topic === id).length,
  color_slot: id,
  terms: [{ term: label.toLowerCase(), weight: 1 }],
}));
const docs = Array.from({ length: documentCount }, (_, index) => {
  const doc_id = `informe-${index + 1}`;
  return {
    doc_id,
    doc_title: `informe-trimestral-de-operaciones-región-norte-${index + 1}`,
    pages: chunksPerDoc,
    chunks: chunksPerDoc,
    words: wordsPerDoc,
    topic_mix: topics.map(({ id }) => ({
      topic: id,
      share: points.filter(point => point.doc_id === doc_id && point.topic === id).length / chunksPerDoc,
    })),
  };
});

export const muchosDocumentos = {
  status: "ok",
  reason: null,
  fingerprint: "ocho-documentos",
  computed_at: computedAt,
  stats: { docs: docs.length, pages: points.length, chunks: points.length, words: docs.length * wordsPerDoc },
  topics,
  docs,
  points,
  similarity: {
    doc_ids: docs.map(doc => doc.doc_id),
    matrix: docs.map((_, row) => docs.map((_, column) =>
      row === column ? 1 : (documentCount - Math.abs(row - column)) / 10)),
  },
} satisfies Analytics;

function disableDemo(page: Page) {
  return page.route("**/api/config", route => route.fulfill({ json: { demo: false, max_files: maxFiles } }));
}

export function topicMap(page: Page) {
  return page.getByRole("group", { name: labels.mapaDeTemas, exact: true });
}

function recalculateButton(page: Page) {
  return page.getByRole("button", { name: labels.recalcular, exact: true });
}

async function expectAnalysisData(page: Page) {
  await expect(page.getByRole("heading", { name: labels.titulo, exact: true })).toBeVisible();
  for (const label of [labels.documentos, labels.paginas, labels.fragmentos, labels.palabras]) {
    await expect(page.locator("p").and(page.getByText(label, { exact: true }))).toBeVisible();
  }
  await expect(topicMap(page)).toBeVisible();
  await expect(page.getByRole("group", { name: labels.similitud, exact: true })).toBeVisible();
}

async function insufficient(page: Page) {
  await disableDemo(page);
  await page.route(isLoad, route => route.fulfill({ json: insufficientAnalytics }));
  await page.goto(analisisPath);
  await expect(page.getByText(labels.insuficiente.min_docs, { exact: true })).toBeVisible();
  const link = page.getByRole("link", { name: labels.subirMas, exact: true });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", demoPath);
}

async function loading(page: Page) {
  await disableDemo(page);
  // La carga queda pendiente hasta que termina la prueba.
  await page.route(isLoad, () => {});
  const [collectionsResponse] = await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === "/api/collections"),
    page.waitForRequest(request => isLoad(new URL(request.url()))),
    page.goto(analisisPath),
  ]);
  const collections: Collection[] = await collectionsResponse.json();
  const current = collections.find(({ name }) => name === collection)!;
  await expect(page.getByRole("status").filter({ hasText: labels.agrupando(current.chunks) })).toBeVisible();
  const skeletons = page.getByTestId("esqueleto-cifra");
  await expect(skeletons).toHaveCount(4);
  for (const skeleton of await skeletons.all()) await expect(skeleton).toBeVisible();
}

async function withData(page: Page) {
  await disableDemo(page);
  const [response] = await Promise.all([
    page.waitForResponse(response => isLoad(new URL(response.url())) && response.ok()),
    page.goto(analisisPath),
  ]);
  const { stats }: Analytics = await response.json();
  await expectAnalysisData(page);
  await expect(page.getByText(new Intl.NumberFormat("es").format(stats.docs), { exact: true })).toBeVisible();
  await expect(recalculateButton(page)).toBeEnabled();
}

async function loadFailed(page: Page) {
  await disableDemo(page);
  await page.route(isLoad, route => route.fulfill({ status: 503, json: { code: "missing_api_key" } }));
  await page.goto(analisisPath);
  const alert = page.getByRole("alert").filter({ hasText: textos.errores.missing_api_key });
  // useAnalytics reintenta la carga tres veces antes de mostrar el error.
  await expect(alert.getByText(textos.errores.missing_api_key, { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(alert.getByRole("button", { name: labels.reintentar, exact: true })).toBeVisible();
}

async function startRecalculation(page: Page, handleRefresh: (route: Route) => void | Promise<void>) {
  await page.route(isAnalytics, async route => {
    const url = new URL(route.request().url());
    if (isRefresh(url)) return handleRefresh(route);
    if (!isLoad(url)) return route.continue();
    const response = await route.fetch();
    const data: Analytics = await response.json();
    await route.fulfill({ response, json: { ...data, computed_at: computedAt } satisfies Analytics });
  });
  await withData(page);
  await Promise.all([
    page.waitForRequest(request => isRefresh(new URL(request.url()))),
    recalculateButton(page).click(),
  ]);
}

async function recalculationFailed(page: Page) {
  await startRecalculation(page, route => route.fulfill({ status: 500, json: { code: "analytics_failed" } }));
  const date = await page.evaluate(timestamp =>
    new Intl.DateTimeFormat("es", { dateStyle: "long" }).format(new Date(timestamp)), computedAt);
  const message = labels.errorRecalcular(date);
  const alert = page.getByRole("alert").filter({ hasText: message });
  await expect(alert.getByText(message, { exact: true })).toBeVisible();
  await expect(alert.getByRole("button", { name: labels.reintentar, exact: true })).toBeVisible();
  await expectAnalysisData(page);
}

async function recalculating(page: Page) {
  await startRecalculation(page, () => {});
  await expect(page.getByRole("progressbar")).toBeVisible();
  await expect(page.locator('[aria-busy="true"]').filter({ has: topicMap(page) })).toBeVisible();
}

async function demoAnalysis(page: Page) {
  const [response] = await Promise.all([
    page.waitForResponse(response => isLoad(new URL(response.url())) && response.ok()),
    page.goto(analisisPath),
  ]);
  const data: Analytics = await response.json();
  await expect(page.getByText(labels.subtituloDemo(data.stats.chunks), { exact: true })).toBeVisible();
  await expect(recalculateButton(page)).toHaveCount(0);
  await expectAnalysisData(page);
  return data;
}

export async function showManyDocuments(page: Page) {
  await page.route(isLoad, route => route.fulfill({ json: muchosDocumentos }));
  await page.goto(analisisPath);
  await expectAnalysisData(page);
}

export const pantallasAnalisis = {
  P14: insufficient,
  P15: loading,
  P16: withData,
  P17a: loadFailed,
  P17b: recalculationFailed,
  recalculando: recalculating,
  P18: demoAnalysis,
};
