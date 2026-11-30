import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import type { AnalyticsTopic } from "@/lib/api/types";
import { colorDeTema } from "@/lib/graficos/colores";
import { textos } from "@/lib/textos";
import { DataTableToggle } from "./DataTableToggle";
import { KeyTerms } from "./KeyTerms";
import { Legend } from "./Legend";
import { StatTile } from "./StatTile";

const topics: AnalyticsTopic[] = Array.from({ length: 5 }, (_, id) => ({
  id,
  label: `Tema ${id}`,
  size: 10,
  color_slot: id < 3 ? id : null,
  terms: Array.from({ length: 9 }, (_, index) => ({
    term: `Término ${id}.${index}`,
    weight: index === 0 ? 0.62 : 0.31,
  })),
}));

test("la leyenda cambia los temas activos sin desactivar el último", async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const active = new Set([0, 1]);
  const { rerender } = render(<Legend temas={topics} activos={active} onCambiar={onChange} />);
  const first = screen.getByRole("button", { name: topics[0].label, pressed: true });
  await user.click(first);
  expect(onChange).toHaveBeenCalledExactlyOnceWith(new Set([1]));
  expect(active).toEqual(new Set([0, 1]));

  onChange.mockClear();
  rerender(<Legend temas={topics} activos={new Set([1])} onCambiar={onChange} />);
  const last = screen.getByRole("button", { name: topics[1].label, pressed: true });
  expect(last).toHaveAttribute("aria-disabled", "true");
  expect(last).toBeEnabled();
  await user.click(last);
  expect(onChange).not.toHaveBeenCalled();

  rerender(<Legend temas={topics} activos={new Set([1, 3])} onCambiar={onChange} />);
  const others = screen.getByRole("button", { name: textos.analisis.otros, pressed: false });
  await user.click(others);
  expect(onChange).toHaveBeenLastCalledWith(new Set([1, 3, 4]));
  rerender(<Legend temas={topics} activos={new Set([1, 3, 4])} onCambiar={onChange} />);
  expect(others).toHaveAttribute("aria-pressed", "true");
  await user.click(others);
  expect(onChange).toHaveBeenLastCalledWith(new Set([1]));
  rerender(<Legend temas={topics} activos={new Set([3, 4])} onCambiar={onChange} />);
  expect(others).toHaveAttribute("aria-disabled", "true");
  onChange.mockClear();
  await user.click(others);
  expect(onChange).not.toHaveBeenCalled();
});

test("la leyenda aplica los colores de tema a las muestras y usa tinta en las etiquetas", () => {
  const { rerender } = render(<Legend temas={topics} activos={new Set([0])} onCambiar={vi.fn()} />);
  const labels = [...topics.slice(0, 3).map(({ label }) => label), textos.analisis.otros];
  expect(screen.getAllByRole("button")).toHaveLength(labels.length);
  labels.forEach((label, index) => {
    const button = screen.getByRole("button", { name: label, pressed: index === 0 });
    const swatch = button.querySelector<HTMLElement>('[aria-hidden="true"]');
    const slot = index < 3 ? index : null;
    expect(button).toHaveClass("text-ink", "min-h-11", "min-w-11", "focus-visible:ring-focus");
    expect(button.style.color).toBe("");
    expect(swatch?.style.backgroundColor).toBe(colorDeTema(slot, "relleno"));
    if (slot === null) expect(swatch?.style.borderColor).toBe(colorDeTema(null, "anillo"));
  });
  rerender(<Legend temas={topics.slice(0, 3)} activos={new Set([0])} onCambiar={vi.fn()} />);
  expect(screen.queryByRole("button", { name: textos.analisis.otros })).toBeNull();
});

test("los términos clave muestran ocho pesos y permiten elegir un tema de Otros", async () => {
  const user = userEvent.setup();
  const { rerender } = render(<KeyTerms temas={topics} />);
  expect(screen.getByRole("heading", { name: textos.analisis.terminosClave })).toBeVisible();
  expect(screen.getByRole("button", { name: topics[0].label, pressed: true })).toBeVisible();
  const firstBar = screen.getAllByRole("listitem")[0].querySelector<HTMLElement>('[aria-hidden="true"]');
  expect(firstBar?.style.backgroundColor).toBe(colorDeTema(0, "barra"));
  await user.click(screen.getByRole("button", { name: topics[1].label, pressed: false }));
  expect(screen.getByText(topics[1].terms[0].term)).toBeVisible();
  for (const topic of topics.slice(3)) {
    expect(screen.queryByRole("button", { name: topic.label })).toBeNull();
  }
  const trigger = screen.getByRole("button", { name: textos.analisis.otros });
  trigger.focus();
  await user.keyboard("{Enter}");
  const menu = screen.getByRole("menu");
  expect(within(menu).getByRole("menuitemradio", { name: topics[3].label })).toBeVisible();
  await user.click(within(menu).getByRole("menuitemradio", { name: topics[4].label }));
  const rows = screen.getAllByRole("listitem");
  expect(rows).toHaveLength(8);
  rows.forEach((row, index) => {
    expect(within(row).getByText(topics[4].terms[index].term)).toBeVisible();
    expect(within(row).getByText(index === 0 ? "0,62" : "0,31")).toHaveClass("text-ink-2");
    const bar = row.querySelector<HTMLElement>('[aria-hidden="true"]');
    expect(bar?.style.backgroundColor).toBe(colorDeTema(null, "barra"));
    expect(bar?.style.width).toBe(index === 0 ? "100%" : "50%");
  });
  rerender(<KeyTerms temas={topics.slice(0, 3)} />);
  expect(screen.queryByRole("button", { name: textos.analisis.otros })).toBeNull();
  expect(screen.getByText(topics[0].terms[0].term)).toBeVisible();
});

test("el selector alterna el gráfico y la tabla", async () => {
  const user = userEvent.setup();
  render(<DataTableToggle titulo="Similitud" grafico={<p>Gráfico</p>} tabla={<p>Tabla</p>} />);
  expect(screen.getByRole("heading", { name: "Similitud" })).toBeVisible();
  expect(screen.getByText("Gráfico")).toBeVisible();
  expect(screen.queryByText("Tabla")).toBeNull();
  await user.click(screen.getByRole("button", { name: textos.analisis.verTabla, pressed: false }));
  expect(screen.getByText("Tabla")).toBeVisible();
  expect(screen.queryByText("Gráfico")).toBeNull();
  await user.click(screen.getByRole("button", { name: textos.analisis.verGrafico, pressed: true }));
  expect(screen.getByText("Gráfico")).toBeVisible();
});

test("la cifra muestra el valor ya formateado en español y el detalle opcional", () => {
  const valor = new Intl.NumberFormat("es").format(52310);
  const { rerender } = render(<StatTile etiqueta="Palabras" valor={valor} detalle="Total" />);
  expect(screen.getByText("Palabras")).toHaveClass("text-ink-2");
  expect(screen.getByText("52.310")).toBeVisible();
  expect(screen.getByText("Total")).toHaveClass("text-muted");
  rerender(<StatTile etiqueta="Palabras" valor={valor} />);
  expect(screen.queryByText("Total")).toBeNull();
});
