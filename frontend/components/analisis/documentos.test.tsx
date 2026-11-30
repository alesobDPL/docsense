import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AnalyticsDoc, AnalyticsSimilarity, AnalyticsTopic } from "@/lib/api/types";
import { textos } from "@/lib/textos";
import { pasoDeCalor, tintaSobreCalor } from "@/lib/graficos/colores";
import { DocTopicTable } from "./DocTopicTable";
import { SimilarityHeatmap, SimilarityHeatmapTabla } from "./SimilarityHeatmap";

const docs: AnalyticsDoc[] = [
  {
    doc_id: "a", doc_title: "Informe", pages: 12345, chunks: 23456, words: 24812,
    topic_mix: [{ topic: 0, share: 0.75 }, { topic: 1, share: 0.25 }],
  },
  { doc_id: "b", doc_title: "Política", pages: 1200, chunks: 24, words: 21564, topic_mix: [] },
  { doc_id: "c", doc_title: "Manual", pages: 14, chunks: 30, words: 30714, topic_mix: [] },
];
const similitud: AnalyticsSimilarity = {
  doc_ids: ["b", "a", "c"],
  matrix: [[1, 0.42, 0.6], [0.42, 1, 0.5], [0.6, 0.5, 1]],
};
const temas: AnalyticsTopic[] = [
  { id: 0, label: "Gestión", size: 17592, color_slot: 0, terms: [] },
  { id: 1, label: "Normativa", size: 5864, color_slot: null, terms: [] },
];
const topicProps = { docs, temas, activos: new Set([0]) };
const cellLabel = "Política ↔ Informe · similitud 0,42";

function setViewport(width: number) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("min-width") && width >= Number(query.match(/\d+/)?.[0]),
    media: query, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    addListener: vi.fn(), removeListener: vi.fn(),
  }));
}

beforeEach(() => setViewport(1440));
afterEach(() => vi.unstubAllGlobals());

it("muestra el valor localizado con su fondo y tinta", () => {
  render(<SimilarityHeatmap {...{ docs, similitud }} docResaltado={null} />);
  const cell = screen.getByRole("img", { name: cellLabel });
  const step = pasoDeCalor(0.42);
  expect(cell).toHaveTextContent("0,42");
  expect(cell.style.background).toBe(`var(--calor-${step})`);
  expect(cell.style.color).toBe(tintaSobreCalor(step));
  expect(cell.tabIndex).toBe(0);
});

it("muestra la diagonal con fondo lateral y sin foco", () => {
  render(<SimilarityHeatmap {...{ docs, similitud }} docResaltado={null} />);
  const cells = screen.getAllByText("—");
  expect(cells).toHaveLength(3);
  for (const cell of cells) {
    expect(cell.style.background).toBe("var(--side)");
    expect(cell).toHaveAttribute("aria-label", expect.stringMatching(/ consigo mismo$/));
    expect(cell).not.toHaveAttribute("tabindex");
  }
});

it("resalta solo los títulos y las celdas de la fila y columna elegidas", () => {
  const { container } = render(<SimilarityHeatmap {...{ docs, similitud }} docResaltado="a" />);
  const highlighted = Array.from(container.querySelectorAll('[data-resaltado="true"]'));
  expect(highlighted.map(element => element.getAttribute("aria-label") ?? element.getAttribute("title"))).toEqual([
    "Informe", cellLabel, "Informe", "Informe ↔ Política · similitud 0,42",
    "Informe consigo mismo", "Informe ↔ Manual · similitud 0,50", "Manual ↔ Informe · similitud 0,50",
  ]);
});

it("muestra los extremos y los trece colores de la escala debajo de la cuadrícula", () => {
  render(<SimilarityHeatmap {...{ docs, similitud }} docResaltado={null} />);
  const scale = screen.getByText("0,2").parentElement!;
  expect(within(scale).getByText("0,8")).toBeInTheDocument();
  expect(scale.previousElementSibling).toContainElement(screen.getByRole("img", { name: cellLabel }));
  expect(scale.querySelector<HTMLElement>("[style]")?.style.background).toBe(
    `linear-gradient(90deg, ${Array.from({ length: 13 }, (_, i) => `var(--calor-${i + 1})`).join(", ")})`,
  );
});

it("dimensiona los segmentos por proporción y atenúa los temas inactivos", () => {
  render(<DocTopicTable {...topicProps} />);
  const segments = screen.getAllByRole("img");
  expect(segments).toHaveLength(2);
  const [active, inactive] = segments;
  expect(active).toHaveAccessibleName(/^Gestión · 75\s% \(17592 fragmentos\)$/);
  expect(active.style.flexGrow).toBe("0.75");
  expect(active.style.background).toBe("var(--tema-1)");
  expect(active.style.opacity).toBe("");
  expect(inactive.style.flexGrow).toBe("0.25");
  expect(inactive.style.background).toBe("var(--otros-barra)");
  expect(inactive.style.opacity).toBe("0.25");
  expect(active.parentElement).toHaveClass("gap-0.5");
});

it("formatea las tres métricas en español", () => {
  render(<DocTopicTable {...topicProps} />);
  const row = screen.getByRole("row", { name: /^Informe/ });
  for (const value of ["12.345", "23.456", "24.812"]) {
    expect(within(row).getByRole("cell", { name: value })).toBeInTheDocument();
  }
  expect(screen.getByRole("cell", { name: "1200" })).toBeInTheDocument();
});

it("abre el tooltip al enfocar o pasar el cursor y lo cierra con Escape, al salir o perder el foco", () => {
  render(<SimilarityHeatmap {...{ docs, similitud }} docResaltado={null} />);
  const cell = screen.getByRole("img", { name: cellLabel });
  fireEvent.focus(cell);
  expect(screen.getByRole("tooltip")).toHaveTextContent(cellLabel);
  fireEvent.keyDown(cell, { key: "Escape" });
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  fireEvent.mouseEnter(cell);
  expect(screen.getByRole("tooltip")).toHaveTextContent(cellLabel);
  fireEvent.mouseLeave(cell);
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  fireEvent.focus(cell);
  expect(screen.getByRole("tooltip")).toHaveTextContent(cellLabel);
  fireEvent.blur(cell);
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
});

it("muestra tarjetas en móvil y contiene el desplazamiento horizontal del mapa", () => {
  setViewport(390);
  render(<DocTopicTable {...topicProps} />);
  render(<SimilarityHeatmap {...{ docs, similitud }} docResaltado={null} />);
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  const cards = within(screen.getByRole("list")).getAllByRole("listitem");
  expect(cards).toHaveLength(3);
  expect(cards[0]).toHaveTextContent("24.812");
  expect(screen.getByRole("group", { name: "Similitud entre documentos" }).parentElement).toHaveClass("overflow-x-auto");
});

it("presenta la matriz como tabla en el orden de doc_ids y usa el id si falta el título", () => {
  render(<SimilarityHeatmapTabla docs={docs.slice(0, 2)} similitud={similitud} docResaltado={null} />);
  const table = screen.getByRole("table", { name: "Similitud entre documentos" });
  expect(within(table).getAllByRole("columnheader").map(cell => cell.textContent)).toEqual([
    "Documento", "Política", "Informe", "c",
  ]);
  expect(within(table).getAllByRole("rowheader").map(cell => cell.textContent)).toEqual(["Política", "Informe", "c"]);
  expect(within(table).getAllByRole("cell", { name: "0,42" })).toHaveLength(2);
  expect(within(table).getAllByRole("cell", { name: "—" })).toHaveLength(3);
});

it("marca solo la fila y la cabecera de columna del documento resaltado en la tabla de similitud", () => {
  const { rerender } = render(<SimilarityHeatmapTabla {...{ docs, similitud }} docResaltado="a" />);
  const table = screen.getByRole("table", { name: textos.analisis.similitud });
  const column = within(table).getByRole("columnheader", { name: docs[0].doc_title });
  const row = within(table).getByRole("rowheader", { name: docs[0].doc_title }).closest("tr");
  expect(column).toHaveAttribute("scope", "col");
  for (const element of [row, column]) {
    expect(element).toHaveAttribute("data-resaltado", "true");
    expect(element).toHaveClass("bg-side");
  }
  expect(table.querySelectorAll("[data-resaltado]")).toHaveLength(2);

  rerender(<SimilarityHeatmapTabla {...{ docs, similitud }} docResaltado={null} />);
  expect(table.querySelector("[data-resaltado]")).toBeNull();
});
