import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import AnalysisPage from "@/app/c/[coleccion]/analisis/page";
import { Providers } from "@/app/providers";
import { ApiError } from "@/lib/api/errores";
import type { Analytics } from "@/lib/api/types";
import { textos } from "@/lib/textos";
import { AnalysisView } from "./AnalysisView";

const collection = "Guías y fichas";
const path = "/c/Gu%C3%ADas%20y%20fichas";
const labels = textos.analisis;
const date = "30 de noviembre de 2026";
const docs = ["Guía", "Ficha", "Acta"].map((doc_title, index) => ({
  doc_id: String(index), doc_title, pages: 10, chunks: 100, words: 4000,
  topic_mix: [{ topic: 1, share: 0.5 }, { topic: 2, share: 0.5 }],
}));
const data: Analytics = {
  status: "ok", reason: null, fingerprint: "fixture", computed_at: "2026-11-30T12:00:00Z",
  stats: { docs: 3, pages: 30, chunks: 300, words: 12000 },
  docs,
  topics: [
    { id: 1, label: "Normas", size: 150, color_slot: 0, terms: [{ term: "norma", weight: 1 }] },
    { id: 2, label: "Registros", size: 150, color_slot: 1, terms: [{ term: "registro", weight: 1 }] },
  ],
  points: [
    { chunk_id: "a", doc_id: "0", page: 1, topic: 1, x: 0, y: 0 },
    { chunk_id: "b", doc_id: "1", page: 2, topic: 2, x: 1, y: 1 },
  ],
  similarity: { doc_ids: ["0", "1", "2"], matrix: [[1, 0.5, 0.4], [0.5, 1, 0.3], [0.4, 0.3, 1]] },
};
const config = { data: { demo: false, max_files: 5 } };
let configAvailable = true;
const collections = { data: [{ name: collection, docs: 3, chunks: 312 }] };
const analytics = {
  data: data as Analytics | undefined, isPending: false, isFetching: false,
  error: null as Error | null, refetch: vi.fn(),
};
const recalculation = { isPending: false, isError: false, mutate: vi.fn() };
const useAnalytics = vi.fn<(name: string) => typeof analytics>(() => analytics);
vi.mock("@/lib/api/hooks", () => ({
  useConfig: () => configAvailable ? config : { data: undefined },
  useCollections: () => collections,
  useAnalytics: (name: string) => useAnalytics(name),
  useRecalcular: () => recalculation,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => path + "/analisis",
}));

function renderAnalysis() {
  return render(<AnalysisView coleccion={collection} />, { wrapper: Providers });
}

beforeEach(() => {
  vi.clearAllMocks();
  configAvailable = true;
  config.data.demo = false;
  Object.assign(analytics, { data, isPending: false, isFetching: false, error: null });
  Object.assign(recalculation, { isPending: false, isError: false });
  vi.stubGlobal("matchMedia", vi.fn((query: string) => ({
    matches: query.includes("min-width"), media: query,
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
    addListener: vi.fn(), removeListener: vi.fn(),
  })));
});
afterEach(() => vi.unstubAllGlobals());

test("la ruta decodifica la colección y marca Análisis como pestaña activa", async () => {
  render(await AnalysisPage({ params: Promise.resolve({ coleccion: encodeURIComponent(collection) }) }), {
    wrapper: Providers,
  });
  expect(useAnalytics).toHaveBeenCalledWith(collection);
  expect(screen.getByRole("link", { name: textos.header.analisis })).toHaveAttribute("aria-current", "page");
});

test.each([
  ["min_docs", labels.insuficiente.min_docs],
  ["min_chunks", labels.insuficiente.min_chunks(9)],
] as const)("P14 explica el motivo %s y enlaza al chat", (reason, message) => {
  analytics.data = { ...data, status: "insufficient", reason, stats: { ...data.stats, chunks: 9 } };
  renderAnalysis();
  expect(screen.getByText(message)).toBeVisible();
  expect(screen.getByRole("link", { name: labels.subirMas })).toHaveAttribute("href", path);
  expect(screen.queryByRole("button", { name: labels.recalcular })).not.toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: labels.mapaDeTemas })).not.toBeInTheDocument();
});

test("P15 muestra esqueletos y la cantidad de fragmentos de la colección", () => {
  Object.assign(analytics, { data: undefined, isPending: true });
  renderAnalysis();
  expect(screen.getAllByTestId("esqueleto-cifra")).toHaveLength(4);
  expect(screen.getByText(labels.agrupando(312))).toBeVisible();
});

test.each([false, true, undefined])("P15 muestra Recalcular deshabilitado solo fuera de demo (%s)", demo => {
  Object.assign(analytics, { data: undefined, isPending: true });
  configAvailable = demo !== undefined;
  config.data.demo = demo ?? false;
  renderAnalysis();
  const button = screen.queryByRole("button", { name: labels.recalcular });
  if (demo === false) {
    expect(button).toBeDisabled();
  } else {
    expect(button).not.toBeInTheDocument();
  }
});

test("P16 muestra solo el número de documentos aunque supere el límite de subida", () => {
  analytics.data = { ...data, stats: { ...data.stats, docs: 8 } };
  render(<AnalysisView coleccion={collection} />);
  expect(screen.getByText(textos.analisis.documentos).parentElement).toHaveTextContent(/^Documentos8$/);
  expect(screen.queryByText("8 de 5")).not.toBeInTheDocument();
});

test("P16 muestra la fecha, las cifras y las cuatro vistas", () => {
  renderAnalysis();
  expect(screen.getByRole("heading", { name: labels.titulo, level: 1 })).toBeVisible();
  expect(screen.getByText(labels.subtitulo(300, date))).toBeVisible();
  for (const value of ["3", "30", "300", "12.000"]) expect(screen.getByText(value)).toBeVisible();
  for (const name of [labels.mapaDeTemas, labels.similitud, labels.terminosClave]) {
    expect(screen.getByRole("heading", { name })).toBeVisible();
  }
  expect(screen.getByRole("table", { name: labels.mezcla })).toBeVisible();
  expect(screen.getAllByRole("button", { name: labels.verTabla })).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: labels.recalcular }));
  expect(recalculation.mutate).toHaveBeenCalledOnce();
});

test("P17a muestra el mensaje del código y vuelve a pedir los datos", () => {
  Object.assign(analytics, { data: undefined, error: new ApiError(503, "missing_api_key", "") });
  renderAnalysis();
  const error = screen.getByRole("alert");
  expect(screen.getByRole("heading", { name: labels.titulo, level: 1 })).toBeVisible();
  expect(error).toHaveTextContent(textos.errores.missing_api_key);
  fireEvent.click(within(error).getByRole("button", { name: textos.app.reintentar }));
  expect(analytics.refetch).toHaveBeenCalledOnce();
});

test("P17b conserva el análisis anterior y permite reintentar el recálculo", () => {
  recalculation.isError = true;
  renderAnalysis();
  const error = screen.getByRole("alert");
  expect(error).toHaveTextContent(labels.errorRecalcular(date));
  expect(screen.getByText("3", { exact: true })).toBeVisible();
  fireEvent.click(within(error).getByRole("button", { name: textos.app.reintentar }));
  expect(recalculation.mutate).toHaveBeenCalledOnce();
});

test("P18 muestra el subtítulo precalculado y oculta Recalcular", () => {
  config.data.demo = true;
  renderAnalysis();
  expect(screen.getByText(labels.subtituloDemo(300))).toBeVisible();
  expect(screen.queryByRole("button", { name: labels.recalcular })).not.toBeInTheDocument();
});

test("el recálculo conserva las vistas, marca la región ocupada y deshabilita Recalcular", () => {
  recalculation.isPending = true;
  renderAnalysis();
  expect(screen.getByRole("progressbar", { name: labels.agrupando(312) })).toBeVisible();
  const map = screen.getByRole("group", { name: labels.mapaDeTemas });
  expect(map).toBeVisible();
  expect(map.closest('[aria-busy="true"]')).toBeInTheDocument();
  expect(screen.getByRole("button", { name: labels.recalcular })).toBeDisabled();
});

test("Resaltar marca la fila y la columna, y atenúa los puntos de otros documentos", () => {
  renderAnalysis();
  const select = screen.getByLabelText(labels.resaltar);
  const heatmap = screen.getByRole("group", { name: labels.similitud });
  const point = screen.getByRole("button", { name: labels.punto("Ficha", 2, "Registros") });
  fireEvent.change(select, { target: { value: "0" } });
  const headers = within(heatmap).getAllByTitle("Guía");
  expect(headers).toHaveLength(2);
  for (const header of headers) expect(header).toHaveAttribute("data-resaltado", "true");
  expect(heatmap.querySelectorAll('[role="img"][data-resaltado="true"]')).toHaveLength(5);
  expect(point.parentElement).toHaveAttribute("opacity", "0.25");
  fireEvent.change(select, { target: { value: "" } });
  expect(heatmap.querySelector("[data-resaltado]")).toBeNull();
  expect(point.parentElement).toHaveAttribute("opacity", "1");
});

test("la leyenda filtra el mapa y atenúa la mezcla por documento", () => {
  renderAnalysis();
  const point = screen.getByRole("button", { name: labels.punto("Guía", 1, "Normas") });
  const mix = within(screen.getByRole("table", { name: labels.mezcla }));
  const segments = mix.getAllByRole("img", { name: /^Normas/ });
  fireEvent.click(screen.getAllByRole("button", { name: "Normas" })[0]);
  expect(point).not.toBeInTheDocument();
  for (const segment of segments) expect(segment).toHaveStyle({ opacity: "0.25" });
});

test("Resaltar marca la fila del documento seleccionado en la vista de tabla", () => {
  renderAnalysis();
  const map = screen.getByRole("heading", { name: labels.mapaDeTemas }).closest("section")!;
  fireEvent.click(within(map).getByRole("button", { name: labels.verTabla }));
  fireEvent.change(screen.getByLabelText(labels.resaltar), { target: { value: docs[0].doc_id } });
  const table = within(map).getByRole("table", { name: labels.mapaDeTemas });
  const row = within(table).getByRole("cell", { name: docs[0].doc_title }).closest("tr");
  expect(row).toHaveAttribute("data-resaltado", "true");
});
