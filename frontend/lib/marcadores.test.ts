import { expect, test } from "vitest";
import { splitMarkers } from "./marcadores";

test("splitMarkers separa texto y marcadores consecutivos en orden", () => {
  expect(splitMarkers("A [1] y B [2][3].")).toEqual([
    { type: "text", value: "A " },
    { type: "cite", n: 1 },
    { type: "text", value: " y B " },
    { type: "cite", n: 2 },
    { type: "cite", n: 3 },
    { type: "text", value: "." },
  ]);
});

test("splitMarkers conserva el texto sin marcadores", () => {
  const value = "Texto [x] [-1] [1.2] [ 2 ] [3";
  expect(splitMarkers(value)).toEqual([{ type: "text", value }]);
});

test("splitMarkers omite los trozos de texto vacíos", () => {
  expect(splitMarkers("")).toEqual([]);
  expect(splitMarkers("[0][42]")).toEqual([
    { type: "cite", n: 0 },
    { type: "cite", n: 42 },
  ]);
});
