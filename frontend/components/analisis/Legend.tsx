"use client";

import type { AnalyticsTopic } from "@/lib/api/types";
import { colorDeTema } from "@/lib/graficos/colores";
import { textos } from "@/lib/textos";

export function Legend({ temas, activos, onCambiar }: {
  temas: AnalyticsTopic[];
  activos: ReadonlySet<number>;
  onCambiar: (activos: Set<number>) => void;
}) {
  const groups = temas.filter(({ color_slot }) => color_slot !== null).map((topic) => ({
    key: String(topic.id),
    label: topic.label,
    slot: topic.color_slot,
    ids: [topic.id],
  }));
  const otherIds = temas.filter(({ color_slot }) => color_slot === null).map(({ id }) => id);
  if (otherIds.length) {
    groups.push({ key: "others", label: textos.analisis.otros, slot: null, ids: otherIds });
  }

  return (
    <div className="flex flex-wrap gap-2">
      {groups.map(({ key, label, slot, ids }) => {
        const pressed = ids.every((id) => activos.has(id));
        const disabled = pressed && activos.size === ids.length;

        function toggle() {
          if (disabled) return;
          const next = new Set(activos);
          for (const id of ids) {
            if (pressed) next.delete(id);
            else next.add(id);
          }
          onCambiar(next);
        }

        return (
          <button
            key={key}
            type="button"
            aria-pressed={pressed}
            aria-disabled={disabled || undefined}
            onClick={toggle}
            className="inline-flex min-h-11 min-w-11 items-center gap-2 rounded-full border border-line-strong bg-surface px-3 text-ui text-ink aria-pressed:bg-side aria-pressed:font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <span
              aria-hidden="true"
              className={slot === null ? "size-3 shrink-0 rounded-full border-2" : "size-3 shrink-0 rounded-full"}
              style={{
                backgroundColor: colorDeTema(slot, "relleno"),
                borderColor: slot === null ? colorDeTema(slot, "anillo") : undefined,
              }}
            />
            {label}
          </button>
        );
      })}
    </div>
  );
}
