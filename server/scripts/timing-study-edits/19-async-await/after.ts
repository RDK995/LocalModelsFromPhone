declare function lookup(id: number): Promise<{ name: string }>;

export async function readName(id: number): Promise<string> {
  const u = await lookup(id);
  return u.name;
}
