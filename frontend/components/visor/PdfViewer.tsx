"use client";

import { ChevronLeft, ChevronRight, FileText, Upload, X, ZoomIn, ZoomOut, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";
import { EmptyState } from "@/components/comun/EmptyState";
import { Skeleton } from "@/components/comun/Skeleton";
import type { Citation } from "@/lib/api/types";
import { scaleRects } from "@/lib/highlight";
import { textos } from "@/lib/textos";
import { CitedNote } from "./CitedNote";
import { HighlightLayer } from "./HighlightLayer";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url,
).toString();

type PdfViewerProps = {
  fileUrl: string | null;
  page: number;
  citation?: Citation;
  hasFile: boolean;
  onPageChange: (page: number) => void;
  onClose: () => void;
  onReupload: () => void;
};

const labels = textos.visor;
const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus";

function ToolbarButton({ icon: Icon, label, disabled, onClick }: {
  icon: LucideIcon; label: string; disabled?: boolean; onClick: () => void;
}) {
  return (
    <button
      type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick}
      className={`grid size-11 shrink-0 place-items-center rounded-control text-ink-2 enabled:hover:bg-side disabled:text-muted ${focusRing}`}
    >
      <Icon aria-hidden="true" className="size-4" />
    </button>
  );
}

function useMeasuredWidth() {
  const [width, setWidth] = useState(0);
  const ref = useCallback((element: HTMLElement | null) => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

function PageSkeleton({ aspectRatio }: { aspectRatio: string }) {
  return (
    <div role="status" aria-label={labels.cargando} className="relative w-full" style={{ aspectRatio }}>
      <Skeleton className="absolute inset-0" />
    </div>
  );
}

function ViewerPage({ page, width, citation, aspectRatio }: {
  page: number; width: number; citation?: Citation; aspectRatio: string;
}) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [canvasRef, renderedWidth] = useMeasuredWidth();
  const activeCitation = status === "ready" && citation?.page === page ? citation : undefined;
  const highlight = activeCitation?.highlight;
  const firstRect = highlight && scaleRects(highlight, renderedWidth)[0];

  if (status === "error") return <p role="alert">{textos.errores.imprevisto}</p>;
  return (
    <div style={{ width }}>
      {activeCitation && highlight === null && (
        <p role="status" className="rounded-card border border-line bg-surface p-3 text-ui text-ink">
          {labels.pasajeNoMarcado}
        </p>
      )}
      {/* La fila superior reserva espacio si la nota es más alta que el margen sobre el pasaje. */}
      <div className="grid" style={{ gridTemplateRows: `auto ${firstRect?.top ?? 0}px auto` }}>
        <div className="relative col-start-1 row-start-2 row-end-4 self-start bg-paper brightness-paper">
          {status === "loading" && <PageSkeleton aspectRatio={aspectRatio} />}
          <div className={status === "loading" ? "absolute inset-0" : undefined}>
            <Page
              pageNumber={page} width={width} canvasRef={canvasRef} suspense={false}
              renderAnnotationLayer={false} loading={null} error={textos.errores.imprevisto}
              onLoadError={() => setStatus("error")} onRenderError={() => setStatus("error")}
              onRenderSuccess={() => setStatus("ready")}
            />
          </div>
          {highlight && <HighlightLayer highlight={highlight} renderedWidth={renderedWidth} />}
        </div>
        {activeCitation && highlight && (
          <div
            className="z-10 col-start-1 row-start-1 row-end-3 min-w-0 self-end pb-1"
            style={{ marginLeft: `min(${firstRect?.left ?? 0}px, 25%)` }}
          >
            <CitedNote n={activeCitation.n} quote={activeCitation.quote} />
          </div>
        )}
      </div>
    </div>
  );
}

export function PdfViewer(props: PdfViewerProps) {
  return <Viewer key={props.hasFile ? props.fileUrl : null} {...props} />;
}

function Viewer({ fileUrl, page, citation, hasFile, onPageChange, onClose, onReupload }: PdfViewerProps) {
  const pageContainer = useRef<HTMLDivElement>(null);
  const [measureContainer, containerWidth] = useMeasuredWidth();
  const [zoom, setZoom] = useState(100);
  const [total, setTotal] = useState(0);
  const width = Math.round(containerWidth * zoom / 100);
  const title = citation?.doc_title ?? labels.titulo;
  const highlight = citation?.highlight;
  const aspectRatio = highlight && highlight.page_width > 0 && highlight.page_height > 0
    ? `${highlight.page_width} / ${highlight.page_height}` : "595 / 842";
  const hasDocument = hasFile && fileUrl !== null;
  const onDocumentLoad = useCallback(({ numPages }: { numPages: number }) => setTotal(numPages), []);

  useEffect(() => { pageContainer.current?.focus(); }, []);

  return (
    <section
      aria-label={labels.titulo}
      className="flex min-h-0 min-w-0 flex-col border-l border-line bg-viewer-bg text-ink"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <header className="flex flex-wrap items-center gap-x-1 border-b border-line bg-surface px-2 text-ui">
        <div className="flex min-w-0 flex-1 basis-24 items-center gap-2">
          <FileText aria-hidden="true" className="size-4 shrink-0 text-muted" />
          <h2 title={title} className="truncate font-medium">{title}</h2>
        </div>
        <ToolbarButton icon={ChevronLeft} label={labels.anterior} disabled={!total || page <= 1} onClick={() => onPageChange(page - 1)} />
        {total > 0 && <span className="font-mono text-xs tabular-nums">{labels.pagina(page, total)}</span>}
        <ToolbarButton icon={ChevronRight} label={labels.siguiente} disabled={page >= total} onClick={() => onPageChange(page + 1)} />
        <ToolbarButton icon={ZoomOut} label={labels.reducirZoom} disabled={!hasDocument || zoom <= 50} onClick={() => setZoom(zoom - 25)} />
        <ToolbarButton icon={ZoomIn} label={labels.aumentarZoom} disabled={!hasDocument || zoom >= 200} onClick={() => setZoom(zoom + 25)} />
        <ToolbarButton icon={X} label={labels.cerrar} onClick={onClose} />
      </header>
      <div
        ref={pageContainer} tabIndex={-1} role="region" aria-label={total ? labels.pagina(page, total) : title}
        className={`min-h-0 min-w-0 flex-1 overflow-auto p-4 focus-visible:-outline-offset-2 ${focusRing}`}
      >
        {hasDocument ? (
          <div ref={measureContainer} className="w-full">
            <Document
              file={fileUrl} suspense={false} onLoadSuccess={onDocumentLoad}
              loading={<PageSkeleton aspectRatio={aspectRatio} />} error={textos.errores.file_not_found}
            >
              {width > 0 ? (
                <ViewerPage key={`${page}-${width}`} page={page} width={width} citation={citation} aspectRatio={aspectRatio} />
              ) : <PageSkeleton aspectRatio={aspectRatio} />}
            </Document>
          </div>
        ) : (
          <EmptyState
            icon={FileText} title={title} body={labels.archivoNoGuardado}
            action={
              <button
                type="button" aria-label={labels.volverASubir} onClick={onReupload}
                className={`flex min-h-11 min-w-11 items-center gap-2 rounded-control border border-line-strong bg-surface px-3 text-ui ${focusRing}`}
              >
                <Upload aria-hidden="true" className="size-4" />{labels.volverASubir}
              </button>
            }
          />
        )}
      </div>
    </section>
  );
}
