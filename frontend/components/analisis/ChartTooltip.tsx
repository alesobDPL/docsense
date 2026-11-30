"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useViewport } from "@/components/workspace/useViewport";
import { textos } from "@/lib/textos";

type ChartTooltipProps = {
  abierto: boolean;
  fijado: boolean;
  ancla: { x: number; y: number } | null;
  children: ReactNode;
  onCerrar: () => void;
};

export function ChartTooltip({ abierto, fijado, ancla, children, onCerrar }: ChartTooltipProps) {
  const viewport = useViewport();
  const sheet = fijado && viewport === "movil";
  const contentId = useId();
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto || sheet) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented) onCerrar();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [abierto, sheet, onCerrar]);

  useEffect(() => {
    if (abierto && fijado && !sheet) dialog.current?.focus({ preventScroll: true });
  }, [abierto, fijado, sheet]);

  if (!abierto) return null;

  if (sheet) {
    return (
      <Sheet open onOpenChange={open => { if (!open) onCerrar(); }}>
        <SheetContent side="bottom" aria-describedby={undefined}>
          <SheetTitle asChild className="min-h-11 text-ui">
            <div>{children}</div>
          </SheetTitle>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <div
      ref={dialog}
      role={fijado ? "dialog" : "tooltip"}
      aria-labelledby={fijado ? contentId : undefined}
      tabIndex={fijado ? -1 : undefined}
      className={`absolute z-10 max-w-full rounded-control border border-line bg-surface p-2 text-ui text-ink shadow-pop ${fijado ? "focus-visible:outline-focus" : "pointer-events-none"}`}
      style={{
        left: ancla?.x ?? 0,
        top: ancla?.y ?? 0,
        transform: "translate(-50%, -100%)",
      }}
    >
      <div id={contentId}>{children}</div>
      {fijado && (
        <button type="button" className="min-h-11 rounded-control focus-visible:outline-focus" onClick={onCerrar}>
          {textos.app.cerrar}
        </button>
      )}
    </div>
  );
}

