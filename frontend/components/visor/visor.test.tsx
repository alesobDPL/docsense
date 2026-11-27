import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect, type ComponentProps, type ReactNode, type Ref } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Citation, Highlight } from "@/lib/api/types";
import { textos } from "@/lib/textos";
import { CitedNote } from "./CitedNote";
import { HighlightLayer } from "./HighlightLayer";
import { PdfViewer } from "./PdfViewer";

let finishRender: () => void;

vi.mock("react-pdf", () => ({
  pdfjs: { GlobalWorkerOptions: {} },
  Document({ children, onLoadSuccess }: {
    children: ReactNode;
    onLoadSuccess: (document: { numPages: number }) => void;
  }) {
    useEffect(() => onLoadSuccess({ numPages: 5 }), [onLoadSuccess]);
    return <div data-testid="document">{children}</div>;
  },
  Page({ canvasRef, width, onRenderSuccess }: {
    canvasRef: Ref<HTMLCanvasElement>;
    width: number;
    onRenderSuccess: () => void;
  }) {
    useEffect(() => { finishRender = onRenderSuccess; }, [onRenderSuccess]);
    return <canvas data-testid="page" ref={canvasRef} style={{ width }} />;
  },
}));

const measurements = new Map<Element, (width: number) => void>();

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class {
    constructor(private callback: (entries: { target: Element; contentRect: { width: number } }[]) => void) {}
    private targets = new Set<Element>();

    observe(target: HTMLElement) {
      const measure = (width: number) => this.callback([{ target, contentRect: { width } }]);
      this.targets.add(target);
      measurements.set(target, measure);
      measure(target instanceof HTMLCanvasElement ? parseFloat(target.style.width) : 600);
    }

    disconnect() {
      this.targets.forEach((target) => measurements.delete(target));
    }
  });
});

afterEach(() => {
  measurements.clear();
  vi.unstubAllGlobals();
});

const highlight: Highlight = {
  page_width: 600, page_height: 800,
  rects: [
    { x0: 60, top: 80, x1: 300, bottom: 100 },
    { x0: 60, top: 100, x1: 180, bottom: 120 },
  ],
};
const citation: Citation = {
  n: 2, doc_id: "abc", doc_title: "Manual.pdf", page: 3,
  chunk_id: "c1", score: 1, quote: "Primer pasaje.", highlight,
};
const labels = textos.visor;

function openViewer(overrides: Partial<ComponentProps<typeof PdfViewer>> = {}) {
  const props = {
    fileUrl: "/manual.pdf", hasFile: true, page: 3, citation,
    onPageChange: vi.fn(), onClose: vi.fn(), onReupload: vi.fn(), ...overrides,
  };
  return { ...render(<PdfViewer {...props} />), props };
}

test("la capa escala cada línea y la excluye del árbol accesible", () => {
  const { container, rerender } = render(<HighlightLayer highlight={highlight} renderedWidth={600} />);
  const layer = container.firstElementChild!;
  expect(layer).toHaveAttribute("aria-hidden", "true");
  expect(layer).toHaveClass("absolute", "inset-0", "pointer-events-none");
  expect(layer.children).toHaveLength(2);
  for (const mark of layer.children) expect(mark).toHaveClass("absolute", "bg-hl", "mix-blend-multiply");
  expect(layer.children[0]).toHaveStyle({ left: "60px", top: "80px", width: "240px", height: "20px" });
  rerender(<HighlightLayer highlight={highlight} renderedWidth={300} />);
  expect(layer.children[1]).toHaveStyle({ left: "30px", top: "50px", width: "60px", height: "10px" });
});

test("la nota identifica la cita y presenta el extracto como texto", () => {
  render(<CitedNote n={2} quote="<b>Pasaje citado</b>" />);
  expect(screen.getByText("Citado en la respuesta [2]")).toBeVisible();
  expect(screen.getByText("<b>Pasaje citado</b>")).toBeVisible();
});

test.each([
  [citation, "600 / 800"], [undefined, "595 / 842"],
] as const)("P10 reserva la proporción de la página hasta terminar el dibujo (%s)", (source, ratio) => {
  openViewer({ citation: source });
  const loading = screen.getByRole("status", { name: labels.cargando });
  expect(loading).toHaveStyle({ aspectRatio: ratio });
  expect(loading.querySelector(".bg-line")).toBeInTheDocument();
  act(() => finishRender());
  expect(loading).not.toBeInTheDocument();
});

test("P11 muestra el extracto y las marcas solo en su página", () => {
  const { container, props, rerender } = openViewer();
  act(() => finishRender());
  expect(screen.getByText(citation.quote)).toBeVisible();
  const note = screen.getByRole("complementary");
  expect(note).toHaveTextContent(labels.citadoEn(citation.n));
  const paper = screen.getByTestId("page").closest(".bg-paper");
  expect(paper).toBeInTheDocument();
  expect(paper).not.toContainElement(note);
  expect(note.nextElementSibling).toBe(paper);
  expect(container.querySelectorAll(".bg-hl")).toHaveLength(2);
  rerender(<PdfViewer {...props} page={4} />);
  expect(screen.getByRole("status", { name: labels.cargando })).toBeVisible();
  act(() => finishRender());
  expect(screen.queryByText(citation.quote)).toBeNull();
  expect(container.querySelector(".bg-hl")).toBeNull();
});

test("P12 avisa del pasaje sin marcar solo en su página", () => {
  const { container, rerender, props } = openViewer({ citation: { ...citation, highlight: null } });
  act(() => finishRender());
  const notice = "No pude marcar el pasaje exacto; está en esta página.";
  expect(screen.getByText(notice)).toBeVisible();
  expect(container.querySelector(".bg-hl")).toBeNull();
  rerender(<PdfViewer {...props} page={2} />);
  act(() => finishRender());
  expect(screen.queryByText(notice)).toBeNull();
});

test.each([{ hasFile: false }, { fileUrl: null }])("P13 permite volver a subir el PDF (%o)", async (overrides) => {
  const user = userEvent.setup();
  const { props } = openViewer(overrides);
  expect(screen.queryByTestId("document")).toBeNull();
  expect(screen.getByText(labels.archivoNoGuardado)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Volver a subir" }));
  expect(props.onReupload).toHaveBeenCalledTimes(1);
});

test("la barra identifica el documento, navega y respeta los extremos", async () => {
  const user = userEvent.setup();
  const { props, rerender } = openViewer();
  expect(screen.getByText(citation.doc_title)).toBeVisible();
  expect(screen.getByText("Página 3/5")).toBeVisible();
  for (const button of screen.getAllByRole("button")) expect(button).toHaveAttribute("aria-label");
  const previous = screen.getByRole("button", { name: labels.anterior });
  const next = screen.getByRole("button", { name: labels.siguiente });
  await user.click(previous);
  await user.click(next);
  expect(props.onPageChange).toHaveBeenCalledTimes(2);
  expect(props.onPageChange).toHaveBeenNthCalledWith(1, 2);
  expect(props.onPageChange).toHaveBeenNthCalledWith(2, 4);
  rerender(<PdfViewer {...props} page={1} />);
  expect(previous).toBeDisabled();
  rerender(<PdfViewer {...props} page={5} citation={undefined} />);
  expect(next).toBeDisabled();
  expect(screen.getByText(labels.titulo)).toBeVisible();
});

test("el zoom usa pasos de 25 %, respeta los límites y mide el ancho dibujado", async () => {
  const user = userEvent.setup();
  const { container } = openViewer();
  const zoomIn = screen.getByRole("button", { name: labels.aumentarZoom });
  const zoomOut = screen.getByRole("button", { name: labels.reducirZoom });
  const page = () => screen.getByTestId("page");
  expect(page()).toHaveStyle({ width: "600px" });
  await user.click(zoomIn);
  expect(page()).toHaveStyle({ width: "750px" });
  act(() => finishRender());
  expect(container.querySelector(".bg-hl")).toHaveStyle({ left: "75px" });
  act(() => measurements.get(page())!(740));
  expect(container.querySelector(".bg-hl")).toHaveStyle({ left: "74px" });
  for (let i = 0; i < 3; i++) await user.click(zoomIn);
  expect(zoomIn).toBeDisabled();
  expect(page()).toHaveStyle({ width: "1200px" });
  for (let i = 0; i < 6; i++) await user.click(zoomOut);
  expect(zoomOut).toBeDisabled();
  expect(page()).toHaveStyle({ width: "300px" });
  const viewport = [...measurements.keys()].find((target) => !(target instanceof HTMLCanvasElement))!;
  act(() => measurements.get(viewport)!(400));
  expect(page()).toHaveStyle({ width: "200px" });
});

test("el foco empieza en la página y se puede cerrar con Escape o con el botón", async () => {
  const user = userEvent.setup();
  const { props } = openViewer();
  expect(document.activeElement).toHaveAttribute("tabindex", "-1");
  expect(document.activeElement).toContainElement(screen.getByTestId("page"));
  await user.keyboard("{Escape}");
  expect(props.onClose).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole("button", { name: labels.cerrar }));
  expect(props.onClose).toHaveBeenCalledTimes(2);
});
