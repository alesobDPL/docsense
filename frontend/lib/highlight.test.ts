import { expect, test } from "vitest";
import { scaleRects } from "./highlight";

const highlight = {
  page_width: 595,
  page_height: 842,
  rects: [{ x0: 59.5, top: 84.2, x1: 297.5, bottom: 168.4 }],
};

test("escala puntos PDF a píxeles del ancho dibujado", () => {
  expect(scaleRects(highlight, 1190)).toEqual([
    { left: 119, top: 168.4, width: 476, height: 168.4 },
  ]);
});

test("un pasaje sin rectángulos no produce marcas", () => {
  expect(scaleRects({ ...highlight, rects: [] }, 1190)).toEqual([]);
});

test.each([[0, 1190], [-1, 1190], [595, 0], [595, -1]])(
  "omite las marcas con ancho de página %i y ancho dibujado %i",
  (pageWidth, renderedWidth) => {
    expect(scaleRects({ ...highlight, page_width: pageWidth }, renderedWidth)).toEqual([]);
  },
);
