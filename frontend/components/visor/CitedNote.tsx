import { textos } from "@/lib/textos";

export function CitedNote({ n, quote }: { n: number; quote: string }) {
  return (
    <aside className="mb-2 w-fit max-w-full break-words rounded-card border border-line bg-surface px-3 py-2 text-xs text-ink shadow-sm">
      <p className="font-semibold">{textos.visor.citadoEn(n)}</p>
      <blockquote className="text-ink-2">{quote}</blockquote>
    </aside>
  );
}
