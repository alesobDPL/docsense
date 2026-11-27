export function splitMarkers(
  answer: string,
): Array<{ type: "text"; value: string } | { type: "cite"; n: number }> {
  const parts: Array<{ type: "text"; value: string } | { type: "cite"; n: number }> = [];
  let cursor = 0;

  for (const match of answer.matchAll(/\[(\d+)\]/g)) {
    if (match.index > cursor) {
      parts.push({ type: "text", value: answer.slice(cursor, match.index) });
    }
    parts.push({ type: "cite", n: Number(match[1]) });
    cursor = match.index + match[0].length;
  }

  if (cursor < answer.length) {
    parts.push({ type: "text", value: answer.slice(cursor) });
  }
  return parts;
}