import { expect, test } from "@playwright/test";
import { askFirstQuestion, chipOne, pageOne, viewer } from "./fixtures/demo";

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
