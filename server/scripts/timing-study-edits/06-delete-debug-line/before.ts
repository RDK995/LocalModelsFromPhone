export function process(values: string[]): string[] {
  const out: string[] = [];
  for (const v of values) {
    console.log("processing", v);
    out.push(v.trim());
  }
  return out;
}
