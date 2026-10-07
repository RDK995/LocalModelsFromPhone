export function sum(items: number[]): number {
  let total = 0;
  for (let i = 0; i <= items.length; i++) {
    total += items[i]!;
  }
  return total;
}

export function mean(items: number[]): number {
  return items.length === 0 ? 0 : sum(items) / items.length;
}
