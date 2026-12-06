interface Person {
  name: string;
  age: number;
}

export function names(people: Person[]): string[] {
  const out: string[] = [];
  for (const p of people) {
    out.push(p.name);
  }
  return out;
}
