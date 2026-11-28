import { expect, type Page } from "@playwright/test";
import type { ChatResponse, Doc, IngestResponse } from "../../lib/api/types";
import { textos } from "../../lib/textos";
import { askFirstQuestion, chipOne, citation, demoPath, expectHighlight, firstQuestion, openCitation, pageOne, viewer } from "./demo";

export const pdf = { name: "albaran.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") };
const ingestRoute = "**/api/ingest";
const chatRoute = "**/api/chat";
const abstention = "No encontré evidencia suficiente en los documentos. Prueba a reformular la pregunta.";

export function uploadInput(page: Page) {
  return page.getByLabel(textos.subida.elegir, { exact: true });
}

function enableUploads(page: Page) {
  return page.route("**/api/config", route => route.fulfill({ json: { demo: false, max_files: 5 } }));
}

async function emptyHome(page: Page) {
  await enableUploads(page);
  await page.route("**/api/collections", route => route.fulfill({ json: [] }));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: textos.workspace.bienvenida })).toBeVisible();
  await expect(uploadInput(page)).toBeEnabled();
}

export async function acceptUpload(page: Page) {
  const doc: Doc = { doc_id: "albaran", doc_title: pdf.name, pages: 1, chunks: 1, has_file: true };
  const collection = encodeURIComponent(textos.workspace.coleccionInicial);
  await page.route(`**/api/collections/${collection}/docs`, route => route.fulfill({ json: [doc] }));
  await page.route(ingestRoute, route => route.fulfill({
    json: { ok: true, chunks: 1, docs: [doc.doc_title], doc_ids: [doc.doc_id] } satisfies IngestResponse,
  }));
}

async function showSources(page: Page) {
  if (page.viewportSize()!.width < 1280) {
    await page.getByRole("button", { name: textos.workspace.mostrarFuentes }).click();
  }
}

async function submitPendingUpload(page: Page) {
  await enableUploads(page);
  // Sin fulfill, continue ni abort: la petición queda pendiente hasta cerrar el contexto.
  await page.route(ingestRoute, () => {});
  await page.goto(demoPath);
  await showSources(page);
  await Promise.all([page.waitForRequest(ingestRoute), uploadInput(page).setInputFiles(pdf)]);
  const row = page.getByRole("listitem").filter({ hasText: pdf.name });
  await expect(row.getByRole("progressbar").or(row.getByText(textos.subida.archivoIndexando))).toBeVisible();
  // En móvil las fuentes ocupan un diálogo. Volvemos al chat para ver el estado de indexación.
  if (page.viewportSize()!.width < 768) await page.keyboard.press("Escape");
  await expect(page.getByRole("textbox", { name: textos.chat.pregunta })).toBeDisabled();
  await expect(page.getByText(textos.subida.indexando(1), { exact: true })).toBeVisible();
}

async function failedUpload(page: Page) {
  await emptyHome(page);
  await page.route(ingestRoute, route => route.fulfill({ status: 400, json: { code: "no_text" } }));
  await uploadInput(page).setInputFiles(pdf);
  const row = page.getByRole("listitem").filter({ hasText: pdf.name });
  await expect(row.getByRole("alert")).toHaveText(textos.errores.no_text);
}

async function emptyChat(page: Page) {
  await page.goto(demoPath);
  await expect(page.getByRole("heading", { name: textos.chat.tituloVacio })).toBeVisible();
  for (const { text } of textos.demo.sugeridas) {
    await expect(page.getByRole("button", { name: text })).toBeVisible();
  }
}

async function pendingAnswer(page: Page) {
  await page.route(chatRoute, () => {});
  await askFirstQuestion(page);
  await expect(page.getByText(firstQuestion, { exact: true })).toBeVisible();
  await expect(page.getByText(textos.chat.buscando(3), { exact: true })).toBeVisible();
}

async function citedAnswer(page: Page) {
  await askFirstQuestion(page);
  await expect(chipOne(page)).toBeVisible();
  await expect(page.getByRole("heading", { name: textos.chat.fuentes })).toBeVisible();
}

async function abstainedAnswer(page: Page) {
  await page.route(chatRoute, route => route.fulfill({
    json: {
      answer: abstention, intent: "abstain", abstained: true, citations: [], chunks_used: [], metrics: {},
    } satisfies ChatResponse,
  }));
  await askFirstQuestion(page);
  await expect(page.getByText(firstQuestion, { exact: true })).toBeVisible();
  await expect(page.getByText(abstention, { exact: true })).toBeVisible();
  const chat = page.getByRole("region", { name: textos.workspace.chat, exact: true });
  await expect(chat.getByRole("paragraph").getByRole("button")).toHaveCount(0);
  await expect(chat.getByRole("heading", { name: textos.chat.fuentes })).toHaveCount(0);
}

async function failedChat(page: Page) {
  await page.route(chatRoute, route => route.fulfill({ status: 503, json: { code: "missing_api_key" } }));
  await askFirstQuestion(page);
  const alert = page.getByRole("alert").filter({ hasText: textos.errores.missing_api_key });
  await expect(alert.getByText(textos.errores.missing_api_key)).toBeVisible();
  await expect(alert.getByRole("button", { name: textos.app.reintentar })).toBeVisible();
}

async function closedViewer(page: Page) {
  await openCitation(page);
  await viewer(page).getByRole("button", { name: textos.visor.cerrar }).click();
  await expect(viewer(page)).toHaveCount(0);
  await expect(page.getByText(textos.workspace.visorCerrado)).toBeVisible();
}

async function loadingPdf(page: Page) {
  const fileRoute = `**/api/collections/*/docs/${citation.doc_id}/file`;
  await page.route(fileRoute, () => {});
  await Promise.all([page.waitForRequest(fileRoute), openCitation(page)]);
  await expect(viewer(page).getByRole("status", { name: textos.visor.cargando })).toBeVisible();
}

async function highlightedPdf(page: Page) {
  await openCitation(page);
  await expectHighlight(page);
  await expect(pageOne(page).getByText(textos.visor.citadoEn(1), { exact: true })).toBeVisible();
}

async function unmarkedPdf(page: Page) {
  await page.route(chatRoute, async route => {
    const response = await route.fetch();
    const data: ChatResponse = await response.json();
    const citations = data.citations.map(cite => cite.n === 1 ? { ...cite, highlight: null } : cite);
    await route.fulfill({ response, json: { ...data, citations } });
  });
  await openCitation(page);
  await expect(pageOne(page).getByRole("status")).toHaveText(textos.visor.pasajeNoMarcado);
}

async function missingPdf(page: Page) {
  await page.route("**/api/collections/*/docs", async route => {
    const response = await route.fetch();
    const docs: Doc[] = await response.json();
    await route.fulfill({ response, json: docs.map(doc =>
      doc.doc_id === citation.doc_id ? { ...doc, has_file: false } : doc) });
  });
  await openCitation(page);
  await expect(viewer(page).getByText(textos.visor.archivoNoGuardado)).toBeVisible();
  await expect(viewer(page).getByRole("button", { name: textos.visor.volverASubir })).toBeVisible();
}

async function readOnlyDemo(page: Page) {
  await page.goto(demoPath);
  await expect(page.getByText(textos.demo.distintivo, { exact: true })).toBeVisible();
  await showSources(page);
  await expect(uploadInput(page)).toBeDisabled();
  await expect(page.getByText(textos.demo.subidaDeshabilitada, { exact: true })).toBeVisible();
}

export const screens = {
  P1: emptyHome, P2: submitPendingUpload, P3: failedUpload, P4: emptyChat, P5: pendingAnswer,
  P6: citedAnswer, P7: abstainedAnswer, P8: failedChat, P9: closedViewer, P10: loadingPdf,
  P11: highlightedPdf, P12: unmarkedPdf, P13: missingPdf, P18: readOnlyDemo,
};
export type Screen = keyof typeof screens;
