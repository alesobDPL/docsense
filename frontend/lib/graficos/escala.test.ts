import { expect, test } from "vitest";
import { escalaLineal, extension } from "./escala";

test("la escala interpola entre los extremos del rango", () => {
  expect(escalaLineal([0, 10], [0, 100])(5)).toBe(50);
  expect(escalaLineal([-2, 2], [80, 0])(-1)).toBe(60);
});

test("un dominio degenerado siempre devuelve el centro del rango", () => {
  const scale = escalaLineal([3, 3], [0, 100]);
  expect(scale(3)).toBe(50);
  expect(scale(8)).toBe(50);
});

test("la extensión cubre los valores y admite la lista vacía", () => {
  expect(extension([2, -1, 4])).toEqual([-1, 4]);
  expect(extension([])).toEqual([0, 1]);
});
