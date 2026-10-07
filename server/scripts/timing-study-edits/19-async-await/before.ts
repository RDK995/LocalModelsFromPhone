declare function lookup(id: number): Promise<{ name: string }>;

export function readName(id: number): Promise<string> {
  return lookup(id).then((u) => u.name);
}
