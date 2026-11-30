import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { textos } from "@/lib/textos";
import { TopicMap, TopicMapTabla } from "./TopicMap";
import type { ComponentProps } from "react";

function setViewport(width: number) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("min-width") && width >= Number(query.match(/\d+/)?.[0]),
    media: query, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    addListener: vi.fn(), removeListener: vi.fn(),
  }));
}

function props(count = 2): ComponentProps<typeof TopicMap> {
  return {
    coleccion: "Guías",
    puntos: Array.from({ length: count }, (_, index) => ({
      chunk_id: String(index), doc_id: index === 0 ? "d1" : "d2",
      page: 4, topic: index % 2, x: index, y: index,
    })),
    temas: [
      { id: 0, label: "Bosques", color_slot: 0, size: 1, terms: [] },
      { id: 1, label: "Ríos", color_slot: null, size: 1, terms: [] },
    ],
    docs: ["d1", "d2"].map(doc_id => ({
      doc_id, doc_title: doc_id.toUpperCase(), pages: 4, chunks: 1, words: 10, topic_mix: [],
    })),
    activos: new Set([0, 1]),
    docResaltado: null,
  };
}

const { analisis } = textos;
const firstLabel = analisis.punto("D1", 4, "Bosques");

describe("Mapa de temas", () => {
  beforeEach(() => setViewport(1440));
  afterEach(() => vi.unstubAllGlobals());

  it("oculta los puntos de temas inactivos", () => {
    render(<TopicMap {...props()} activos={new Set([0])} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: firstLabel })).toBeInTheDocument();
  });

  it("atenúa los puntos de otros documentos", () => {
    render(<TopicMap {...props()} docResaltado="d1" />);
    const [first, second] = screen.getAllByRole("button");
    expect(first.parentElement).toHaveAttribute("opacity", "1");
    expect(Number(second.parentElement?.getAttribute("opacity"))).toBeLessThan(1);
  });

  it("muestra documento, página y tema al enfocar un punto", () => {
    render(<TopicMap {...props()} />);
    fireEvent.focus(screen.getByRole("button", { name: firstLabel }));
    expect(screen.getByRole("tooltip")).toHaveTextContent(firstLabel);
  });

  it("fija con Enter y suelta con Escape", () => {
    render(<TopicMap {...props()} />);
    const point = screen.getByRole("button", { name: firstLabel });
    fireEvent.keyDown(point, { key: "Enter" });
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("link", { name: analisis.abrirEnChat }))
      .toHaveAttribute("href", "/c/Gu%C3%ADas?doc=d1&page=4");
    fireEvent.keyDown(point, { key: "Escape" });
    expect(screen.queryByRole("link", { name: analisis.abrirEnChat })).toBeNull();
  });

  it("libera el punto fijado cuando se oculta su tema", () => {
    const data = props();
    const secondLabel = analisis.punto("D2", 4, "Ríos");
    const { rerender } = render(<TopicMap {...data} />);
    fireEvent.click(screen.getByRole("button", { name: firstLabel }));
    expect(screen.getByRole("dialog")).toHaveTextContent(firstLabel);

    rerender(<TopicMap {...data} activos={new Set([1])} />);
    fireEvent.mouseEnter(screen.getByRole("button", { name: secondLabel }));
    expect(screen.getByRole("tooltip")).toHaveTextContent(secondLabel);

    rerender(<TopicMap {...data} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("tabula cinco puntos y recorre 301 puntos con flechas", () => {
    const { rerender } = render(<TopicMap {...props(5)} />);
    expect(screen.getAllByRole("button")).toHaveLength(5);
    screen.getAllByRole("button").forEach(point => expect(point).toHaveAttribute("tabindex", "0"));

    rerender(<TopicMap {...props(301)} />);
    const group = screen.getByRole("group", { name: analisis.mapaDeTemas });
    const points = within(group).getAllByRole("button");
    expect(points).toHaveLength(301);
    expect(group).toHaveAttribute("tabindex", "0");
    points.forEach(point => expect(point).toHaveAttribute("tabindex", "-1"));
    expect(group).toHaveAttribute("aria-activedescendant", points[0].id);
    fireEvent.keyDown(group, { key: "ArrowRight" });
    expect(group).toHaveAttribute("aria-activedescendant", points[1].id);
  });

  it("usa los tokens de color y los tamaños de punto y zona de clic", () => {
    render(<TopicMap {...props()} />);
    const [first, second] = screen.getAllByRole("button");
    expect(first).toHaveAttribute("r", "12");
    expect(first.previousElementSibling).toHaveAttribute("r", "4");
    expect(first.previousElementSibling).toHaveAttribute("fill", "var(--tema-1)");
    expect(first.previousElementSibling).toHaveAttribute("stroke", "var(--chart-surface)");
    expect(second.previousElementSibling).toHaveAttribute("fill", "var(--chart-surface)");
    expect(second.previousElementSibling).toHaveAttribute("stroke", "var(--otros-anillo)");
    expect(second.previousElementSibling).toHaveAttribute("stroke-width", "2");
    expect(screen.getByRole("group").querySelector('path[stroke="var(--grid)"]')).toBeInTheDocument();
  });

  it("abre una hoja inferior con un enlace táctil en móvil", () => {
    setViewport(390);
    render(<TopicMap {...props()} />);
    fireEvent.click(screen.getByRole("button", { name: firstLabel }));
    const sheet = screen.getByRole("dialog");
    expect(sheet).toHaveClass("bottom-0");
    expect(within(sheet).getByRole("link", { name: analisis.abrirEnChat })).toHaveClass("min-h-11");
    fireEvent.keyDown(sheet, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("muestra los encabezados y las filas visibles en orden", () => {
    const data = props(3);
    data.puntos[2].page = 12345;
    render(<TopicMapTabla {...data} activos={new Set([0])} />);
    const table = within(screen.getByRole("table", { name: analisis.mapaDeTemas }));
    expect(table.getAllByRole("columnheader").map(header => header.textContent)).toEqual([
      analisis.columnaDocumento, analisis.columnaPagina, analisis.columnaTema,
    ]);
    expect(table.getAllByRole("row").slice(1).map(row =>
      within(row).getAllByRole("cell").map(cell => cell.textContent),
    )).toEqual([["D1", "4", "Bosques"], ["D2", "12.345", "Bosques"]]);
  });
});

it("marca solo las filas del documento resaltado en la tabla del mapa", () => {
  const data = props(3);
  const { rerender } = render(<TopicMapTabla {...data} docResaltado="d2" />);
  const table = screen.getByRole("table", { name: analisis.mapaDeTemas });
  const [header, first, ...highlighted] = within(table).getAllByRole("row");
  for (const row of highlighted) {
    expect(row).toHaveAttribute("data-resaltado", "true");
    expect(row).toHaveClass("bg-side");
  }
  expect(first).not.toHaveAttribute("data-resaltado");
  expect(header).not.toHaveAttribute("data-resaltado");

  rerender(<TopicMapTabla {...data} />);
  expect(table.querySelector("[data-resaltado]")).toBeNull();
});
