"use client";

import { useState, type ReactNode } from "react";
import { textos } from "@/lib/textos";

export function DataTableToggle({ titulo, grafico, tabla }: { titulo: string; grafico: ReactNode; tabla: ReactNode }) {
  const [showTable, setShowTable] = useState(false);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-title font-semibold text-ink">{titulo}</h2>
        <button
          type="button"
          aria-pressed={showTable}
          onClick={() => setShowTable((current) => !current)}
          className="min-h-11 min-w-11 rounded-control border border-line-strong bg-surface px-3 text-ui text-ink aria-pressed:bg-side focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          {showTable ? textos.analisis.verGrafico : textos.analisis.verTabla}
        </button>
      </div>
      {showTable ? tabla : grafico}
    </section>
  );
}
