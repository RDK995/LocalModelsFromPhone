export function process(values: string[]): string[] {
  const out: string[] = [];
  for (const v of values) {
    out.push(v.trim());
  }
  return out;
}
