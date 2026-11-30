"use client";

import { useRef, useState, type CSSProperties } from "react";
import type { AnalyticsDoc, AnalyticsSimilarity } from "@/lib/api/types";
import { pasoDeCalor, tintaSobreCalor } from "@/lib/graficos/colores";
import { textos } from "@/lib/textos";
import { ChartTooltip } from "./ChartTooltip";

type SimilarityHeatmapProps = {
  similitud: AnalyticsSimilarity;
  docs: AnalyticsDoc[];
  docResaltado: string | null;
};

const labels = textos.analisis;
const similarityFormat = new Intl.NumberFormat("es", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const scaleFormat = new Intl.NumberFormat("es", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const gradient = `linear-gradient(90deg, ${Array.from({ length: 13 }, (_, index) => `var(--calor-${index + 1})`).join(", ")})`;
const titleClass = "truncate rounded px-1 text-xs text-muted";
const cellClass = "grid aspect-[1.35] place-items-center rounded font-mono text-ui tabular-nums";

function orderedDocs(ids: string[], docs: AnalyticsDoc[]) {
  const titles = new Map(docs.map(doc => [doc.doc_id, doc.doc_title]));
  return ids.map(id => ({ id, title: titles.get(id) ?? id }));
}

function highlightProps(highlighted: boolean) {
  if (!highlighted) return {};
  const style: CSSProperties = { boxShadow: "inset 0 0 0 2px var(--focus)" };
  return { "data-resaltado": "true", style };
}

export function SimilarityHeatmap({ similitud, docs, docResaltado }: SimilarityHeatmapProps) {
  const documents = orderedDocs(similitud.doc_ids, docs);
  const group = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<{ label: string; anchor: { x: number; y: number } } | null>(null);

  function openTooltip(cell: HTMLDivElement, label: string) {
    if (!group.current) return;
    const bounds = group.current.getBoundingClientRect();
    const rect = cell.getBoundingClientRect();
    setTooltip({
      label,
      anchor: {
        x: rect.left - bounds.left + rect.width / 2,
        y: rect.top - bounds.top + rect.height / 2,
      },
    });
  }

  function closeTooltip() {
    setTooltip(null);
  }

  return (
    <div className="min-w-0 overflow-x-auto">
      <div ref={group} role="group" aria-label={labels.similitud} className="relative min-w-min bg-chart-surface">
        <div
          className="grid items-center gap-0.5"
          style={{ gridTemplateColumns: `minmax(4rem, 8rem)${documents.length ? ` repeat(${documents.length}, minmax(3rem, 1fr))` : ""}` }}
        >
          <div aria-hidden="true" />
          {documents.map(({ id, title }) => (
            <div key={id} title={title} className={`${titleClass} text-center`} {...highlightProps(id === docResaltado)}>
              {title}
            </div>
          ))}
          {documents.flatMap((row, rowIndex) => [
            <div key={JSON.stringify([row.id])} title={row.title} className={titleClass} {...highlightProps(row.id === docResaltado)}>
              {row.title}
            </div>,
            ...documents.map((column, columnIndex) => {
              const key = JSON.stringify([row.id, column.id]);
              const highlight = highlightProps(row.id === docResaltado || column.id === docResaltado);
              if (rowIndex === columnIndex) {
                return (
                  <div key={key} role="img" aria-label={labels.consigoMismo(row.title)} className={`${cellClass} text-muted`}
                    {...highlight} style={{ ...highlight.style, background: "var(--side)" }}>
                    {labels.sinValor}
                  </div>
                );
              }

              const value = similitud.matrix[rowIndex][columnIndex];
              const formatted = similarityFormat.format(value);
              const step = pasoDeCalor(value);
              const label = labels.celdaSimilitud(row.title, column.title, formatted);
              return (
                <div key={key} role="img" aria-label={label} tabIndex={0} className={cellClass}
                  {...highlight} style={{ ...highlight.style, background: `var(--calor-${step})`, color: tintaSobreCalor(step) }}
                  onMouseEnter={event => openTooltip(event.currentTarget, label)}
                  onFocus={event => openTooltip(event.currentTarget, label)}
                  onMouseLeave={closeTooltip}
                  onBlur={closeTooltip}>
                  {formatted}
                </div>
              );
            }),
          ])}
        </div>
        <div className="mt-2.5 flex items-center gap-2 font-mono text-xs text-muted tabular-nums">
          <span>{scaleFormat.format(0.2)}</span>
          <div className="h-1.5 flex-1 rounded-full" style={{ background: gradient }} />
          <span>{scaleFormat.format(0.8)}</span>
        </div>
        <ChartTooltip abierto={tooltip !== null} fijado={false} ancla={tooltip?.anchor ?? null} onCerrar={closeTooltip}>
          {tooltip?.label}
        </ChartTooltip>
      </div>
    </div>
  );
}

export function SimilarityHeatmapTabla({ similitud, docs, docResaltado }: SimilarityHeatmapProps) {
  const documents = orderedDocs(similitud.doc_ids, docs);

  return (
    <div className="min-w-0 overflow-x-auto">
      <table className="w-full text-ui">
        <caption>{labels.similitud}</caption>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className="p-2 text-left">{labels.columnaDocumento}</th>
            {documents.map(({ id, title }) => (
              <th
                key={id}
                scope="col"
                className={id === docResaltado ? "p-2 text-right bg-side" : "p-2 text-right"}
                data-resaltado={id === docResaltado ? "true" : undefined}
              >
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {documents.map((row, rowIndex) => (
            <tr
              key={row.id}
              className={row.id === docResaltado ? "border-b border-line last:border-b-0 bg-side" : "border-b border-line last:border-b-0"}
              data-resaltado={row.id === docResaltado ? "true" : undefined}
            >
              <th scope="row" className="p-2 text-left">{row.title}</th>
              {documents.map((column, columnIndex) => (
                <td key={column.id} className="p-2 text-right font-mono tabular-nums">
                  {rowIndex === columnIndex ? labels.sinValor : similarityFormat.format(similitud.matrix[rowIndex][columnIndex])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
