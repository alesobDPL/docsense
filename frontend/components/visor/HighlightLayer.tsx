import type { Highlight } from "@/lib/api/types";
import { scaleRects } from "@/lib/highlight";

export function HighlightLayer({ highlight, renderedWidth }: { highlight: Highlight; renderedWidth: number }) {
  return (
    <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
      {scaleRects(highlight, renderedWidth).map((rect, index) => (
        <div key={index} className="absolute bg-hl mix-blend-multiply" style={rect} />
      ))}
    </div>
  );
}
