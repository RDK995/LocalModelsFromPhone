export function parseConfig(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const [k, v] = line.split("=");
    if (k && v !== undefined) out[k.trim()] = v.trim();
  }
  return out;
}

export function load(text: string): number {
  return Object.keys(parseConfig(text)).length;
}
