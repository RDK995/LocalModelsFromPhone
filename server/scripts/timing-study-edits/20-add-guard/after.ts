export function divide(a: number, b: number): number {
  if (b === 0) throw new Error("division by zero");
  return a / b;
}

export function modulo(a: number, b: number): number {
  return a % b;
}
