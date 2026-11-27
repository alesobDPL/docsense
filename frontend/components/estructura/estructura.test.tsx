import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { textos } from "@/lib/textos";
import { AppHeader } from "./AppHeader";
import { CollectionSwitcher } from "./CollectionSwitcher";
import { DemoBadge } from "./DemoBadge";
import { ThemeToggle } from "./ThemeToggle";

const { setTheme } = vi.hoisted(() => ({ setTheme: vi.fn() }));
vi.mock("next-themes", () => ({ useTheme: () => ({ theme: "system", setTheme }) }));

const collections = [
  { name: "Contratos / políticas", docs: 1, chunks: 7 },
  { name: "Informes", docs: 3, chunks: 20 },
];

test("el distintivo muestra el texto del modo demo", () => {
  render(<DemoBadge />);
  expect(screen.getByText("Modo demo · sin costo")).toBeInTheDocument();
});

test("la barra muestra la demo, enlaza a la colección y marca la página activa", () => {
  const props = {
    collections,
    current: collections[0].name,
    onSelectCollection: vi.fn(),
    onNewCollection: vi.fn(),
  };
  const { rerender } = render(<AppHeader {...props} demo activeTab="chat" />);
  expect(screen.getByText(textos.app.nombre)).toBeInTheDocument();
  expect(screen.getByText(textos.demo.distintivo)).toBeInTheDocument();

  for (const control of [...screen.getAllByRole("button"), ...screen.getAllByRole("link")]) {
    expect(control).toHaveClass("min-h-11", "min-w-11");
  }
  const chat = screen.getByRole("link", { name: textos.header.chat });
  const analysis = screen.getByRole("link", { name: textos.header.analisis });
  expect(chat).toHaveAttribute("href", "/c/Contratos%20%2F%20pol%C3%ADticas");
  expect(chat).toHaveAttribute("aria-current", "page");
  expect(analysis).toHaveAttribute("href", "/c/Contratos%20%2F%20pol%C3%ADticas/analisis");
  expect(analysis).not.toHaveAttribute("aria-current");

  rerender(<AppHeader {...props} demo={false} activeTab="analisis" />);
  expect(screen.queryByText(textos.demo.distintivo)).not.toBeInTheDocument();
  expect(analysis).toHaveAttribute("aria-current", "page");
  expect(chat).not.toHaveAttribute("aria-current");

  rerender(<AppHeader {...props} current={null} demo={false} activeTab="chat" />);
  expect(screen.queryAllByRole("link")).toHaveLength(0);
  expect(screen.getByText(textos.header.chat)).toBeInTheDocument();
  expect(screen.getByText(textos.header.analisis)).toBeInTheDocument();
});

test("el menú lista las colecciones, marca la actual y comunica las selecciones", async () => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  const onNew = vi.fn();
  render(
    <TooltipProvider>
      <CollectionSwitcher
        collections={collections}
        current={collections[0].name}
        onSelect={onSelect}
        onNew={onNew}
      />
    </TooltipProvider>,
  );

  const trigger = screen.getByRole("button", { name: new RegExp(textos.header.coleccion) });
  await user.tab();
  expect(trigger).toHaveFocus();
  await user.keyboard("{Enter}");
  const current = screen.getByRole("menuitemradio", { name: /Contratos \/ políticas/ });
  const other = screen.getByRole("menuitemradio", { name: /Informes/ });
  expect(current).toHaveTextContent(textos.fuentes.documentos(1));
  expect(current).toHaveAttribute("aria-checked", "true");
  expect(other).toHaveTextContent(textos.fuentes.documentos(3));
  expect(other).toHaveAttribute("aria-checked", "false");

  await user.click(other);
  expect(onSelect).toHaveBeenCalledExactlyOnceWith(collections[1].name);
  await user.click(trigger);
  await user.click(screen.getByRole("menuitem", { name: textos.header.nuevaColeccion }));
  expect(onNew).toHaveBeenCalledOnce();
});

test("el tema ofrece las tres preferencias y comunica la elegida", async () => {
  const user = userEvent.setup();
  render(<TooltipProvider><ThemeToggle /></TooltipProvider>);
  const trigger = screen.getByRole("button", { name: textos.header.tema });

  for (const [theme, label] of [
    ["light", textos.header.temaClaro],
    ["dark", textos.header.temaOscuro],
    ["system", textos.header.temaSistema],
  ]) {
    await user.click(trigger);
    expect(screen.getByRole("menuitemradio", { name: textos.header.temaSistema })).toBeChecked();
    await user.click(screen.getByRole("menuitemradio", { name: label }));
  }
  expect(setTheme.mock.calls).toEqual([["light"], ["dark"], ["system"]]);
});
