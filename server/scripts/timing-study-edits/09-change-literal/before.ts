export const MAX_PAGE_SIZE = 50;

export function clampPage(size: number): number {
  if (size < 1) return 1;
  if (size > MAX_PAGE_SIZE) return MAX_PAGE_SIZE;
  return size;
}
