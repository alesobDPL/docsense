import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ChartTooltip } from "./ChartTooltip";

const dimensions = ["offsetWidth", "offsetHeight", "clientWidth"] as const;
const original = dimensions.map(name => Object.getOwnPropertyDescriptor(HTMLElement.prototype, name));

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  dimensions.forEach((name, index) => {
    const descriptor = original[index];
    if (descriptor) Object.defineProperty(HTMLElement.prototype, name, descriptor);
    else Reflect.deleteProperty(HTMLElement.prototype, name);
  });
});

test.each([
  { name: "borde izquierdo", x: 5, y: 65, width: 100, height: 40, parent: 300, left: 50, top: 65, translateY: "-100%" },
  { name: "borde derecho", x: 295, y: 65, width: 100, height: 40, parent: 300, left: 250, top: 65, translateY: "-100%" },
  { name: "borde superior", x: 90, y: 10, width: 100, height: 40, parent: 300, left: 90, top: 18, translateY: "0" },
  { name: "globo más ancho que su padre", x: 20, y: 65, width: 320, height: 40, parent: 300, left: 150, top: 65, translateY: "-100%" },
  { name: "sin medidas", x: 5, y: 10, width: 0, height: 0, parent: 0, left: 5, top: 10, translateY: "-100%" },
  { name: "sin altura medida", x: 5, y: 10, width: 100, height: 0, parent: 300, left: 5, top: 10, translateY: "-100%" },
])("posiciona el tooltip con $name", ({ x, y, width, height, parent, left, top, translateY }) => {
  const values = [width, height, parent];
  dimensions.forEach((name, index) => {
    Object.defineProperty(HTMLElement.prototype, name, { configurable: true, get: () => values[index] });
  });
  render(
    <div>
      <ChartTooltip abierto fijado={false} ancla={{ x, y }} onCerrar={vi.fn()}>
        Documento
      </ChartTooltip>
    </div>,
  );
  expect(screen.getByRole("tooltip")).toHaveStyle({
    left: `${left}px`, top: `${top}px`, transform: `translate(-50%, ${translateY})`,
  });
});
