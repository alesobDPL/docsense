export function StatTile({ etiqueta, valor, detalle }: { etiqueta: string; valor: string; detalle?: string }) {
  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <p className="text-ui text-ink-2">{etiqueta}</p>
      <p className="font-mono text-heading font-semibold tabular-nums text-ink">{valor}</p>
      {detalle !== undefined && <p className="text-xs text-muted">{detalle}</p>}
    </div>
  );
}
