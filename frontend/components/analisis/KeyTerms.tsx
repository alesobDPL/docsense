"use client";

import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AnalyticsTopic } from "@/lib/api/types";
import { colorDeTema } from "@/lib/graficos/colores";
import { escalaLineal } from "@/lib/graficos/escala";
import { textos } from "@/lib/textos";

const weightFormat = new Intl.NumberFormat("es", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const pillClass = "min-h-11 min-w-11 rounded-full border border-line-strong bg-surface px-3 text-ui text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";

export function KeyTerms({ temas }: { temas: AnalyticsTopic[] }) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = temas.find(({ id }) => id === selectedId) ?? temas[0];
  const others = temas.filter(({ color_slot }) => color_slot === null);
  const terms = selected?.terms.slice(0, 8) ?? [];
  const maxWeight = Math.max(0, ...terms.map(({ weight }) => weight));
  const scale = escalaLineal([0, maxWeight], [0, 100]);
  const barColor = colorDeTema(selected?.color_slot ?? null, "barra");

  return (
    <section className="space-y-3 rounded-card border border-line bg-surface p-4">
      <h2 className="text-title font-semibold text-ink">{textos.analisis.terminosClave}</h2>
      <div className="flex flex-wrap gap-2">
        {temas.filter(({ color_slot }) => color_slot !== null).map((topic) => (
          <button
            key={topic.id}
            type="button"
            aria-pressed={selected?.id === topic.id}
            onClick={() => setSelectedId(topic.id)}
            className={`${pillClass} aria-pressed:bg-side aria-pressed:font-semibold`}
          >
            {topic.label}
          </button>
        ))}
        {others.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger className={pillClass}>{textos.analisis.otros}</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuRadioGroup value={String(selected?.id)} onValueChange={(value) => setSelectedId(Number(value))}>
                {others.map((topic) => (
                  <DropdownMenuRadioItem key={topic.id} value={String(topic.id)}>
                    {topic.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {selected?.color_slot === null && <p className="text-ui font-semibold text-ink">{selected.label}</p>}
      <ul className="space-y-2">
        {terms.map(({ term, weight }) => (
          <li key={term} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 text-ui">
            <span className="break-words text-ink">{term}</span>
            <span className="h-2 rounded-full bg-grid">
              <span
                aria-hidden="true"
                className="block h-full rounded-full"
                style={{ width: `${maxWeight === 0 ? 0 : scale(weight)}%`, backgroundColor: barColor }}
              />
            </span>
            <span className="font-mono tabular-nums text-ink-2">{weightFormat.format(weight)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
