"use client";

import { Fragment } from "react";
import { useViewport } from "@/components/workspace/useViewport";
import type { AnalyticsDoc, AnalyticsTopic } from "@/lib/api/types";
import { colorDeTema } from "@/lib/graficos/colores";
import { textos } from "@/lib/textos";

type DocTopicTableProps = {
  docs: AnalyticsDoc[];
  temas: AnalyticsTopic[];
  activos: ReadonlySet<number>;
};

const labels = textos.analisis;
const numberFormat = new Intl.NumberFormat("es");
const percentFormat = new Intl.NumberFormat("es", { style: "percent", maximumFractionDigits: 0 });
const metrics = [
  { key: "pages", label: labels.paginas },
  { key: "chunks", label: labels.fragmentos },
  { key: "words", label: labels.palabras },
] as const;

export function DocTopicTable({ docs, temas, activos }: DocTopicTableProps) {
  const viewport = useViewport();
  const topics = new Map(temas.map(topic => [topic.id, topic]));

  function renderBar(doc: AnalyticsDoc) {
    return (
      <div className="flex h-2.5 gap-0.5 bg-chart-surface">
        {doc.topic_mix.map(({ topic, share }) => {
          const theme = topics.get(topic);
          const label = labels.segmentoTema(theme?.label ?? labels.otros, percentFormat.format(share), Math.round(share * doc.chunks));
          return (
            <span key={topic} role="img" aria-label={label} title={label}
              className="rounded-sm first:rounded-l last:rounded-r"
              style={{
                flexGrow: share,
                flexBasis: 0,
                background: colorDeTema(theme?.color_slot ?? null, "barra"),
                opacity: activos.has(topic) ? undefined : 0.25,
              }}
            />
          );
        })}
      </div>
    );
  }

  if (viewport === "movil") {
    return (
      <ul className="space-y-2 text-ui" aria-label={labels.mezcla}>
        {docs.map(doc => (
          <li key={doc.doc_id} className="space-y-2 rounded-control border border-line bg-chart-surface p-2">
            <div className="break-words font-medium">{doc.doc_title}</div>
            <dl className="grid grid-cols-[1fr_auto] gap-x-2">
              {metrics.map(({ key, label }) => (
                <Fragment key={key}>
                  <dt className="text-muted">{label}</dt>
                  <dd className="text-right font-mono tabular-nums">{numberFormat.format(doc[key])}</dd>
                </Fragment>
              ))}
            </dl>
            {renderBar(doc)}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <table className="w-full text-ui">
      <caption>{labels.mezcla}</caption>
      <thead>
        <tr className="border-b border-line text-muted">
          <th scope="col" className="p-2 text-left">{labels.columnaDocumento}</th>
          {metrics.map(({ key, label }) => <th key={key} scope="col" className="p-2 text-right">{label}</th>)}
          <th scope="col" className="p-2 text-left">{labels.columnaTemas}</th>
        </tr>
      </thead>
      <tbody>
        {docs.map(doc => (
          <tr key={doc.doc_id} className="border-b border-line last:border-b-0">
            <th scope="row" className="break-words p-2 text-left font-medium">{doc.doc_title}</th>
            {metrics.map(({ key }) => (
              <td key={key} className="p-2 text-right font-mono tabular-nums">{numberFormat.format(doc[key])}</td>
            ))}
            <td className="w-1/4 p-2">{renderBar(doc)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
