"use client";

import { FileText } from "lucide-react";
import { useId, useState } from "react";
import { EmptyState } from "@/components/comun/EmptyState";
import type { Doc } from "@/lib/api/types";
import { textos } from "@/lib/textos";
import type { UploadItem } from "./tipos";
import { MAX_UPLOAD_FILES, UploadDropzone } from "./UploadDropzone";

type SourcesSidebarProps = {
  docs: Doc[];
  openDocId?: string;
  uploads: UploadItem[];
  demo: boolean;
  maxFiles?: number;
  onUpload: (files: File[]) => void;
  onOpenDoc: (docId: string) => void;
};

function errorMessage(code?: string) {
  return code !== undefined && Object.hasOwn(textos.errores, code)
    ? textos.errores[code as keyof typeof textos.errores]
    : textos.errores.imprevisto;
}

function UploadStatus({ upload }: { upload: UploadItem }) {
  switch (upload.status) {
    case "subiendo":
      return (
        <>
          <span className="font-mono tabular-nums">{textos.subida.subiendo(upload.pct)}</span>
          <progress
            aria-label={upload.name}
            value={upload.pct}
            max={100}
            className="block h-1 w-full appearance-none overflow-hidden rounded-full bg-line [&::-moz-progress-bar]:bg-ink-2 [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-ink-2"
          />
        </>
      );
    case "indexando":
      return <span>{textos.subida.archivoIndexando}</span>;
    case "listo":
      return <span>{textos.subida.archivoListo}</span>;
    case "error":
      return <p role="alert" className="text-danger">{errorMessage(upload.errorCode)}</p>;
  }
}

export function SourcesSidebar({
  docs, openDocId, uploads, demo, maxFiles = MAX_UPLOAD_FILES, onUpload, onOpenDoc,
}: SourcesSidebarProps) {
  const titleId = useId();
  const [rejection, setRejection] = useState<string>();

  return (
    <aside aria-labelledby={titleId} className="flex min-w-0 flex-col gap-2 border-r border-line bg-side p-3 text-ink">
      <h2 id={titleId} className="px-2 text-xs font-semibold uppercase tracking-[0.06em] text-ink-2">
        {textos.fuentes.titulo}
      </h2>
      {docs.length > 0 && (
        <ul className="space-y-1">
          {docs.map((doc) => (
            <li key={doc.doc_id}>
              <button
                type="button"
                aria-current={openDocId === doc.doc_id ? "true" : undefined}
                onClick={() => onOpenDoc(doc.doc_id)}
                className="flex min-h-11 min-w-11 w-full items-start gap-2 rounded-card border border-side p-2 text-left text-ink-2 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus aria-[current=true]:border-line aria-[current=true]:bg-surface aria-[current=true]:text-ink"
              >
                <FileText aria-hidden="true" className="size-4 shrink-0" />
                <span className="min-w-0">
                  <span className="block truncate text-ui font-medium">{doc.doc_title}</span>
                  <span className="block font-mono text-xs tabular-nums text-ink-2">
                    {textos.fuentes.paginas(doc.pages)}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {uploads.length > 0 && (
        <ul className="space-y-1">
          {uploads.map((upload, index) => (
            <li key={`${index}-${upload.name}`} className="space-y-1 rounded-card border border-line bg-surface p-2 text-xs text-ink-2">
              <p className="break-words text-ui font-medium text-ink">{upload.name}</p>
              <UploadStatus upload={upload} />
            </li>
          ))}
        </ul>
      )}
      {docs.length === 0 && uploads.length === 0 && (
        <EmptyState icon={FileText} title={textos.fuentes.sinDocumentos} body={textos.fuentes.subirParaEmpezar} />
      )}
      <div className="mt-auto space-y-2">
        <UploadDropzone
          disabled={demo}
          maxFiles={maxFiles}
          onFiles={(files) => {
            setRejection(undefined);
            onUpload(files);
          }}
          onReject={setRejection}
        />
        {demo ? (
          <p className="text-xs text-ink-2">{textos.demo.subidaDeshabilitada}</p>
        ) : rejection && (
          <p role="alert" className="text-xs text-danger">
            {rejection === "too_many_files" && maxFiles !== MAX_UPLOAD_FILES
              ? textos.subida.limite(maxFiles) : errorMessage(rejection)}
          </p>
        )}
      </div>
    </aside>
  );
}
