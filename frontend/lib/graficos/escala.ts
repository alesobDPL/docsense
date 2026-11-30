export function escalaLineal([start, end]: [number, number], [low, high]: [number, number]): (v: number) => number {
  if (start === end) return () => (low + high) / 2;
  return (v) => low + (v - start) / (end - start) * (high - low);
}

export function extension(values: number[]): [number, number] {
  if (!values.length) return [0, 1];
  let min = values[0];
  let max = values[0];
  for (const value of values) {
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  return [min, max];
}
