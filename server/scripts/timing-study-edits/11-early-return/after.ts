export function firstWord(text: string): string {
  if (text.trim() === "") return "";
  const parts = text.trim().split(/\s+/);
  return parts[0]!;
}

export function wordCount(text: string): number {
  return text.trim() === "" ? 0 : text.trim().split(/\s+/).length;
}
