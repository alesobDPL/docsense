"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Citation } from "@/lib/api/types";
import { textos } from "@/lib/textos";

type CitationChipProps = {
  citation: Citation;
  active: boolean;
  onClick: (el: HTMLElement) => void;
};

export function CitationChip({ citation, active, onClick }: CitationChipProps) {
  const label = textos.chat.ariaCita(citation.n, citation.doc_title, citation.page);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          onClick={(event) => onClick(event.currentTarget)}
          className={`mx-1 inline-grid min-h-11 min-w-11 place-items-center rounded-full border px-2 align-middle font-mono text-xs font-medium tabular-nums focus-visible:ring-2 focus-visible:ring-focus ${active ? "border-hl-ink bg-hl-soft text-hl-ink" : "border-muted bg-side text-ink-2"}`}
        >
          {citation.n}
        </button>
      </TooltipTrigger>
      <TooltipContent>
        <p className="font-medium">{label}</p>
        <p className="mt-1 text-ink-2">{citation.quote}</p>
      </TooltipContent>
    </Tooltip>
  );
}
