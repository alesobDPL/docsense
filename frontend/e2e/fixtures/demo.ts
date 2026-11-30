import { expect, type Page } from "@playwright/test";
import { textos } from "../../lib/textos";

export const collection = "Ventisca Logística";
export const demoPath = "/c/" + encodeURIComponent(collection);
// Actualizar el doc_id si se regenera la colección de demo/.
export const citation = { doc_id: "89e8ec774fbdbc92", doc_title: "manual-de-operacion" };
export const firstQuestion = textos.demo.sugeridas[0].text;

export function chipOne(page: Page) {
  return page.getByRole("button", { name: textos.chat.ariaCita(1, citation.doc_title, 1), exact: true });
}

export function viewer(page: Page) {
  return page.getByRole("region", { name: textos.visor.titulo, exact: true });
}

// Actualizar el total de 3 páginas si se regenera el manual de demo/.
export function pageOne(page: Page) {
  return viewer(page).getByRole("region", { name: textos.visor.pagina(1, 12), exact: true });
}

export async function askFirstQuestion(page: Page) {
  await page.goto(demoPath);
  await page.getByRole("button", { name: firstQuestion, exact: true }).click();
}

export async function openCitation(page: Page) {
  await askFirstQuestion(page);
  await chipOne(page).click();
}

export async function expectHighlight(page: Page) {
  const rect = pageOne(page).locator('div[aria-hidden="true"].pointer-events-none > div:visible').first();
  await expect(rect).toBeVisible();
  const box = await rect.boundingBox();
  expect(box?.width).toBeGreaterThan(0);
  expect(box?.height).toBeGreaterThan(0);
}

export async function expectNoHorizontalScroll(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
    .toBeLessThanOrEqual(0);
}
