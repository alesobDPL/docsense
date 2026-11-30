import { expect, test } from "@playwright/test";
import { textos } from "../lib/textos";
import { pantallasAnalisis, topicMap } from "./fixtures/analisis";
import { askFirstQuestion, chipOne, demoPath, pageOne, viewer } from "./fixtures/demo";

test("Tab llega a la cita y Escape devuelve el foco al chip", async ({ page }) => {
  await askFirstQuestion(page);
  const chip = chipOne(page);
  await expect(chip).toBeVisible();
  for (let tabs = 0; tabs < 30; tabs++) {
    await page.keyboard.press("Tab");
    if (await chip.evaluate(button => button === document.activeElement)) break;
  }
  await expect(chip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(pageOne(page)).toBeFocused();
  await expect(page).toHaveURL(url => url.searchParams.has("doc"));
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(url => !url.searchParams.has("doc"));
  await expect(viewer(page)).toHaveCount(0);
  await expect(chip).toBeFocused();
});

test("Tab llega al punto y Enter y Escape controlan el enlace al chat", async ({ page }, { project }) => {
  const { docs, topics, points } = await pantallasAnalisis.P18(page);
  const firstPoint = points[0];
  const doc = docs.find(({ doc_id }) => doc_id === firstPoint.doc_id)!;
  const topic = topics.find(({ id }) => id === firstPoint.topic);
  const name = textos.analisis.punto(doc.doc_title, firstPoint.page, topic?.label ?? textos.analisis.otros);
  const point = topicMap(page).getByRole("button", { name, exact: true }).first();
  const link = page.getByRole("link", { name: textos.analisis.abrirEnChat, exact: true });

  await expect(point).toBeVisible();
  for (let tabs = 0; tabs < 80; tabs++) {
    await page.keyboard.press("Tab");
    if (await point.evaluate(button => button === document.activeElement)) break;
  }
  await expect(point).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(link).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(link).toHaveCount(0);
  if (!project.name.startsWith("movil-")) await expect(point).toBeFocused();

  await point.press("Enter");
  await expect(link).toBeVisible();
  await link.press("Enter");
  await expect(page).toHaveURL(url => url.pathname === demoPath &&
    url.searchParams.get("doc") === firstPoint.doc_id &&
    url.searchParams.get("page") === String(firstPoint.page));
  const pagePrefix = textos.visor.pagina(firstPoint.page, doc.pages).split("/")[0] + "/";
  await expect(viewer(page).getByRole("region", { name: new RegExp(`^${pagePrefix}`) })).toBeVisible();
});

test("Espacio desactiva y restaura un tema desde la leyenda", async ({ page }) => {
  const { topics } = await pantallasAnalisis.P18(page);
  const points = topicMap(page).getByRole("button");
  const initialCount = await points.count();
  const label = topics.find(({ color_slot }) => color_slot !== null)?.label ?? textos.analisis.otros;
  const firstTopic = page.getByRole("button", { name: label, exact: true }).first();

  await expect(firstTopic).toHaveAttribute("aria-pressed", "true");
  await firstTopic.focus();
  await page.keyboard.press("Space");
  await expect(firstTopic).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => points.count()).toBeLessThan(initialCount);
  await page.keyboard.press("Space");
  await expect(firstTopic).toHaveAttribute("aria-pressed", "true");
  await expect(points).toHaveCount(initialCount);
});
