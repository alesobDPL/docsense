export function colorDeTema(slot: number | null, uso: "relleno" | "anillo" | "barra"): string {
  if (slot !== null) return `var(--tema-${slot + 1})`;
  return uso === "relleno" ? "var(--chart-surface)" : `var(--otros-${uso})`;
}

export function pasoDeCalor(valor: number): number {
  const bounded = Math.min(0.8, Math.max(0.2, valor));
  return 1 + Math.round((bounded - 0.2) / 0.6 * 12);
}

export function tintaSobreCalor(paso: number): string {
  if (paso === 7) return "var(--calor-tinta-medio)";
  return paso <= 6 ? "var(--calor-tinta-baja)" : "var(--calor-tinta-alta)";
}
