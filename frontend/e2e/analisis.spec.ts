import { expect, test } from "@playwright/test";
import { textos } from "../lib/textos";
import { muchosDocumentos, pantallasAnalisis, showManyDocuments, topicMap } from "./fixtures/analisis";
import { expectNoHorizontalScroll } from "./fixtures/demo";

for (const [state, prepare] of Object.entries(pantallasAnalisis)) {
  test(`${state} · captura de Análisis`, async ({ page }) => {
    await prepare(page);
    await expectNoHorizontalScroll(page);
    await expect(page).toHaveScreenshot(`${state}.png`);
  });
}

test("Ocho documentos no provocan scroll horizontal de página", async ({ page }) => {
  await showManyDocuments(page);
  const heatmap = page.getByRole("group", { name: textos.analisis.similitud, exact: true });
  await expect(heatmap.getByRole("img")).toHaveCount(muchosDocumentos.docs.length ** 2);
  await expectNoHorizontalScroll(page);
});

test("Los tooltips de los puntos extremos quedan dentro del mapa", async ({ page }) => {
  await showManyDocuments(page);
  const map = topicMap(page);
  const container = map.locator("..");
  const tooltip = container.getByRole("tooltip");
  const { docs, topics, points } = muchosDocumentos;
  const extremes = [
    points.reduce((left, point) => point.x < left.x ? point : left),
    points.reduce((right, point) => point.x > right.x ? point : right),
    points.reduce((top, point) => point.y > top.y ? point : top),
  ];

  for (const point of extremes) {
    const doc = docs.find(({ doc_id }) => doc_id === point.doc_id)!;
    const topic = topics.find(({ id }) => id === point.topic)!;
    const name = textos.analisis.punto(doc.doc_title, point.page, topic.label);
    await test.step(name, async () => {
      await map.getByRole("button", { name, exact: true }).focus();
      await expect(tooltip).toHaveText(name);
      const bounds = (await container.boundingBox())!;
      const box = (await tooltip.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(bounds.x - 1);
      expect(box.y).toBeGreaterThanOrEqual(bounds.y - 1);
      expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1);
      expect(box.y + box.height).toBeLessThanOrEqual(bounds.y + bounds.height + 1);
    });
  }
});
