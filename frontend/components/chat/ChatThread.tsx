"use client";

import { MessageSquare } from "lucide-react";
import { useEffect, useRef } from "react";
import { EmptyState } from "@/components/comun/EmptyState";
import { ErrorBanner } from "@/components/comun/ErrorBanner";
import { Skeleton } from "@/components/comun/Skeleton";
import type { ApiError } from "@/lib/api/errores";
import type { ChatMessage, Citation } from "@/lib/api/types";
import { textos } from "@/lib/textos";
import { AnswerBlock } from "./AnswerBlock";

type ChatThreadProps = {
  messages: ChatMessage[];
  pending: boolean;
  docsCount: number;
  error: ApiError | null;
  demo: boolean;
  activeCite?: number;
  onRetry: () => void;
  onCite: (citation: Citation, el: HTMLElement) => void;
};

export function ChatThread({
  messages, pending, docsCount, error, activeCite, onRetry, onCite,
}: ChatThreadProps) {
  const threadRef = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const lastId = messages.at(-1)?.id;
  const previousLastId = useRef(lastId);
  const lastAssistant = messages.findLast((message) => message.role === "assistant");

  useEffect(() => {
    const thread = threadRef.current;
    if (thread && atBottom.current && lastId !== undefined && lastId !== previousLastId.current) {
      thread.scrollTop = thread.scrollHeight;
    }
    previousLastId.current = lastId;
  }, [lastId]);

  const errorMessage = error && (
    Object.hasOwn(textos.errores, error.code)
      ? textos.errores[error.code as keyof typeof textos.errores]
      : textos.errores.imprevisto
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface">
      {errorMessage && (
        <div className="px-4 pt-4 md:px-6">
          <ErrorBanner message={errorMessage} onRetry={onRetry} />
        </div>
      )}
      <div
        ref={threadRef}
        aria-live="polite"
        onScroll={(event) => {
          const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
          atBottom.current = scrollHeight - scrollTop - clientHeight <= 4;
        }}
        className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-6 motion-safe:scroll-smooth md:px-6"
      >
        {messages.length === 0 && !pending && (
          <EmptyState icon={MessageSquare} title={textos.chat.tituloVacio} body="" />
        )}
        {messages.map((message) => {
          if (message.role === "user") {
            return (
              <p key={message.id} className="ml-auto w-fit max-w-[80%] whitespace-pre-wrap break-words rounded-panel bg-ink px-4 py-2 text-ui text-bg">
                {message.text}
              </p>
            );
          }
          if (message === lastAssistant && message.response?.intent === "demo_free_question") {
            return <p key={message.id} className="text-body text-ink-2">{textos.demo.preguntaLibre}</p>;
          }
          return message.response ? (
            <AnswerBlock key={message.id} response={message.response} activeCite={activeCite} onCite={onCite} />
          ) : (
            <p key={message.id} className="whitespace-pre-wrap break-words text-body text-ink-2">{message.text}</p>
          );
        })}
        {pending && (
          <div className="space-y-2">
            <p className="text-ui text-ink-2">{textos.chat.buscando(docsCount)}</p>
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        )}
      </div>
    </div>
  );
}
