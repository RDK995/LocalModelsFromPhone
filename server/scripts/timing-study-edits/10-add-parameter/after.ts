export function shout(text: string, suffix = "!"): string {
  return text.toUpperCase() + suffix;
}

export function whisper(text: string): string {
  return text.toLowerCase();
}
