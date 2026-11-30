import { expect, test } from "vitest";
import { colorDeTema, pasoDeCalor, tintaSobreCalor } from "./colores";

test("los temas conservan su token y Otros depende del uso", () => {
  expect(colorDeTema(0, "relleno")).toBe("var(--tema-1)");
  expect(colorDeTema(1, "anillo")).toBe("var(--tema-2)");
  expect(colorDeTema(2, "barra")).toBe("var(--tema-3)");
  expect(colorDeTema(null, "relleno")).toBe("var(--chart-surface)");
  expect(colorDeTema(null, "anillo")).toBe("var(--otros-anillo)");
  expect(colorDeTema(null, "barra")).toBe("var(--otros-barra)");
});

test("la rampa redondea el valor y lo acota a los pasos 1 a 13", () => {
  expect([0.1, 0.2, 0.24, 0.5, 0.8, 0.95].map(pasoDeCalor)).toEqual([1, 1, 2, 7, 13, 13]);
});

test("la tinta distingue los pasos 6, 7 y 8", () => {
  expect(tintaSobreCalor(6)).toBe("var(--calor-tinta-baja)");
  expect(tintaSobreCalor(7)).toBe("var(--calor-tinta-medio)");
  expect(tintaSobreCalor(8)).toBe("var(--calor-tinta-alta)");
});
