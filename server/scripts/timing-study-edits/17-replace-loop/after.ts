interface Person {
  name: string;
  age: number;
}

export function names(people: Person[]): string[] {
  return people.map((p) => p.name);
}
