import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, onTestFinished, test, vi } from "vitest";
import * as api from "@/lib/api/client";
import { textos } from "@/lib/textos";
import { SourcesSidebar } from "./SourcesSidebar";
import { UploadDropzone } from "./UploadDropzone";

const sidebarProps = { docs: [], uploads: [], demo: false, onUpload: vi.fn(), onOpenDoc: vi.fn() };
const notPdf = new File(["texto"], "notas.txt", { type: "text/plain" });
const pdfs = Array.from(
  { length: 6 },
  (_, index) => new File(["pdf"], `informe-${index}.pdf`, { type: "application/pdf" }),
);

test("la zona de subida rechaza la selección entera si contiene un no PDF o supera el límite", async () => {
  const user = userEvent.setup({ applyAccept: false });
  const onFiles = vi.fn();
  const onReject = vi.fn();
  render(<UploadDropzone disabled={false} maxFiles={5} onFiles={onFiles} onReject={onReject} />);
  const input = screen.getByLabelText(textos.subida.elegir);
  expect(input).toHaveAttribute("accept", "application/pdf,.pdf");
  expect(input).toHaveAttribute("multiple");

  await user.upload(input, [pdfs[0], notPdf]);
  await user.upload(input, pdfs);
  expect(onReject.mock.calls).toEqual([["not_pdf"], ["too_many_files"]]);
  expect(onFiles).not.toHaveBeenCalled();
});

test("la zona de subida acepta de uno a cinco PDFs por tipo o extensión", async () => {
  const user = userEvent.setup({ applyAccept: false });
  const onFiles = vi.fn();
  const onReject = vi.fn();
  const files = [
    new File(["pdf"], "informe.PDF"),
    new File(["pdf"], "informe", { type: "application/pdf" }),
    ...pdfs.slice(2, 5),
  ];
  render(<UploadDropzone disabled={false} maxFiles={5} onFiles={onFiles} onReject={onReject} />);

  const input = screen.getByLabelText(textos.subida.elegir);
  for (let count = 1; count <= 5; count++) {
    await user.upload(input, files.slice(0, count));
    expect(onFiles).toHaveBeenLastCalledWith(files.slice(0, count));
  }
  await user.upload(input, files);
  expect(onFiles).toHaveBeenCalledTimes(6);
  expect(onReject).not.toHaveBeenCalled();
});

test("arrastrar aplica las mismas validaciones y deshabilitar bloquea tanto el input como soltar", () => {
  const onFiles = vi.fn();
  const onReject = vi.fn();
  const props = { maxFiles: 5, onFiles, onReject };
  const { rerender } = render(<UploadDropzone {...props} disabled={false} />);

  const target = screen.getByText(textos.subida.arrastrar);
  fireEvent.drop(target, { dataTransfer: { files: [notPdf] } });
  fireEvent.drop(target, { dataTransfer: { files: pdfs } });
  fireEvent.drop(target, { dataTransfer: { files: [pdfs[0]] } });
  expect(onReject.mock.calls).toEqual([["not_pdf"], ["too_many_files"]]);
  expect(onFiles).toHaveBeenCalledExactlyOnceWith([pdfs[0]]);

  rerender(<UploadDropzone {...props} disabled />);
  fireEvent.drop(target, { dataTransfer: { files: [pdfs[0]] } });
  fireEvent.drop(target, { dataTransfer: { files: [notPdf] } });
  expect(onFiles).toHaveBeenCalledOnce();
  expect(onReject).toHaveBeenCalledTimes(2);
  expect(screen.getByLabelText(textos.subida.elegir)).toBeDisabled();
});

test("P1 muestra el estado vacío con la subida disponible", () => {
  render(<SourcesSidebar {...sidebarProps} />);
  expect(screen.getByRole("heading", { name: textos.fuentes.sinDocumentos })).toBeInTheDocument();
  expect(screen.getByText(textos.fuentes.subirParaEmpezar)).toBeInTheDocument();
  expect(screen.getByLabelText(textos.subida.elegir)).toBeEnabled();
});

test.each([{ maxFiles: undefined, limit: 5 }, { maxFiles: 2, limit: 2 }])(
  "las fuentes aceptan hasta $limit PDFs y rechazan el siguiente", async ({ maxFiles, limit }) => {
    const user = userEvent.setup();
    const onUpload = vi.fn();
    render(<SourcesSidebar {...sidebarProps} maxFiles={maxFiles} onUpload={onUpload} />);
    const input = screen.getByLabelText(textos.subida.elegir);
    await user.upload(input, pdfs.slice(0, limit));
    await user.upload(input, pdfs.slice(0, limit + 1));
    expect(onUpload).toHaveBeenCalledExactlyOnceWith(pdfs.slice(0, limit));
    expect(screen.getByRole("alert")).toHaveTextContent(
      maxFiles === undefined ? textos.errores.too_many_files : textos.subida.limite(limit),
    );
  },
);

test("P2 muestra el progreso y los estados de cada archivo", () => {
  render(<SourcesSidebar {...sidebarProps} uploads={[
    { name: "en-subida.pdf", status: "subiendo", pct: 40 },
    { name: "en-indice.pdf", status: "indexando", pct: 100 },
    { name: "listo.pdf", status: "listo", pct: 100 },
  ]} />);
  const [uploading, indexing, ready] = screen.getAllByRole("listitem").map((item) => within(item));
  expect(uploading.getByRole("progressbar", { name: "en-subida.pdf" })).toHaveValue(40);
  expect(uploading.getByText(textos.subida.subiendo(40))).toBeInTheDocument();
  expect(indexing.getByText("en-indice.pdf")).toBeInTheDocument();
  expect(indexing.getByText(textos.subida.archivoIndexando)).toBeInTheDocument();
  expect(ready.getByText("listo.pdf")).toBeInTheDocument();
  expect(ready.getByText(textos.subida.archivoListo)).toBeInTheDocument();
  expect(screen.getAllByRole("progressbar")).toHaveLength(1);
  expect(screen.queryByText(textos.fuentes.sinDocumentos)).not.toBeInTheDocument();
});

test.each([
  ["no_text", textos.errores.no_text],
  ["indexing_failed", textos.errores.imprevisto],
  ["constructor", textos.errores.imprevisto],
  [undefined, textos.errores.imprevisto],
])("P3 muestra junto al archivo el mensaje de error para %s", (errorCode, message) => {
  render(<SourcesSidebar {...sidebarProps} uploads={[
    { name: "informe.pdf", status: "error", pct: 0, errorCode },
  ]} />);
  const item = within(screen.getByRole("listitem"));
  expect(item.getByText("informe.pdf")).toBeInTheDocument();
  expect(item.getByRole("alert")).toHaveTextContent(message);
});

test.each([
  ["codigo_que_no_existe", textos.errores.imprevisto],
  ["toString", textos.errores.imprevisto],
  ["no_text", textos.errores.no_text],
])("el archivo muestra el texto del cliente para %s", (errorCode, message) => {
  const lookup = vi.spyOn(api, "mensajeDeError");
  onTestFinished(() => lookup.mockRestore());
  render(<SourcesSidebar {...sidebarProps} uploads={[
    { name: "informe.pdf", status: "error", pct: 0, errorCode },
  ]} />);

  expect(screen.getByRole("alert").textContent).toBe(message);
  expect(lookup).toHaveBeenCalledWith(errorCode);
});

test("P3 muestra el rechazo de la zona de subida hasta que se elige un PDF válido", async () => {
  const user = userEvent.setup({ applyAccept: false });
  const onUpload = vi.fn();
  render(<SourcesSidebar {...sidebarProps} onUpload={onUpload} />);
  const input = screen.getByLabelText(textos.subida.elegir);

  await user.upload(input, [notPdf]);
  expect(screen.getByRole("alert")).toHaveTextContent(textos.errores.not_pdf);
  await user.upload(input, pdfs);
  expect(screen.getByRole("alert")).toHaveTextContent(textos.errores.too_many_files);
  expect(onUpload).not.toHaveBeenCalled();
  await user.upload(input, [pdfs[0]]);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(onUpload).toHaveBeenCalledExactlyOnceWith([pdfs[0]]);
});

test("P18 deshabilita la subida y muestra la nota de demo", () => {
  render(<SourcesSidebar {...sidebarProps} demo />);
  expect(screen.getByLabelText(textos.subida.elegir)).toBeDisabled();
  expect(screen.getByText(textos.demo.subidaDeshabilitada)).toBeInTheDocument();
});

test("el documento abierto se marca y cada documento se abre por su id", async () => {
  const onOpenDoc = vi.fn();
  render(<SourcesSidebar {...sidebarProps} onOpenDoc={onOpenDoc} openDocId="a" docs={[
    { doc_id: "a", doc_title: "Informe anual", pages: 42, chunks: 118, has_file: true },
    { doc_id: "b", doc_title: "Política de datos", pages: 1, chunks: 5, has_file: false },
  ]} />);
  const current = screen.getByRole("button", { name: /Informe anual/ });
  const other = screen.getByRole("button", { name: /Política de datos/ });
  expect(current).toHaveAttribute("aria-current", "true");
  expect(current).toHaveTextContent(textos.fuentes.paginas(42));
  expect(other).not.toHaveAttribute("aria-current");
  expect(other).toHaveTextContent(textos.fuentes.paginas(1));
  await userEvent.click(other);
  expect(onOpenDoc).toHaveBeenCalledExactlyOnceWith("b");
});

test("los textos nuevos y la instrucción para configurar la clave están disponibles", () => {
  for (const value of [
    textos.demo.subidaDeshabilitada,
    textos.subida.archivoIndexando,
    textos.subida.archivoListo,
  ]) {
    expect(typeof value).toBe("string");
    expect(value.trim()).not.toBe("");
  }
  expect(textos.errores.missing_api_key).toContain(".env");
  expect(textos.errores.missing_api_key).toContain("OPENAI_API_KEY");
});
