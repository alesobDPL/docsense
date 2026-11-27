import { expect, test } from "vitest";
import { textos } from "./textos";

test("texto accesible de una cita", () => {
  expect(textos.chat.ariaCita(2, "Política de datos", 4)).toBe(
    "Cita 2: Política de datos, página 4",
  );
});

test("los estados indican cuántos documentos se procesan", () => {
  expect(textos.subida.indexando(3)).toBe("Indexando 3 documentos…");
  expect(textos.chat.buscando(3)).toBe("Buscando en 3 documentos…");
});

test("cada código de error tiene mensaje", () => {
  const codes = [
    "missing_api_key", "demo_read_only", "invalid_doc_id", "file_not_found",
    "not_pdf", "too_many_files", "empty_file", "no_text", "empty_question",
  ] as const;

  for (const code of codes) {
    expect(textos.errores[code]).toBeTruthy();
  }
});

test("las preguntas desde títulos se limitan a cuatro", () => {
  expect(textos.chat.preguntasDesdeTitulos(["a", "b", "c", "d", "e"])).toHaveLength(4);
  expect(textos.chat.preguntasDesdeTitulos([])).toEqual([]);
});

test("las preguntas de demo conservan sus identificadores y textos", () => {
  expect(textos.demo.sugeridas).toEqual([
    { id: "s1", text: "¿Qué temperatura deben mantener los envíos refrigerados?" },
    { id: "s2", text: "¿Cuánto tiempo se guardan los registros de temperatura?" },
    { id: "s3", text: "¿Cómo cambiaron los ingresos en 2025?" },
    { id: "s4", text: "¿Qué se hace si se corta la cadena de frío durante un traslado?" },
  ]);
});
