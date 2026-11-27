"use client";

import type { ChatResponse, Citation } from "@/lib/api/types";
import { splitMarkers } from "@/lib/marcadores";
import { textos } from "@/lib/textos";
import { CitationChip } from "./CitationChip";

type AnswerBlockProps = {
  response: ChatResponse;
  activeCite?: number;
  onCite: (citation: Citation, el: HTMLElement) => void;
};

export function AnswerBlock({ response, activeCite, onCite }: AnswerBlockProps) {
  const citations = new Map(
    response.abstained ? [] : response.citations.map((citation) => [citation.n, citation] as const),
  );
  const used = new Map<number, Citation>();
  const answer = splitMarkers(response.answer).map((part, index) => {
    if (part.type === "text") return part.value;

    const citation = citations.get(part.n);
    if (!citation) return null;

    used.set(part.n, citation);
    return (
      <CitationChip
        key={index}
        citation={citation}
        active={part.n === activeCite}
        onClick={(el) => onCite(citation, el)}
      />
    );
  });

  return (
    <div className="min-w-0">
      <p className="whitespace-pre-wrap break-words text-[1rem] leading-[1.6] text-ink-2 md:text-body">
        {answer}
      </p>
      {used.size > 0 && (
        <div className="mt-3">
          <h3 className="mb-2 text-ui font-semibold text-ink">{textos.chat.fuentes}</h3>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from(used.values(), (citation) => (
              <li key={citation.n} className={`min-w-0 break-words rounded-panel border p-3 text-xs ${citation.n === activeCite ? "border-hl-ink bg-hl-soft text-hl-ink" : "border-line bg-surface text-ink"}`}>
                <p className="font-medium">
                  {textos.chat.ariaCita(citation.n, citation.doc_title, citation.page)}
                </p>
                <p className="mt-1 line-clamp-2 text-ink-2">{citation.quote}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
