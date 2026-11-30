import { expect, test } from "vitest";
import { textos } from "./textos";

test("texto accesible de una cita", () => {
  expect(textos.chat.ariaCita(2, "Política de datos", 4)).toBe(
    "Cita 2: Política de datos, página 4",
  );
});

test("la bienvenida, el visor cerrado y las pestañas explican el espacio de trabajo", () => {
  expect(textos.workspace.bienvenida).toBe("Pregunta a tus PDFs");
  expect(textos.workspace.descripcion).toContain("cada respuesta cita la página");
  expect(textos.workspace.visorCerrado).toBe("Haz clic en una cita para ver el pasaje en el PDF.");
  expect(textos.workspace.chat).toBe("Chat");
  expect(textos.workspace.fuente).toBe("Fuente");
});

test("la nota y el error de la demo explican cómo usar los PDFs propios", () => {
  expect(textos.demo.subidaDeshabilitada).toBe(textos.errores.demo_read_only);
  expect(textos.demo.subidaDeshabilitada).toContain("clona el repositorio y usa tu propia clave");
});

test("la colección vacía invita a subir PDFs y la inexistente indica cómo volver", () => {
  expect(textos.workspace.invitarASubir).toContain("Sube tu primer PDF");
  expect(textos.workspace.coleccionInexistente).toBe("Esta colección no existe");
  expect(textos.workspace.abrirColeccion("Guías")).toBe("Abrir Guías");
  expect(textos.workspace.volverAlInicio).toBe("Volver al inicio");
});

test("los estados indican cuántos documentos se procesan", () => {
  expect(textos.subida.indexando(3)).toBe("Indexando 3 documentos…");
  expect(textos.chat.buscando(3)).toBe("Buscando en 3 documentos…");
});

test("cada código de error tiene mensaje", () => {
  const codes = [
    "missing_api_key", "demo_read_only", "invalid_doc_id", "file_not_found",
    "not_pdf", "too_many_files", "empty_file", "no_text", "empty_question",
    "invalid_collection", "analytics_failed", "invalid_request",
  ] as const;

  for (const code of codes) {
    expect(textos.errores[code]).toBeTruthy();
  }
});

test("el análisis indica cuántos fragmentos hay cuando son insuficientes", () => {
  expect(textos.analisis.insuficiente.min_chunks(9)).toBe("Hacen falta al menos 20 fragmentos; ahora hay 9");
});

test("las preguntas desde títulos se limitan a cuatro", () => {
  expect(textos.chat.preguntasDesdeTitulos(["a", "b", "c", "d", "e"])).toHaveLength(4);
  expect(textos.chat.preguntasDesdeTitulos([])).toEqual([]);
});

test("el visor explica cómo recuperar un archivo antiguo", () => {
  expect(textos.visor.archivoNoGuardado).toBe(
    "Cuando se añadió este documento, la aplicación aún no guardaba los archivos. Para verlo, vuelve a subirlo.",
  );
  expect(textos.visor.volverASubir).toBe("Volver a subir");
});

test("la demo explica cómo hacer preguntas libres", () => {
  expect(textos.demo.preguntaLibre).toContain("solo puedes usar las preguntas sugeridas");
  expect(textos.demo.preguntaLibre).toContain("clona el repositorio y usa tu propia clave de OpenAI");
});

test("las preguntas de demo conservan sus identificadores y textos", () => {
  expect(textos.demo.sugeridas).toEqual([
    { id: "s1", text: "¿Qué temperatura deben mantener los envíos refrigerados?" },
    { id: "s2", text: "¿Cuánto tiempo se guardan los registros de temperatura?" },
    { id: "s3", text: "¿Cómo cambiaron los ingresos en 2025?" },
    { id: "s4", text: "¿Qué se hace si se corta la cadena de frío durante un traslado?" },
  ]);
});
