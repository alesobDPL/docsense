import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { screens } from "./fixtures/interceptar";

for (const state of ["P1", "P6", "P11", "P18"] as const) {
  test(`${state} · accesibilidad WCAG A y AA`, async ({ page }) => {
    await screens[state](page);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const findings = violations
      .filter(({ impact }) => impact === "serious" || impact === "critical")
      .map(({ id, impact, nodes }) => ({ regla: id, impacto: impact, selectores: nodes.map(node => node.target) }));
    expect(findings, `Violaciones de axe en ${state}: ${JSON.stringify(findings, null, 2)}`).toEqual([]);
  });
}
