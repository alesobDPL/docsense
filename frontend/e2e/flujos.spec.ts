import { expect, test, type Page } from "@playwright/test";
import { textos } from "../lib/textos";
import { collection, demoPath, expectNoHorizontalScroll, viewer } from "./fixtures/demo";
import { acceptUpload, pdf, screens, uploadInput } from "./fixtures/interceptar";

async function selectTheme(page: Page, name: string) {
  await page.getByRole("button", { name: textos.header.tema }).click();
  await page.getByRole("menuitemradio", { name, exact: true }).click();
}

test("el tema manual persiste y Sistema sigue los cambios del navegador", async ({ page }) => {
  await page.goto(demoPath);
  const html = page.locator("html");
  await page.emulateMedia({ colorScheme: "light" });
  await selectTheme(page, textos.header.temaOscuro);
  await expect(html).toHaveClass(/\bdark\b/);
  await page.reload();
  await page.getByRole("button", { name: textos.header.tema }).click();
  await expect(page.getByRole("menuitemradio", { name: textos.header.temaOscuro })).toBeChecked();
  await expect(html).toHaveClass(/\bdark\b/);
  await page.getByRole("menuitemradio", { name: textos.header.temaClaro }).click();
  await expect(html).not.toHaveClass(/\bdark\b/);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(html).not.toHaveClass(/\bdark\b/);
  await selectTheme(page, textos.header.temaSistema);
  await expect(html).toHaveClass(/\bdark\b/);
  await page.emulateMedia({ colorScheme: "light" });
  await expect(html).not.toHaveClass(/\bdark\b/);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(html).toHaveClass(/\bdark\b/);
});

test.describe("flujos de escritorio", { tag: "@solo-claro" }, () => {
  test("subir el primer PDF abre la colección inicial", async ({ page }) => {
    await screens.P1(page);
    await acceptUpload(page);
    await uploadInput(page).setInputFiles(pdf);
    await expect(page).toHaveURL(url => decodeURIComponent(url.pathname) === "/c/" + textos.workspace.coleccionInicial);
    await expect(page.getByRole("complementary", { name: textos.fuentes.titulo })
      .getByRole("button", { name: pdf.name, exact: false })).toBeVisible();
  });

  test("el error de lectura aparece junto al PDF enviado", async ({ page }) => {
    await screens.P3(page);
  });

  test("se rechaza un TXT antes de enviarlo", async ({ page }) => {
    await screens.P1(page);
    const requests: string[] = [];
    await page.route("**/api/ingest", route => {
      requests.push(route.request().method());
      return route.abort();
    });
    await uploadInput(page).setInputFiles({ name: "notas.txt", mimeType: "text/plain", buffer: Buffer.from("Notas") });
    const alert = page.getByRole("alert").filter({ hasText: textos.errores.not_pdf });
    await expect(alert).toHaveText(textos.errores.not_pdf);
    expect(requests).toEqual([]);
  });

  test("el enlace de una colección inexistente lleva a la demo", async ({ page }) => {
    await page.goto("/c/no-existe");
    const alert = page.getByRole("alert").filter({ hasText: textos.workspace.coleccionInexistente });
    await expect(alert).toHaveText(textos.workspace.coleccionInexistente);
    await page.getByRole("link", { name: textos.workspace.abrirColeccion(collection) }).click();
    await expect(page).toHaveURL(demoPath);
    await expect(page.getByRole("heading", { name: textos.chat.sugerencias })).toBeVisible();
  });

  test("a 1280 px fuentes, chat y visor caben en la misma fila", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await screens.P11(page);
    const panels = [
      page.getByRole("complementary", { name: textos.fuentes.titulo }),
      page.getByRole("region", { name: textos.workspace.chat }),
      viewer(page),
    ];
    const boxes = await Promise.all(panels.map(async panel => {
      await expect(panel).toBeInViewport({ ratio: 1 });
      return (await panel.boundingBox())!;
    }));
    const [sources, chat, reader] = boxes;
    expect(sources.x + sources.width).toBeLessThanOrEqual(chat.x);
    expect(chat.x + chat.width).toBeLessThanOrEqual(reader.x);
    expect(Math.max(...boxes.map(box => box.y))).toBeLessThan(Math.min(...boxes.map(box => box.y + box.height)));
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expectNoHorizontalScroll(page);
  });
});
