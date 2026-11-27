"use client";

import { PanelLeft } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChatThread } from "@/components/chat/ChatThread";
import { Composer } from "@/components/chat/Composer";
import { SuggestedQuestions } from "@/components/chat/SuggestedQuestions";
import { ErrorBanner } from "@/components/comun/ErrorBanner";
import { Skeleton } from "@/components/comun/Skeleton";
import { SourcesSidebar } from "@/components/fuentes/SourcesSidebar";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { fileUrl } from "@/lib/api/client";
import { useChat, useCollections, useConfig, useDocs } from "@/lib/api/hooks";
import { textos } from "@/lib/textos";
import { useCitaUrl } from "@/lib/useCitaUrl";
import { MobileTabs } from "./MobileTabs";
import { WorkspaceHeader } from "./WorkspaceHeader";
import { useUploads } from "./useUploads";
import { useViewport } from "./useViewport";

const PdfViewer = dynamic(() => import("@/components/visor/PdfViewer").then((m) => m.PdfViewer), {
  ssr: false, loading: () => <Skeleton className="h-full min-h-48 w-full" />,
});

export function Workspace({ coleccion }: { coleccion: string }) {
  const config = useConfig();
  const collections = useCollections();
  const documents = useDocs(coleccion);
  const chat = useChat(coleccion);
  const url = useCitaUrl();
  const viewport = useViewport();
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const chip = useRef<HTMLElement | null>(null);
  const { uploads, upload, pending } = useUploads(coleccion, config.data?.max_files ?? 0);
  const docs = documents.data ?? [];
  const demo = config.data?.demo ?? false;

  useEffect(() => {
    try { localStorage.setItem("docsense:ultima", coleccion); } catch { /* El almacenamiento es opcional. */ }
  }, [coleccion]);

  useEffect(() => {
    if (!url.doc && chip.current) {
      if (chip.current.isConnected) chip.current.focus();
      chip.current = null;
    }
  }, [url.doc]);

  const loading = <Skeleton className="min-h-48 w-full" />;
  if (collections.isLoading) return loading;
  if (demo && collections.data && !collections.isError &&
      !collections.data.some(({ name }) => name === coleccion)) {
    const first = collections.data[0];
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-2 bg-bg px-4 text-center text-ink">
        <p role="alert" className="text-title font-semibold">{textos.workspace.coleccionInexistente}</p>
        <Link href={first ? "/c/" + encodeURIComponent(first.name) : "/"}
          className="inline-flex min-h-11 min-w-11 max-w-full items-center break-all rounded-control px-3 underline focus-visible:ring-2 focus-visible:ring-focus">
          {first ? textos.workspace.abrirColeccion(first.name) : textos.workspace.volverAlInicio}
        </Link>
      </main>
    );
  }

  const failed = [config, collections, documents].find((query) => query.isError);
  if (failed) return <ErrorBanner message={textos.errores.imprevisto} onRetry={() => void failed.refetch()} />;
  if (!config.data || !documents.data || !collections.data) return loading;

  const matchesCitation = (citation: { doc_id: string; n: number }) =>
    citation.doc_id === url.doc && citation.n === url.cita;
  const response = chat.messages.findLast((message) =>
    message.role === "assistant" && message.response?.citations.some(matchesCitation),
  )?.response;
  const viewer = url.doc && (
    <PdfViewer fileUrl={fileUrl(coleccion, url.doc)} page={url.page ?? 1}
      citation={response?.citations.find(matchesCitation)}
      hasFile={docs.find((item) => item.doc_id === url.doc)?.has_file ?? false}
      onPageChange={url.setPage} onClose={url.close}
      onReupload={() => {
        chip.current = null;
        url.close();
        setSourcesOpen(true);
      }}
    />
  );
  const sources = (
    <div className="min-h-0 min-w-0 overflow-y-auto bg-side [&>aside]:min-h-full">
      <SourcesSidebar docs={docs} openDocId={url.doc} uploads={uploads} demo={demo} maxFiles={config.data.max_files} onUpload={upload}
        onOpenDoc={(id) => {
          chip.current = null;
          setSourcesOpen(false);
          url.openDoc(id);
        }} />
    </div>
  );
  const questions = demo ? [...textos.demo.sugeridas] :
    textos.chat.preguntasDesdeTitulos(docs.map((item) => item.doc_title)).map((text) => ({ text }));
  const conversation = (
    <section aria-label={textos.workspace.chat} className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-surface">
      {!demo && docs.length === 0 && pending === 0 && (
        <p className="px-5 pt-3 text-ui text-ink-2">{textos.workspace.invitarASubir}</p>
      )}
      <ChatThread messages={chat.messages} pending={chat.pending} docsCount={docs.length} error={chat.error}
        demo={demo} activeCite={url.cita} onRetry={chat.retry}
        onCite={(citation, element) => {
          chip.current = element;
          url.open(citation);
        }} />
      {chat.messages.length === 0 && !chat.pending && (
        <fieldset disabled={pending > 0} className="min-w-0">
          <SuggestedQuestions questions={questions} onPick={({ text, id }) => id ? chat.send(text, id) : chat.send(text)} />
        </fieldset>
      )}
      {viewport === "escritorio" && !viewer && (
        <p className="px-5 pt-3 text-ui text-ink-2">{textos.workspace.visorCerrado}</p>
      )}
      {pending > 0 && <p role="status" className="px-5 pt-3 text-ui text-ink-2">{textos.subida.indexando(pending)}</p>}
      <Composer disabled={chat.pending || pending > 0} onSend={chat.send} />
    </section>
  );
  const sourcesButton = (
    <button type="button" aria-expanded={sourcesOpen}
      aria-label={sourcesOpen ? textos.workspace.ocultarFuentes : textos.workspace.mostrarFuentes}
      onClick={() => setSourcesOpen(!sourcesOpen)}
      className="flex min-h-11 min-w-11 items-center gap-2 rounded-control px-3 text-ui focus-visible:ring-2 focus-visible:ring-focus">
      <PanelLeft aria-hidden="true" className="size-4" />{textos.fuentes.titulo}
    </button>
  );

  return (
    <main className="flex h-dvh min-w-0 flex-col overflow-hidden bg-bg text-ink">
      <WorkspaceHeader collections={collections.data} current={coleccion} demo={demo} />
      {viewport === "movil" ? (
        <MobileTabs chat={conversation} viewer={viewer} sourcesOpen={sourcesOpen}
          onShowSources={() => setSourcesOpen(true)} onClose={url.close}
          sources={(
            <Sheet open={sourcesOpen} onOpenChange={setSourcesOpen}>
              <SheetTrigger asChild>{sourcesButton}</SheetTrigger>
              <SheetContent side="left" aria-describedby={undefined} className="bg-side px-0 pb-0">
                <SheetTitle className="sr-only">{textos.fuentes.titulo}</SheetTitle>
                {sources}
              </SheetContent>
            </Sheet>
          )} />
      ) : (
        <>
          {viewport === "tableta" && <div className="border-b border-line bg-surface">{sourcesButton}</div>}
          <div className="grid min-h-0 flex-1" style={{ gridTemplateColumns: [
            (viewport === "escritorio" || sourcesOpen) && "212px", "minmax(0, 1fr)",
            viewport === "escritorio" && viewer && "380px",
          ].filter(Boolean).join(" ") }}>
            {(viewport === "escritorio" || sourcesOpen) && sources}
            {conversation}
            {viewport === "escritorio" ? viewer : (
              <Sheet open={Boolean(viewer)} onOpenChange={(open) => { if (!open) url.close(); }}>
                <SheetContent side="right" hideClose aria-describedby={undefined}
                  onEscapeKeyDown={(event) => event.stopPropagation()}
                  onCloseAutoFocus={(event) => event.preventDefault()}
                  className="flex flex-col p-0 [&>section]:flex-1">
                  <SheetTitle className="sr-only">{textos.visor.titulo}</SheetTitle>
                  {viewer}
                </SheetContent>
              </Sheet>
            )}
          </div>
        </>
      )}
    </main>
  );
}
