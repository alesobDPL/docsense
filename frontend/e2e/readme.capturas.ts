import { expect, test, type Locator, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { textos } from "../lib/textos";
import { pantallasAnalisis } from "./fixtures/analisis";
import { chipOne, demoPath, expectHighlight, openCitation, viewer } from "./fixtures/demo";

const root = fileURLToPath(new URL("../..", import.meta.url));
const images = join(root, "docs", "img");
const recordings = join(root, "frontend", "test-results", "readme");

async function capture(page: Page, filename: string, fullPage = false) {
  await mkdir(images, { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(images, filename), animations: "disabled", caret: "hide", fullPage });
}

async function clickWithMouse(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error("No se pudo localizar el elemento para mover el cursor.");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 15 });
  await target.click();
}

test("captura la cita en escritorio oscuro", async ({ page }, { project }) => {
  test.skip(project.name !== "escritorio-dark");
  await openCitation(page);
  await expectHighlight(page);
  await capture(page, "cita-oscuro.png");
});

test("captura Análisis en escritorio claro", async ({ page }, { project }) => {
  test.skip(project.name !== "escritorio-light");
  await pantallasAnalisis.P18(page);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await capture(page, "analisis-claro.png", true);
});

test("captura el pasaje en Fuente en móvil", async ({ page }, { project }) => {
  test.skip(project.name !== "movil-dark");
  await openCitation(page);
  await expect(page.getByRole("tab", { name: textos.workspace.fuente, selected: true })).toBeVisible();
  await expectHighlight(page);
  await capture(page, "movil-cita.png");
});

test("graba el flujo de una cita", async ({ context }, { project }) => {
  test.skip(project.name !== "gif-light");
  const createdAt = performance.now();
  const page = await context.newPage();
  const elapsed = () => (performance.now() - createdAt) / 1000;
  await page.goto(demoPath);

  const questions = textos.demo.sugeridas.map(({ text }) =>
    page.getByRole("button", { name: text, exact: true }));
  for (const question of questions) await expect(question).toBeVisible();
  await expect(page.getByText(textos.chat.tituloVacio, { exact: true })).toBeVisible();
  const sources = page.getByRole("complementary", { name: textos.fuentes.titulo });
  const docsCount = 3;
  await expect(sources.getByRole("listitem")).toHaveCount(docsCount);
  await page.evaluate(() => document.fonts.ready);

  // La demo responde desde disco tan rápido que, sin retener la petición, la carga
  // no se pintaría y el GIF no la mostraría. Retenemos /api/chat hasta ver el
  // esqueleto «buscando» y luego llamamos a route.continue() sin sustituir la respuesta del servidor.
  let releaseChat!: () => void;
  const loadingVisible = new Promise<void>(resolve => { releaseChat = resolve; });
  await page.route("**/api/chat", async route => {
    await loadingVisible;
    await route.continue();
  }, { times: 1 });

  const inicio_s = elapsed();
  await page.waitForTimeout(1000);
  try {
    await clickWithMouse(page, questions[0]);
    await expect(page.getByText(textos.chat.buscando(docsCount), { exact: true })).toBeVisible();
    await page.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))));
  } finally {
    releaseChat();
  }

  const citation = chipOne(page);
  await expect(citation).toBeVisible();
  await page.waitForTimeout(2000);
  await clickWithMouse(page, citation);
  await expectHighlight(page);
  await expect(viewer(page).getByText(textos.visor.citadoEn(1), { exact: true })).toBeVisible();
  await page.waitForTimeout(3000);
  const fin_s = elapsed();

  const video = page.video()!;
  await page.close();
  await mkdir(recordings, { recursive: true });
  await video.saveAs(join(recordings, "flujo-cita.webm"));
  await writeFile(join(recordings, "flujo-cita.json"), JSON.stringify({ inicio_s, fin_s }) + "\n", "utf8");
  expect(fin_s - inicio_s).toBeLessThanOrEqual(12);
});
