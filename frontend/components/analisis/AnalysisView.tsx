"use client";

import { FileText } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { EmptyState } from "@/components/comun/EmptyState";
import { ErrorBanner } from "@/components/comun/ErrorBanner";
import { Skeleton } from "@/components/comun/Skeleton";
import { WorkspaceHeader } from "@/components/workspace/WorkspaceHeader";
import { mensajeDeError } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errores";
import { useAnalytics, useCollections, useConfig, useRecalcular } from "@/lib/api/hooks";
import type { Analytics } from "@/lib/api/types";
import { textos } from "@/lib/textos";
import { DataTableToggle } from "./DataTableToggle";
import { DocTopicTable } from "./DocTopicTable";
import { KeyTerms } from "./KeyTerms";
import { Legend } from "./Legend";
import { SimilarityHeatmap, SimilarityHeatmapTabla } from "./SimilarityHeatmap";
import { StatTile } from "./StatTile";
import { TopicMap, TopicMapTabla } from "./TopicMap";

const labels = textos.analisis;
const numberFormat = new Intl.NumberFormat("es");
const dateFormat = new Intl.DateTimeFormat("es", { dateStyle: "long" });
const statsGrid = "grid grid-cols-2 gap-4 md:grid-cols-4";
const viewGrid = "grid gap-4 xl:grid-cols-[1.55fr_1fr]";
const card = "min-w-0 rounded-card border border-line bg-surface p-4";
const control = "min-h-11 min-w-11 max-w-full rounded-control border border-line-strong bg-surface px-3 text-ui focus-visible:outline-focus";

const recalculateControl = `${control} disabled:opacity-60`;

export function AnalysisView({ coleccion }: { coleccion: string }) {
  const config = useConfig();
  const collections = useCollections();
  const analytics = useAnalytics(coleccion);
  const recalculation = useRecalcular(coleccion);
  const demo = config.data?.demo ?? false;
  const data = analytics.data;
  const chunks = collections.data?.find(collection => collection.name === coleccion)?.chunks ?? 0;
  const progressLabel = labels.agrupando(chunks);
  const recalculate = () => recalculation.mutate();

  let content;
  if (!data && analytics.isPending) {
    content = (
      <>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-heading font-semibold">{labels.titulo}</h1>
          {config.data?.demo === false && (
            <button className={recalculateControl} type="button" disabled>
              {labels.recalcular}
            </button>
          )}
        </div>
        <p role="status" className="text-ink-2">{progressLabel}</p>
        <div className={statsGrid}>
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="min-w-0" data-testid="esqueleto-cifra">
              <Skeleton className="h-24" />
            </div>
          ))}
        </div>
        <div className={viewGrid}>
          <Skeleton className="h-72 min-w-0" />
          <Skeleton className="h-72 min-w-0" />
        </div>
        <div className={viewGrid}>
          <Skeleton className="h-48 min-w-0" />
          <Skeleton className="h-48 min-w-0" />
        </div>
      </>
    );
  } else if (!data) {
    const error = analytics.error;
    content = (
      <>
        <h1 className="text-heading font-semibold">{labels.titulo}</h1>
        <ErrorBanner
          message={error instanceof ApiError ? mensajeDeError(error.code) : textos.errores.imprevisto}
          onRetry={() => { void analytics.refetch(); }}
        />
      </>
    );
  } else if (data.status === "insufficient") {
    content = (
      <EmptyState
        icon={FileText}
        title={labels.titulo}
        body={data.reason === "min_docs" ? labels.insuficiente.min_docs : labels.insuficiente.min_chunks(data.stats.chunks)}
        action={<Link className={`${control} inline-flex items-center`} href={`/c/${encodeURIComponent(coleccion)}`}>{labels.subirMas}</Link>}
      />
    );
  } else {
    const date = data.computed_at === null ? null : dateFormat.format(new Date(data.computed_at));
    content = (
      <>
        {recalculation.isPending && (
          <div role="progressbar" aria-label={progressLabel} className="h-1 rounded-full bg-focus motion-safe:animate-pulse" />
        )}
        {recalculation.isError && (
          <ErrorBanner message={date === null ? textos.errores.imprevisto : labels.errorRecalcular(date)} onRetry={recalculate} />
        )}
        <AnalysisContent
          key={JSON.stringify([data.fingerprint, data.computed_at])}
          coleccion={coleccion}
          data={data}
          date={date}
          demo={demo}
          maxFiles={config.data?.max_files}
          busy={recalculation.isPending}
          fetching={analytics.isFetching}
          recalculate={recalculate}
        />
      </>
    );
  }

  return (
    <main className="flex min-h-dvh min-w-0 flex-col bg-bg text-ink">
      <WorkspaceHeader collections={collections.data ?? []} current={coleccion} demo={demo} activeTab="analisis" />
      <div className="w-full min-w-0 space-y-4 px-4 py-6">{content}</div>
    </main>
  );
}

function AnalysisContent({ coleccion, data, date, demo, maxFiles, busy, fetching, recalculate }: {
  coleccion: string;
  data: Analytics;
  date: string | null;
  demo: boolean;
  maxFiles?: number;
  busy: boolean;
  fetching: boolean;
  recalculate: () => void;
}) {
  const { docs, points, similarity, stats, topics } = data;
  const selectId = useId();
  const [selectedDoc, setSelectedDoc] = useState("");
  const [activeTopics, setActiveTopics] = useState(() => new Set(topics.map(topic => topic.id)));
  const subtitle = demo ? labels.subtituloDemo(stats.chunks) : date === null ? null : labels.subtitulo(stats.chunks, date);
  const docResaltado = selectedDoc || null;
  const mapProps = { coleccion, docs, puntos: points, temas: topics, activos: activeTopics, docResaltado };
  const heatmapProps = { docs, similitud: similarity, docResaltado };
  const metrics = [
    [labels.documentos, maxFiles === undefined ? numberFormat.format(stats.docs) : labels.documentosDe(stats.docs, maxFiles)],
    [labels.paginas, numberFormat.format(stats.pages)],
    [labels.fragmentos, numberFormat.format(stats.chunks)],
    [labels.palabras, numberFormat.format(stats.words)],
  ];

  return (
    <div aria-busy={busy || undefined} className={`space-y-4 ${busy ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-heading font-semibold">{labels.titulo}</h1>
          {subtitle && <p className="text-ink-2">{subtitle}</p>}
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <label htmlFor={selectId}>{labels.resaltar}</label>
          <select id={selectId} className={control} value={selectedDoc} onChange={event => setSelectedDoc(event.target.value)}>
            <option value="">{labels.todosLosDocumentos}</option>
            {docs.map(doc => <option key={doc.doc_id} value={doc.doc_id}>{doc.doc_title}</option>)}
          </select>
          {!demo && (
            <button className={recalculateControl} type="button" disabled={fetching || busy} onClick={recalculate}>
              {labels.recalcular}
            </button>
          )}
        </div>
      </div>
      <div className={statsGrid}>
        {metrics.map(([label, value]) => (
          <div key={label} className="min-w-0 break-words">
            <StatTile etiqueta={label} valor={value} />
          </div>
        ))}
      </div>
      <div className={viewGrid}>
        <div className={card}>
          <DataTableToggle
            titulo={labels.mapaDeTemas}
            grafico={<TopicMap {...mapProps} />}
            tabla={<div className="overflow-x-auto"><TopicMapTabla {...mapProps} /></div>}
          />
          <div className="mt-3">
            <Legend temas={topics} activos={activeTopics} onCambiar={setActiveTopics} />
          </div>
        </div>
        <div className={card}>
          <DataTableToggle
            titulo={labels.similitud}
            grafico={<SimilarityHeatmap {...heatmapProps} />}
            tabla={<SimilarityHeatmapTabla {...heatmapProps} />}
          />
        </div>
      </div>
      <div className={viewGrid}>
        <div className={`${card} overflow-x-auto`}>
          <DocTopicTable docs={docs} temas={topics} activos={activeTopics} />
        </div>
        <div className="min-w-0">
          <KeyTerms temas={topics} />
        </div>
      </div>
    </div>
  );
}
