/**
 * Isolation of a locked red test (FR201 (1), (5)): reads the names of the tests that failed from bun test output
 * and runs one named test alone in a tree, so a caller can tell a test that fails only alongside the others from
 * one that fails by itself. Pure helpers plus one runner; nothing here is wired into the job loop.
 */

import { escapeRegex, run, words, type CheckRecord } from "./taskChecks";

/** At most this many failing tests are re-run alone per check. */
export const MAX_ISOLATION_NAMES = 3;

const ANSI = /\u001b\[[0-9;]*[A-Za-z]/g;

/** The names bun test printed as `(fail) <describe> > <name> [12.34ms]`, in first-seen order, without repeats. */
export function failingTestNames(output: string): string[] {
  const names: string[] = [];
  for (const raw of output.replace(ANSI, "").split(/\r?\n/)) {
    const m = /^\(fail\) (.+?)(?: \[[0-9.]+m?s\])?\s*$/.exec(raw);
    if (m && !names.includes(m[1]!)) names.push(m[1]!);
  }
  return names;
}

/**
 * The failing tests that could have been harmed by an earlier test in the same file: walks bun's `(pass)` / `(fail)`
 * lines in order and keeps the failing names that are not the first test result printed, in first-seen order,
 * without repeats. A test that ran first cannot have been broken by state another test left behind.
 * bun hides its `(pass)` lines in an AI-agent environment (e.g. CLAUDECODE set) but still prints ` N pass`; when it
 * counts more passes than it printed, the order is unknown and every failing name is a candidate.
 */
export function leakCandidates(output: string): string[] {
  const text = output.replace(ANSI, "");
  const names: string[] = [];
  let seenResult = false;
  let passLines = 0;
  for (const raw of text.split(/\r?\n/)) {
    const m = /^\((pass|fail)\) (.+?)(?: \[[0-9.]+m?s\])?\s*$/.exec(raw);
    if (!m) continue;
    if (m[1] === "pass") passLines += 1;
    if (m[1] === "fail" && seenResult && !names.includes(m[2]!)) names.push(m[2]!);
    seenResult = true;
  }
  const counted = /^\s*([0-9]+) pass\s*$/m.exec(text);
  if (counted && Number(counted[1]) > passLines) return failingTestNames(output);
  return names;
}

/**
 * The `-t` value selecting exactly one test. bun matches the pattern as a regex against the describe names and the
 * test name joined by single spaces, so " > " becomes " ", metacharacters are escaped, and both ends are anchored.
 */
export function isolationFilter(name: string): string {
  return `^${name.split(" > ").map(escapeRegex).join(" ")}$`;
}

export function isBunTestRunner(unitCommand: string): boolean {
  const w = words(unitCommand);
  return w[0] === "bun" && w[1] === "test";
}

export interface IsolatedResult {
  argv: string[];
  ok: boolean;
  exit_code: number | null;
  output: string;
  duration_ms: number;
}

/** Runs the unit command on one test file with the name filter, in `worktree`, without a shell. */
export async function runIsolated(input: { worktree: string; testFile: string; name: string; unitCommand: string; timeoutMs?: number }): Promise<IsolatedResult> {
  const base = words(input.unitCommand);
  const bare = (p: string) => p.replace(/^\.\//, "");
  const named = base.some((w) => bare(w) === bare(input.testFile));
  const argv = [...base, ...(named ? [] : [input.testFile]), "-t", isolationFilter(input.name)];
  const started = Date.now();
  const r = await run(argv, input.worktree, input.timeoutMs ?? 120_000);
  // bun exits non-zero when the filter matches nothing, but do not rely on it: a pass needs at least one passing test.
  const passed = /^\s*([0-9]+) pass\s*$/m.exec(r.output.replace(ANSI, ""));
  const ok = r.code === 0 && !r.timedOut && passed !== null && Number(passed[1]) > 0;
  return { argv, ok, exit_code: r.timedOut ? null : r.code, output: r.output, duration_ms: Date.now() - started };
}

/** The check record for one isolation run, in the shape runTaskChecks records. */
export function isolationCheckRecord(input: { task: number | null; result: IsolatedResult; at?: string }): CheckRecord {
  const { result } = input;
  return {
    at: input.at ?? new Date().toISOString(),
    task: input.task,
    check: "red",
    command: result.argv.join(" "),
    exit_status: result.exit_code ?? 1,
    output: result.ok ? "" : result.output,
  };
}
