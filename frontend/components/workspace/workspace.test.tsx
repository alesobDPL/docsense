import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useSyncExternalStore } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import Page from "@/app/page";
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
const useIngest = vi.fn(() => ({ mutateAsync: ingest }));
vi.mock("@/lib/api/hooks", () => ({
  useConfig: () => config, useCollections: () => collections, useDocs: () => ({ data: [doc] }),
  useChat: () => chat, useIngest: (name: string) => useIngestMock(name),
}));

function useIngestMock(name: string) {
  return useIngest(name);
}

let entries: string[];
function notify() { window.dispatchEvent(new Event("popstate")); }
function subscribe(listener: () => void) {
  window.addEventListener("popstate", listener);
  return () => window.removeEventListener("popstate", listener);
}
const router = {
  push: vi.fn((url: string) => { entries.push(url); notify(); }),
  replace: vi.fn((url: string) => { entries[entries.length - 1] = url; notify(); }),
  back: vi.fn(() => { if (entries.length > 1) entries.pop(); notify(); }),
};
vi.mock("next/navigation", () => ({
  useRouter: () => router, usePathname: () => path,
  useSearchParams: () => new URLSearchParams(useSyncExternalStore(subscribe, () => entries.at(-1)?.split("?")[1] ?? "")),
}));
vi.mock("@/components/visor/PdfViewer", () => ({
  PdfViewer: (props: {
    fileUrl: string; page: number; citation?: Citation; hasFile: boolean;
    onClose: () => void; onReupload: () => void;
  }) => (
    <section aria-label={textos.visor.titulo} data-file={props.hasFile && props.fileUrl} data-page={props.page}>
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
  viewport(1440);
  entries = [path];
  localStorage.clear();
  collections.data = [];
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
  await waitFor(() => expect(entries.at(-1)).toBe("/c/Mis%20documentos"));
  expect(useIngest).toHaveBeenCalledWith(textos.workspace.coleccionInicial);
  expect(ingest).toHaveBeenCalledOnce();
});

test("la raíz abre la última colección si todavía existe", () => {
  collections.data = ["Otra", collection].map((name) => ({ name, docs: 1, chunks: 1 }));
  localStorage.setItem("docsense:ultima", collection);
  render(<Page />, { wrapper: Providers });
  expect(router.replace).toHaveBeenCalledWith(path);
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
  expect(entries.at(-1)).toBe(path + "?doc=" + doc.doc_id + "&page=2&cita=1");
  if (width === 390) expect(screen.getByRole("tab", { name: textos.workspace.fuente })).toHaveAttribute("aria-selected", "true");
  if (width === 1024) expect(screen.getByRole("dialog", { name: textos.visor.titulo })).toContainElement(close);
  close.focus();
  if (width === 390) act(() => router.back());
  else fireEvent.click(close);
  await waitFor(() => expect(screen.queryByRole("button", { name: textos.visor.cerrar })).toBeNull());
  expect(entries.at(-1)).toBe(path);
  await waitFor(() => expect(chip).toHaveFocus());
  if (width === 390) expect(screen.getByRole("tab", { name: textos.workspace.chat })).toHaveAttribute("aria-selected", "true");
});

test("un enlace usa la última cita coincidente y admite documentos sin conversación", async () => {
  entries = [path + "?doc=" + doc.doc_id + "&page=3&cita=1"];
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
