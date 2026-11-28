import { expect, test } from "@playwright/test";
import { textos } from "../lib/textos";
import { citation, openCitation, pageOne, viewer, expectHighlight } from "./fixtures/demo";

test("la cita 1 abre el pasaje de la página 1", async ({ page }, { project }) => {
  await openCitation(page);
  await expect(page).toHaveURL(({ searchParams }) =>
    searchParams.get("doc") === citation.doc_id &&
    searchParams.get("page") === "1" && searchParams.get("cita") === "1");
  await expect(pageOne(page)).toBeVisible();
  await expectHighlight(page);
  await expect(viewer(page).getByText(textos.visor.citadoEn(1), { exact: true })).toBeVisible();

  if (project.name.startsWith("movil-")) {
    await expect(page.getByRole("tab", { name: textos.workspace.fuente, selected: true })).toBeVisible();
  } else if (project.name.startsWith("tableta-")) {
    const dialog = page.getByRole("dialog", { name: textos.visor.titulo });
    await expect(dialog.getByRole("region", { name: textos.visor.titulo, exact: true })).toBeVisible();
  } else {
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});
