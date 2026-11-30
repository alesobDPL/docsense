import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { pantallasAnalisis } from "./fixtures/analisis";
import { screens } from "./fixtures/interceptar";

const accessibleScreens = { ...screens, P14: pantallasAnalisis.P14, P16: pantallasAnalisis.P16 };

for (const state of ["P1", "P6", "P11", "P18", "P14", "P16"] as const) {
  test(`${state} · accesibilidad WCAG A y AA`, async ({ page }) => {
    await accessibleScreens[state](page);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const findings = violations
      .filter(({ impact }) => impact === "serious" || impact === "critical")
      .map(({ id, impact, nodes }) => ({ regla: id, impacto: impact, selectores: nodes.map(node => node.target) }));
    expect(findings, `Violaciones de axe en ${state}: ${JSON.stringify(findings, null, 2)}`).toEqual([]);
  });
}
