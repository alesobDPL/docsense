import { expect, test } from "vitest";
import { normalizarNombreColeccion, validarNombreColeccion } from "./coleccion";

test("normaliza con NFKC y quita los espacios de los extremos", () => {
  expect(normalizarNombreColeccion("  Ｇｕías ")).toBe("Guías");
});

test.each(["a/b", "a\\b", ".", "..", " ／ ", "a\u0000b", "a\u001fb", "a\u007fb"])(
  "rechaza el nombre %j por sus caracteres tras normalizar", (name) => {
    expect(validarNombreColeccion(name)).toBe("caracteres");
  },
);

test("valida la longitud en puntos de código después de normalizar", () => {
  expect(validarNombreColeccion("   ")).toBe("vacio");
  expect(validarNombreColeccion("x".repeat(81))).toBe("largo");
  expect(validarNombreColeccion("😀".repeat(80))).toBeNull();
  expect(validarNombreColeccion("ﬀ".repeat(41))).toBe("largo");
});
