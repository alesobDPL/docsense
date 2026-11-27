import { textos } from "@/lib/textos";

export function DemoBadge() {
  return (
    <span className="rounded-full bg-hl-soft px-2 py-1 text-xs font-medium text-hl-ink">
      {textos.demo.distintivo}
    </span>
  );
}
