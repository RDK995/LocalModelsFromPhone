/**
 * FR205 (3): the test files bun test reported a failure in. bun prints a `<path>:` header line before each file's results,
 * then `(fail) <name> [1.2ms]` lines for the failing tests; a file that only passed has no `(fail)` line.
 */

const ANSI = /\u001b\[[0-9;]*[A-Za-z]/g;

/** The files with at least one `(fail)` line under their header, in first-seen order, without repeats. [] when none can be read. */
export function unitFailingFiles(output: string): string[] {
  const files: string[] = [];
  let current: string | null = null;
  for (const raw of output.replace(ANSI, "").split(/\r?\n/)) {
    const header = /^(\S.*\.[A-Za-z0-9]+):\s*$/.exec(raw);
    if (header) {
      current = header[1]!;
      continue;
    }
    if (/^\(fail\) /.test(raw) && current !== null && !files.includes(current)) files.push(current);
  }
  return files;
}
