import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useSyncExternalStore } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import Page from "@/app/page";
import CollectionPage from "@/app/c/[coleccion]/page";
import { Providers } from "@/app/providers";
import { ApiError } from "@/lib/api/errores";
import type { ChatMessage, Citation, Collection } from "@/lib/api/types";
import { textos } from "@/lib/textos";
import { Workspace } from "./Workspace";

const collection = "Mis informes";
const path = "/c/Mis%20informes";
const citation: Citation = {
  doc_id: "0123456789abcdef", doc_title: "Guía", n: 1, page: 2,
  chunk_id: "p2", quote: "Pasaje citado", score: 1, highlight: null,
};
const chipName = textos.chat.ariaCita(citation.n, citation.doc_title, citation.page);
const doc = { ...citation, pages: 3, chunks: 2, has_file: true };
const config = { data: { demo: false, max_files: 3 } };
const collections = { data: [] as Collection[], isLoading: false, isError: false, refetch: vi.fn() };
const chat = { messages: [] as ChatMessage[], send: vi.fn(), retry: vi.fn(), pending: false, error: null };
const ingest = vi.fn();
const useIngest = vi.fn<(name: string) => { mutateAsync: typeof ingest }>(() => ({ mutateAsync: ingest }));
vi.mock("@/lib/api/hooks", () => ({
  useConfig: () => config, useCollections: () => collections, useDocs: () => ({ data: [doc] }),
  useChat: () => chat, useIngest: (name: string) => useIngest(name),
}));

function currentUrl() { return window.location.pathname + window.location.search; }
function notify() { window.dispatchEvent(new Event("popstate")); }
function subscribe(listener: () => void) {
  window.addEventListener("popstate", listener);
  return () => window.removeEventListener("popstate", listener);
}
const router = {
  push: vi.fn((url: string) => { window.history.pushState(null, "", url); notify(); }),
  replace: vi.fn((url: string) => { window.history.replaceState(null, "", url); notify(); }),
  back: vi.fn(() => window.history.back()),
};
vi.mock("next/navigation", () => ({
  useRouter: () => router, usePathname: () => path,
  useSearchParams: () => new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search)),
}));
vi.mock("@/components/visor/PdfViewer", () => ({
  PdfViewer: (props: {
    fileUrl: string; page: number; citation?: Citation; hasFile: boolean;
    onClose: () => void; onReupload: () => void;
  }) => (
    <section aria-label={textos.visor.titulo} data-file={props.hasFile && props.fileUrl} data-page={props.page}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          props.onClose();
        }
      }}>
      {props.citation?.quote}
      <button onClick={props.onClose}>{textos.visor.cerrar}</button>
      <button onClick={props.onReupload}>{textos.visor.volverASubir}</button>
    </section>
  ),
}));

function viewport(width: number) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("min-width") && width >= Number(query.match(/\d+/)?.[0]),
    media: query, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    addListener: vi.fn(), removeListener: vi.fn(),
  }));
}
function answer(quote = citation.quote): ChatMessage {
  return {
    id: quote, role: "assistant", text: "Respuesta [1]",
    response: { answer: "Respuesta [1]", citations: [{ ...citation, quote }], intent: "qa", abstained: false, metrics: {}, chunks_used: [] },
  };
}
function renderWorkspace() {
  return render(<Workspace coleccion={collection} />, { wrapper: Providers });
}
function upload(...names: string[]) {
  fireEvent.change(screen.getByLabelText(textos.subida.elegir), {
    target: { files: names.map((name) => new File(["pdf"], name, { type: "application/pdf" })) },
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  ingest.mockReset();
  viewport(1440);
  window.history.replaceState(null, "", path);
  localStorage.clear();
  collections.data = [];
  collections.isLoading = false;
  collections.isError = false;
  config.data.demo = false;
  chat.messages = [];
});
afterEach(() => vi.unstubAllGlobals());

test("P1 permite subir PDFs a la colección inicial y abre su ruta", async () => {
  ingest.mockResolvedValueOnce({});
  render(<Page />, { wrapper: Providers });
  expect(screen.getByRole("heading", { name: textos.workspace.bienvenida })).toBeVisible();
  expect(screen.getByText(textos.workspace.descripcion)).toBeVisible();
  expect(screen.getByText(textos.subida.limite(config.data.max_files))).toBeVisible();
  upload("guía.pdf");
  await waitFor(() => expect(currentUrl()).toBe("/c/Mis%20documentos"));
  expect(useIngest).toHaveBeenCalledWith(textos.workspace.coleccionInicial);
  expect(ingest).toHaveBeenCalledOnce();
});

test("la raíz abre la última colección si todavía existe", () => {
  collections.data = ["Otra", collection].map((name) => ({ name, docs: 1, chunks: 1 }));
  localStorage.setItem("docsense:ultima", collection);
  render(<Page />, { wrapper: Providers });
  expect(router.replace).toHaveBeenCalledWith(path);
});

test("la ruta de colección decodifica el nombre antes de montar el espacio de trabajo", async () => {
  const name = "Guías y fichas";
  const page = await CollectionPage({ params: Promise.resolve({ coleccion: encodeURIComponent(name) }) });
  render(page, { wrapper: Providers });
  expect(localStorage.getItem("docsense:ultima")).toBe(name);
  expect(screen.getByRole("button", { name: textos.header.coleccion + ": " + name })).toBeVisible();
});

test("la raíz espera las colecciones, permite reintentar y descarta un nombre guardado obsoleto", () => {
  collections.isLoading = true;
  const view = render(<Page />, { wrapper: Providers });
  expect(screen.queryByLabelText(textos.subida.elegir)).toBeNull();
  collections.isLoading = false;
  collections.isError = true;
  view.rerender(<Page />);
  fireEvent.click(screen.getByRole("button", { name: textos.app.reintentar }));
  expect(collections.refetch).toHaveBeenCalledOnce();
  collections.isError = false;
  collections.data = [{ name: collection, docs: 1, chunks: 1 }];
  localStorage.setItem("docsense:ultima", "Antigua");
  view.rerender(<Page />);
  expect(router.replace).toHaveBeenCalledWith(path);
});

test("P1 espera a que termine la subida aunque ya aparezca la primera colección", async () => {
  let finish!: () => void;
  ingest.mockResolvedValueOnce({}).mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve; }));
  const view = render(<Page />, { wrapper: Providers });
  upload("uno.pdf", "dos.pdf");
  collections.data = [{ name: textos.workspace.coleccionInicial, docs: 1, chunks: 1 }];
  view.rerender(<Page />);
  expect(router.replace).not.toHaveBeenCalled();
  expect(router.push).not.toHaveBeenCalled();
  await act(async () => finish());
  expect(currentUrl()).toBe("/c/Mis%20documentos");
});

test("P1 explica un fallo de subida y permite volver a elegir el PDF", async () => {
  ingest.mockRejectedValueOnce(new ApiError(400, "no_text", ""));
  render(<Page />, { wrapper: Providers });
  upload("vacío.pdf");
  expect(await screen.findByRole("alert")).toHaveTextContent(textos.errores.no_text);
  expect(screen.getByLabelText(textos.subida.elegir)).toBeEnabled();
  expect(router.replace).not.toHaveBeenCalled();
});

test("cada cita crea una entrada desde la que Atrás vuelve al chat", async () => {
  chat.messages = [answer()];
  window.history.replaceState(null, "", path + "?doc=anterior&page=1");
  renderWorkspace();
  const chip = screen.getAllByRole("button", { name: chipName })[0];
  fireEvent.click(chip);
  await screen.findByRole("button", { name: textos.visor.cerrar });
  expect(router.push).toHaveBeenCalledWith(path + "?doc=" + doc.doc_id + "&page=2&cita=1");
  act(() => router.back());
  await waitFor(() => expect(screen.queryByRole("button", { name: textos.visor.cerrar })).toBeNull());
  expect(currentUrl()).toBe(path);
  expect(chip).toHaveFocus();
});

test("P9 invita a abrir una cita y las preguntas normales se envían sin identificador", () => {
  renderWorkspace();
  expect(screen.getByText(textos.workspace.visorCerrado)).toBeVisible();
  expect(localStorage.getItem("docsense:ultima")).toBe(collection);
  const [question] = textos.chat.preguntasDesdeTitulos([doc.doc_title]);
  fireEvent.click(screen.getByRole("button", { name: question }));
  expect(chat.send).toHaveBeenCalledWith(question);
});

test("P18 ofrece las cuatro preguntas de demo con su identificador", () => {
  config.data.demo = true;
  renderWorkspace();
  for (const { text } of textos.demo.sugeridas) expect(screen.getByRole("button", { name: text })).toBeVisible();
  const second = textos.demo.sugeridas[1];
  fireEvent.click(screen.getByRole("button", { name: second.text }));
  expect(chat.send).toHaveBeenCalledWith(second.text, "s2");
  expect(screen.getByLabelText(textos.subida.elegir)).toBeDisabled();
});

test.each([1440, 1024, 390])("abrir y cerrar una cita devuelve el foco al chip a %i px", async (width) => {
  viewport(width);
  chat.messages = [answer()];
  renderWorkspace();
  const chip = screen.getAllByRole("button", { name: chipName })[0];
  fireEvent.click(chip);
  const close = await screen.findByRole("button", { name: textos.visor.cerrar });
  expect(currentUrl()).toBe(path + "?doc=" + doc.doc_id + "&page=2&cita=1");
  if (width === 390) expect(screen.getByRole("tab", { name: textos.workspace.fuente })).toHaveAttribute("aria-selected", "true");
  if (width === 1024) expect(screen.getByRole("dialog", { name: textos.visor.titulo })).toContainElement(close);
  close.focus();
  if (width === 390) act(() => router.back());
  else fireEvent.click(close);
  await waitFor(() => expect(screen.queryByRole("button", { name: textos.visor.cerrar })).toBeNull());
  expect(currentUrl()).toBe(path);
  await waitFor(() => expect(chip).toHaveFocus());
  if (width === 390) expect(screen.getByRole("tab", { name: textos.workspace.chat })).toHaveAttribute("aria-selected", "true");
});

test("un enlace usa la última cita coincidente y admite documentos sin conversación", async () => {
  window.history.replaceState(null, "", path + "?doc=" + doc.doc_id + "&page=3&cita=1");
  chat.messages = [answer("Anterior"), answer("Reciente")];
  const view = renderWorkspace();
  const viewer = await screen.findByRole("region", { name: textos.visor.titulo });
  expect(viewer).toHaveAttribute("data-file", "/api/collections/Mis%20informes/docs/" + doc.doc_id + "/file");
  expect(viewer).toHaveAttribute("data-page", "3");
  expect(within(viewer).getByText("Reciente")).toBeVisible();
  chat.messages = [];
  view.rerender(<Workspace coleccion={collection} />);
  expect(within(viewer).queryByText("Reciente")).toBeNull();
  fireEvent.click(within(viewer).getByRole("button", { name: textos.visor.cerrar }));
  expect(router.replace).toHaveBeenCalledWith(path);
});

test("Escape dentro del visor de tableta retrocede una sola entrada", async () => {
  viewport(1024);
  chat.messages = [answer()];
  renderWorkspace();
  const chip = screen.getAllByRole("button", { name: chipName })[0];
  fireEvent.click(chip);
  const closeButton = await screen.findByRole("button", { name: textos.visor.cerrar });
  fireEvent.keyDown(closeButton, { key: "Escape" });
  expect(router.back).toHaveBeenCalledOnce();
  await waitFor(() => expect(chip).toHaveFocus());
});

test.each([1024, 390])("elegir un documento y volver a subirlo muestra las fuentes a %i px", async (width) => {
  viewport(width);
  renderWorkspace();
  fireEvent.click(screen.getByRole("button", { name: textos.workspace.mostrarFuentes }));
  const sidebar = screen.getByRole("complementary", { name: textos.fuentes.titulo });
  const source = within(sidebar).getByRole("button", { name: new RegExp(doc.doc_title) });
  fireEvent.click(source);
  expect(currentUrl()).toBe(path + "?doc=" + doc.doc_id + "&page=1");
  fireEvent.click(await screen.findByRole("button", { name: textos.visor.volverASubir }));
  await waitFor(() => expect(currentUrl()).toBe(path));
  expect(screen.getByLabelText(textos.subida.elegir)).toBeEnabled();
  if (width === 390) expect(screen.getByRole("dialog", { name: textos.fuentes.titulo })).toBeVisible();
});

test("P2 bloquea el chat durante la subida e indexación y muestra el resultado por archivo", async () => {
  let progress!: (pct: number) => void;
  let complete!: () => void;
  ingest.mockImplementationOnce(({ onProgress }) => new Promise<void>((resolve) => {
    progress = onProgress;
    complete = resolve;
  }));
  renderWorkspace();
  upload("guía.pdf");
  expect(screen.getByRole("textbox", { name: textos.chat.pregunta })).toBeDisabled();
  expect(screen.getByText(textos.subida.indexando(1))).toBeVisible();
  act(() => progress(43));
  expect(screen.getByText(textos.subida.subiendo(43))).toBeVisible();
  act(() => progress(100));
  expect(screen.getByText(textos.subida.archivoIndexando)).toBeVisible();
  expect(screen.getByRole("textbox", { name: textos.chat.pregunta })).toBeDisabled();
  await act(async () => complete());
  expect(screen.getByText(textos.subida.archivoListo)).toBeVisible();
  expect(screen.getByRole("textbox", { name: textos.chat.pregunta })).toBeEnabled();
  ingest.mockRejectedValueOnce(new ApiError(400, "no_text", ""));
  upload("vacío.pdf");
  expect(await screen.findByText(textos.errores.no_text)).toBeVisible();
});

test("el selector permite crear una colección con el nombre codificado", async () => {
  const user = userEvent.setup();
  renderWorkspace();
  await user.click(screen.getByRole("button", { name: textos.header.coleccion + ": " + collection }));
  await user.click(screen.getByRole("menuitem", { name: textos.header.nuevaColeccion }));
  await user.type(screen.getByRole("textbox", { name: textos.header.nombreColeccion }), " Guías ");
  await user.click(screen.getByRole("button", { name: textos.header.crearColeccion }));
  expect(router.push).toHaveBeenCalledWith("/c/Gu%C3%ADas");
});
