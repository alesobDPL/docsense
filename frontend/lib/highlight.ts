import type { Highlight } from "./api/types";

export function scaleRects(h: Highlight, renderedWidth: number) {
  if (h.page_width <= 0 || renderedWidth <= 0) return [];

  const scale = renderedWidth / h.page_width;
  const pixels = (points: number) => Number((points * scale).toFixed(4));
  return h.rects.map(({ x0, top, x1, bottom }) => ({
    left: pixels(x0),
    top: pixels(top),
    width: pixels(x1 - x0),
    height: pixels(bottom - top),
  }));
}
