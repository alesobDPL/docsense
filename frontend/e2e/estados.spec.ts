import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll } from "./fixtures/demo";
import { screens, type Screen } from "./fixtures/interceptar";

for (const state of Object.keys(screens) as Screen[]) {
  test(`${state} · captura`, async ({ page }, { project }) => {
    test.skip(state === "P9" && !project.name.startsWith("escritorio-"),
      "La invitación del visor cerrado solo se muestra en escritorio.");
    await screens[state](page);
    if (state === "P4" || state === "P11") await expectNoHorizontalScroll(page);
    await expect(page).toHaveScreenshot(`${state}.png`);
  });
}
