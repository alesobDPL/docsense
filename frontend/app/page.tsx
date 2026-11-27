"use client";

import { FileText } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/comun/EmptyState";
import { ErrorBanner } from "@/components/comun/ErrorBanner";
import { Skeleton } from "@/components/comun/Skeleton";
import { UploadDropzone } from "@/components/fuentes/UploadDropzone";
import { WorkspaceHeader } from "@/components/workspace/WorkspaceHeader";
import { useUploads } from "@/components/workspace/useUploads";
import { mensajeDeError } from "@/lib/api/client";
import { useCollections, useConfig } from "@/lib/api/hooks";
import { textos } from "@/lib/textos";

const initialCollection = textos.workspace.coleccionInicial;

export default function Page() {
  const router = useRouter();
  const { data: collections, isLoading, isError, refetch } = useCollections();
  const config = useConfig();
  const { upload, uploads, pending } = useUploads(initialCollection, config.data?.max_files ?? 0);
  const [created, setCreated] = useState(false);
  const [rejection, setRejection] = useState<string>();

  useEffect(() => {
    if (created) {
      router.replace("/c/" + encodeURIComponent(initialCollection));
      return;
    }
    if (isLoading || isError || !collections?.length || uploads.length) return;
    let last: string | null = null;
    try { last = localStorage.getItem("docsense:ultima"); } catch { /* Puede estar deshabilitado. */ }
    const collection = collections.find(({ name }) => name === last) ?? collections[0];
    router.replace("/c/" + encodeURIComponent(collection.name));
  }, [collections, created, isError, isLoading, router, uploads.length]);

  if (isError || config.isError) {
    return <ErrorBanner message={textos.errores.imprevisto} onRetry={() => void (isError ? refetch() : config.refetch())} />;
  }
  if (isLoading || !collections || !config.data || (collections.length > 0 && !uploads.length)) {
    return <Skeleton className="min-h-48 w-full" />;
  }
  const { demo, max_files: maxFiles } = config.data;
  return (
    <main className="flex min-h-dvh min-w-0 flex-col bg-bg text-ink">
      <WorkspaceHeader collections={collections} current={null} demo={demo} />
      <div className="m-auto w-full max-w-lg px-4 py-8">
        <EmptyState icon={FileText} title={textos.workspace.bienvenida} body={textos.workspace.descripcion} />
        <UploadDropzone disabled={demo || pending > 0} maxFiles={maxFiles} onReject={setRejection}
          onFiles={async (files) => {
            setRejection(undefined);
            setCreated(await upload(files));
          }} />
        {demo && <p className="mt-2 text-ui text-ink-2">{textos.demo.subidaDeshabilitada}</p>}
        {rejection && <ErrorBanner message={mensajeDeError(rejection)} />}
        {uploads.length > 0 && (
          <ul className="mt-3 space-y-2 text-ui" aria-live="polite">
            {uploads.map(({ id, name, status, errorCode, pct }) => (
              <li key={id} className="break-words rounded-card border border-line bg-surface p-3">
                <p className="font-medium">{name}</p>
                {status === "subiendo" && textos.subida.subiendo(pct)}
                {status === "indexando" && textos.subida.archivoIndexando}
                {status === "listo" && textos.subida.archivoListo}
                {status === "error" && <p role="alert" className="text-danger">{mensajeDeError(errorCode ?? "imprevisto")}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
