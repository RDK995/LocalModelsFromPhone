// FR243 (3): the server's known fixes for an off-limits block, as ONE ordered list of named repairs. Each wraps code the server
// already has (FR162/FR240 tsconfig merges, FR241's server files commit, FR223's fixed rules, FR239 (2)'s matcher message drop);
// a later repair is added by appending to KNOWN_REPAIRS. A repair only changes files; the job runner commits what it names,
// keeps the locked red test's stored content in step, runs the same check again and records one off_limits_repair event.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { BlockDecision } from "./offLimits";
import { setTsconfigDom, setTsconfigForReact, typecheckAsksForDom } from "./reactTsconfig";
import { dropMatcherMessages, testStartLines, widenContainerText } from "./redRules";

export interface RepairContext {
  worktree: string;
  /** The blocked check run's output. */
  output: string;
  /** The task's locked red test (project-relative), when it has one. */
  lockedRedTest?: string;
  /** Files the server wrote for this task (set-up, preload, kit, FR241 files). */
  serverFiles: readonly string[];
  /** Project-relative paths with uncommitted changes in the worktree. */
  changedFiles: readonly string[];
  /** The task's files (empty for the job's final checks). */
  taskFiles: readonly string[];
  /** FR242 (4): a screen kit project has its tsconfig set up already. */
  screenKit: boolean;
  /** FR247 (2): the job's protected (locked) tests, project-relative. Optional: a repair that needs it does not apply without it. */
  protectedTests?: readonly string[];
  /** FR247 (2): the texts the job's approved scenarios require on the page (scenarioTextsOf). */
  scenarioTexts?: readonly string[];
  /**
   * FR249 (2): when the locked red test was locked over an earlier task's protected test at the same path, that earlier (committed)
   * content. Only its test blocks may be widened in the locked red test; without it the locked red test is never widened.
   */
  lockedRedBase?: string;
}

export type RepairRun =
  | { outcome: "unchanged" }
  | {
      outcome: "changed";
      /** Files to commit the way the server commits its own changes. */
      commit?: string[];
      /** The locked red test's new content, when the repair rewrote it. */
      lockedTestContent?: string;
    };

export interface KnownRepair {
  name: string;
  applies(file: string, decision: BlockDecision, ctx: RepairContext): boolean;
  run(file: string, decision: BlockDecision, ctx: RepairContext): Promise<RepairRun>;
}

const textsFor = (file: string, decision: BlockDecision): string => decision.pointers.filter((p) => p.file === file).map((p) => p.text).join("\n");
const typeErrorIn = (file: string, decision: BlockDecision): boolean => decision.pointers.some((p) => p.file === file && p.kind === "type");

const SCENARIO_TEXT_STEPS = [/^the page has an element "[^"]*" with the text "([^"]*)"$/, /^I click the button with the text "([^"]*)"$/];

/** FR247 (2): the X in the approved steps `the page has an element "..." with the text "X"` and `I click the button with the text "X"`. */
export function scenarioTextsOf(steps: readonly { text: string }[]): string[] {
  const texts = steps.map((step) => SCENARIO_TEXT_STEPS.map((re) => re.exec(step.text.trim())?.[1]).find((t) => t !== undefined)).filter((t): t is string => t !== undefined && t !== "");
  return [...new Set(texts)];
}

export interface TextFailure {
  line: number;
  expected: string;
  received: string;
}

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The toBe / toEqual failures of `file` in a bun test run's output, each with the line of the check and the two strings; null when any
 * failure of the run is not such a failure of that file (a failure that is not shaped like this one is not this repair's).
 */
function textFailuresIn(output: string, file: string): TextFailure[] | null {
  const lines = output.replace(/\u001b\[[0-9;]*m/g, "").split("\n").map((l) => l.replace(/\r$/, ""));
  const failed = lines.filter((l) => l.startsWith("(fail)")).length;
  const at = new RegExp(`^\\s*at\\s+.*?${escapeRegExp(file)}:(\\d+):\\d+\\)?\\s*$`);
  const found: TextFailure[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/^error:\s*expect\(received\)\.(?:toBe|toEqual)\(expected\)\s*$/.test(lines[i].trim())) continue;
    let expected: unknown;
    let received: unknown;
    let line = 0;
    for (let j = i + 1; j < lines.length && !/^error:/.test(lines[j].trim()) && !lines[j].startsWith("(fail)"); j++) {
      const given = /^(Expected|Received):\s*(.*)$/.exec(lines[j].trim());
      if (given) {
        try {
          if (given[1] === "Expected") expected = JSON.parse(given[2]);
          else received = JSON.parse(given[2]);
        } catch {
          return null;
        }
      }
      const where = at.exec(lines[j]);
      if (where) line = Number(where[1]);
    }
    if (line === 0) continue; // another file's failure
    if (typeof expected !== "string" || typeof received !== "string") return null;
    found.push({ line, expected, received });
  }
  return found.length > 0 && found.length === failed ? found : null;
}

/**
 * FR249 (2): the line ranges (1-based, inclusive) of the test blocks of `source` that are byte-for-byte a test block of the earlier
 * content `base` (blocks found with testStartLines: a block runs from its start line to the next start, trailing blank lines left out).
 */
export function earlierBlockRanges(source: string, base: string): Array<[number, number]> {
  const blocksOf = (text: string): string[][] => {
    const lines = text.split("\n");
    const starts = testStartLines(text);
    return starts.map((s, i) => {
      const block = lines.slice(s - 1, i + 1 < starts.length ? starts[i + 1] - 1 : lines.length);
      let end = block.length;
      for (; end > 1 && block[end - 1].trim() === ""; end--);
      return block.slice(0, end);
    });
  };
  const earlier = blocksOf(base);
  const lines = source.split("\n");
  const ranges: Array<[number, number]> = [];
  for (const s of testStartLines(source)) {
    const match = earlier.find((block) => block.every((text, i) => lines[s - 1 + i] === text));
    if (match) ranges.push([s, s + match.length - 1]);
  }
  return ranges;
}

/** The container-text failures of `file` this repair may fix, or null. */
export function fixableTextFailures(file: string, decision: BlockDecision, ctx: RepairContext, source: string): TextFailure[] | null {
  if (!ctx.protectedTests?.includes(file) || !ctx.scenarioTexts?.length) return null;
  // FR249 (2): in the task's own locked red test only an earlier task's test block may be widened, so every failure must be in one
  const earlier = file === ctx.lockedRedTest ? (ctx.lockedRedBase === undefined ? null : earlierBlockRanges(source, ctx.lockedRedBase)) : undefined;
  if (earlier === null) return null;
  const mine = decision.pointers.filter((p) => p.file === file);
  if (mine.length === 0 || mine.some((p) => p.kind !== "assertion")) return null;
  const failures = textFailuresIn(ctx.output, file);
  if (failures === null) return null;
  const changes = widenContainerText(source).changes;
  for (const f of failures) {
    if (earlier && !earlier.some(([from, to]) => from <= f.line && f.line <= to)) return null;
    if (!changes.some((c) => c.line <= f.line && f.line <= c.endLine)) return null;
    if (!f.received.includes(f.expected)) return null;
    const extra = f.received.replace(f.expected, "").trim();
    if (extra === "" || !ctx.scenarioTexts.includes(extra)) return null;
  }
  return failures;
}

export const KNOWN_REPAIRS: readonly KnownRepair[] = [
  {
    // FR162 (2) / FR240: the React settings merge (jsx "react-jsx", "DOM" in lib) for a tsconfig.json error in a React task.
    name: "react-tsconfig-settings",
    applies: (file, decision, ctx) =>
      file === "tsconfig.json" && !ctx.screenKit && (ctx.taskFiles.some((f) => f.endsWith(".tsx")) || /\bjsx\b/i.test(textsFor(file, decision))),
    run: async (_file, _decision, ctx) => (setTsconfigForReact(ctx.worktree).kind === "set" ? { outcome: "changed", commit: ["tsconfig.json"] } : { outcome: "unchanged" }),
  },
  {
    // FR240 (1), (2): the DOM lib path, when the blocked run asks for the browser types.
    name: "tsconfig-dom-lib",
    applies: (file, _decision, ctx) => !ctx.screenKit && typecheckAsksForDom(ctx.output) && (file === "tsconfig.json" || file === ctx.lockedRedTest || ctx.serverFiles.includes(file)),
    run: async (_file, _decision, ctx) => (setTsconfigDom(ctx.worktree).kind === "set" ? { outcome: "changed", commit: ["tsconfig.json"] } : { outcome: "unchanged" }),
  },
  {
    // FR241: a file the server wrote itself that is still uncommitted is committed the way the server commits its own files.
    name: "server-files-commit",
    applies: (file, _decision, ctx) => ctx.serverFiles.includes(file) && ctx.changedFiles.includes(file),
    run: async (file) => ({ outcome: "changed", commit: [file] }),
  },
  {
    // FR223: the four fixed dispute rules prove a locked test can never pass; none of them yields a deterministic test fix
    // (each sends the test back to red through FR223's dispute, left as today), so this entry never applies.
    name: "fr223-fixed-rules",
    applies: () => false,
    run: async () => ({ outcome: "unchanged" }),
  },
  {
    // FR239 (2) / M63zzzzzw: the extra string message argument of a one-argument matcher in the locked red test is dropped.
    name: "matcher-message-dropped",
    applies: (file, decision, ctx) => {
      if (ctx.lockedRedTest === undefined || file !== ctx.lockedRedTest || !typeErrorIn(file, decision)) return false;
      const path = join(ctx.worktree, file);
      return existsSync(path) && dropMatcherMessages(readFileSync(path, "utf-8")).changes.length > 0;
    },
    run: async (file, _decision, ctx) => {
      const path = join(ctx.worktree, file);
      const dropped = dropMatcherMessages(readFileSync(path, "utf-8"));
      if (dropped.changes.length === 0) return { outcome: "unchanged" };
      writeFileSync(path, dropped.source);
      return { outcome: "changed", lockedTestContent: dropped.source };
    },
  },
  {
    // FR247 (2) / M63zzzzzzj: an earlier job's locked test checks a container's whole text exactly; a later planned button now sits in
    // it and its text is the only extra text. Every widenable check in a test that holds a failing line goes to "contains" (widenContainerText's own rewrite of them).
    name: "container-text-widened",
    applies: (file, decision, ctx) => {
      const path = join(ctx.worktree, file);
      return existsSync(path) && fixableTextFailures(file, decision, ctx, readFileSync(path, "utf-8")) !== null;
    },
    run: async (file, decision, ctx) => {
      const path = join(ctx.worktree, file);
      const source = readFileSync(path, "utf-8");
      const failures = fixableTextFailures(file, decision, ctx, source);
      if (failures === null) return { outcome: "unchanged" };
      const widened = widenContainerText(source);
      const was = source.split("\n");
      const now = widened.source.split("\n");
      // every widenable check in a test (it / test block) that holds a failing line: bun stops a test at its first failing check
      const starts = testStartLines(source);
      const blockOf = (line: number): number => starts.filter((s) => s <= line).pop() ?? 0;
      const failing = new Set(failures.map((f) => blockOf(f.line)));
      // FR249 (2): in the task's own locked red test, only checks inside an earlier task's test block; its own tests stay byte-for-byte
      const shared = file === ctx.lockedRedTest;
      const earlier = shared && ctx.lockedRedBase !== undefined ? earlierBlockRanges(source, ctx.lockedRedBase) : [];
      const inEarlier = (c: { line: number; endLine: number }): boolean => earlier.some(([from, to]) => from <= c.line && c.endLine <= to);
      const wanted = widened.changes.filter((c) => failing.has(blockOf(c.line)) && (!shared || inEarlier(c)));
      const out = was.map((text, i) => (wanted.some((c) => c.line <= i + 1 && i + 1 <= c.endLine) ? now[i] : text));
      const rewritten = out.join("\n");
      if (rewritten === source) return { outcome: "unchanged" };
      writeFileSync(path, rewritten);
      // the locked red test is not committed here (its own new tests are committed with the task); its stored content follows it
      return shared ? { outcome: "changed", lockedTestContent: rewritten } : { outcome: "changed", commit: [file] };
    },
  },
];
