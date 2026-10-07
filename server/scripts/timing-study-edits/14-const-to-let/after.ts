export function invoice(amount: number, tax: number): number {
  let total = amount;
  total += tax;
  return total;
}

export function discount(amount: number): number {
  return amount * 0.9;
}
