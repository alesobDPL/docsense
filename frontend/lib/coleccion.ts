export function normalizarNombreColeccion(s: string): string {
  return s.normalize("NFKC").trim();
}

export function validarNombreColeccion(s: string): "vacio" | "largo" | "caracteres" | null {
  const name = normalizarNombreColeccion(s);
  if (!name) return "vacio";
  if ([...name].length > 80) return "largo";
  if (name === "." || name === ".." || /[/\\\u0000-\u001f\u007f]/.test(name)) return "caracteres";
  return null;
}
