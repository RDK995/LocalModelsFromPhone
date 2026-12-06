/**
 * The ordered checks for one finished task (FR69, component C16): lint, typecheck, the task's unit
 * tests, then the project's scenarios limited to the task's scenario names. Each runs in the job
 * worktree with a time limit; the first non-zero exit stops the run. Commands are the project's
 * (FR63) plus the task's own `unit_test_command`; they are split on spaces and run without a shell.
 * The planner wrote `unit_test_command`, so it must pass the allow-list (FR70), with every path argument
 * really inside the worktree (`checkCommandInWorktree`), or it is not run.
 * The red gate's `run` helper lives in files this task may not change, so this file has its own
 * small spawner with the same shape.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { needsDomTestPreload } from "./domTestPreload";
import { failingScenarios } from "./failingScenarios";
import { LANGUAGE_TOOLS, type AllowListLanguage } from "./allowList";
import type { ProjectCommands } from "./projects";
import { DEFAULT_GATE_TIMEOUT_MS } from "./redGate";
import type { PlannedTask } from "./taskPlan";
import { failureOutputForModel } from "./trimOutput";
import { checkCommandInWorktree } from "./workerActions";

export const CHECK_TIMEOUT_MS = DEFAULT_GATE_TIMEOUT_MS;

export type CheckName = "lint" | "typecheck" | "unit" | "scenarios" | "guard" | "fail_first" | "red" | "final_unit" | "final_scenarios" | "worker_command";

/** The exit status recorded for a command the allow-list refused (it was not run). */
export const REFUSED_EXIT_STATUS = 126;
export interface CheckRecord {
  at: string;
  /** The task's index; null for the final run after the last task. */
  task: number | null;
  check: CheckName;
  command: string;
  exit_status: number;
  /** Trimmed failure output; empty when the check passed. */
  output: string;
}

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const words = (command: string) => command.trim().split(/\s+/).filter((w) => w !== "");

/** The bare Python tools the allow-list offers (pytest, pyright, ...), derived from LANGUAGE_TOOLS.python. */
const BARE_PYTHON_TOOLS = new Set(LANGUAGE_TOOLS.python.filter((p) => p[0] !== "uv").map((p) => p[0]));

/**
 * The argv to run for the planner's `unit_test_command`: its words, with `uv run` put in front when the first
 * word is a bare Python tool and the project's own commands use `uv run` (the server's PATH has no pytest, so a
 * bare one exits 127 although `uv run pytest` passes). This is a runner fix, not a new allowance: the allow-list
 * (allowList.ts LANGUAGE_TOOLS, allowedUnitTestCommands) is unchanged, a plan may still name bare `pytest`, and it
 * is now run the way the project runs its tools.
 */
export function unitTestArgv(command: string, commands: ProjectCommands): string[] {
  const argv = words(command);
  const usesUvRun = [commands.unit, commands.lint, commands.typecheck, commands.scenarios].some((c) => {
    const w = typeof c === "string" ? words(c) : [];
    return w[0] === "uv" && w[1] === "run";
  });
  return usesUvRun && BARE_PYTHON_TOOLS.has(argv[0]) ? ["uv", "run", ...argv] : argv;
}

/**
 * The checks to run for a task, in order. Cucumber-js and behave both take `--name <regex>`. A blank `unit_test_command`
 * (a config-only task has none) runs the project's own unit command (M63zzy), not an empty argv.
 */
export function planChecks(commands: ProjectCommands, task: PlannedTask): Array<{ check: CheckName; argv: string[] }> {
  const unitCommand = task.unit_test_command.trim() === "" ? commands.unit : task.unit_test_command;
  const checks: Array<{ check: CheckName; argv: string[] }> = [
    { check: "lint", argv: words(commands.lint) },
    { check: "typecheck", argv: words(commands.typecheck) },
    { check: "unit", argv: unitTestArgv(unitCommand, commands) },
  ];
  if (task.scenarios.length > 0) {
    checks.push({ check: "scenarios", argv: [...words(commands.scenarios), ...task.scenarios.flatMap((n) => ["--name", `^${escapeRegex(n)}$`])] });
  }
  return checks;
}

/**
 * How many scenarios a scenarios run executed, read from the runner's summary: cucumber-js prints
 * "0 scenarios" or "2 scenarios (1 failed, 1 passed)"; behave prints "1 scenario passed, 0 failed, 0 skipped".
 * Returns null when no summary is recognised (the check is then left to the exit status alone).
 */
export function scenariosExecuted(output: string): number | null {
  const behave = /(\d+) scenarios? passed, (\d+) failed/.exec(output);
  if (behave) return Number(behave[1]) + Number(behave[2]);
  const cucumber = /^(\d+) scenarios?(?: \(([^)]*)\))?\s*$/m.exec(output);
  if (cucumber) {
    const skipped = /(\d+) (?:skipped|undefined|pending)/g;
    let notRun = 0;
    for (let m = skipped.exec(cucumber[2] ?? ""); m; m = skipped.exec(cucumber[2] ?? "")) notRun += Number(m[1]);
    return Number(cucumber[1]) - notRun;
  }
  return null;
}

/** After a timeout: how long the process group gets to stop on SIGTERM before SIGKILL. */
const KILL_GRACE_MS = 500;
/** After the SIGKILL: how long to keep reading output still buffered in the pipes before giving up on them. */
const PIPE_GRACE_MS = 500;

/** Reads a stream to its end into `chunks`; `cancel` lets the caller abandon the read. */
function collect(stream: ReadableStream<Uint8Array>, chunks: Uint8Array[]): { cancel: () => Promise<void>; done: Promise<void> } {
  const reader = stream.getReader();
  const done = (async () => {
    try {
      for (;;) {
        const { done: end, value } = await reader.read();
        if (end) return;
        if (value) chunks.push(value);
      }
    } catch {
      // cancelled after a timeout: keep what was read
    }
  })();
  return { cancel: () => reader.cancel().catch(() => {}), done };
}

const decode = (chunks: Uint8Array[]) => {
  const all = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const c of chunks) {
    all.set(c, at);
    at += c.length;
  }
  return new TextDecoder().decode(all);
};

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Signals the whole process group led by `pid`; false when no process of the group is left. */
function signalGroup(pid: number, signal: NodeJS.Signals | 0): boolean {
  try {
    process.kill(-pid, signal);
    return true;
  } catch {
    return false;
  }
}

/**
 * Runs `argv` in `cwd`. The command is started detached (setsid), so it leads its own process group
 * and every process it starts (e.g. the shell `bun run <script>` spawns, and that shell's children)
 * belongs to that group. At the time limit the whole group gets SIGTERM, then SIGKILL after a short
 * grace; the pipes are read for a short grace more and then abandoned (a descendant that left the
 * group could still hold them open), and the output collected so far is returned with `timedOut`.
 */
export async function run(argv: string[], cwd: string, timeoutMs: number): Promise<{ code: number; output: string; timedOut: boolean }> {
  let proc: ReturnType<typeof Bun.spawn>;
  try {
    proc = Bun.spawn(argv, { cwd, stdout: "pipe", stderr: "pipe", stdin: "ignore", detached: true });
  } catch (error) {
    return { code: 127, output: `Could not start "${argv.join(" ")}": ${error instanceof Error ? error.message : String(error)}`, timedOut: false };
  }
  const outChunks: Uint8Array[] = [];
  const errChunks: Uint8Array[] = [];
  const out = collect(proc.stdout as ReadableStream<Uint8Array>, outChunks);
  const err = collect(proc.stderr as ReadableStream<Uint8Array>, errChunks);
  const finished = Promise.all([out.done, err.done, proc.exited]).then(() => "finished" as const);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<"timeout">((resolve) => {
    timer = setTimeout(() => resolve("timeout"), timeoutMs);
  });
  const first = await Promise.race([finished, expired]);
  clearTimeout(timer);
  if (first === "finished") return { code: await proc.exited, output: decode(outChunks) + decode(errChunks), timedOut: false };

  const pid = proc.pid;
  if (!signalGroup(pid, "SIGTERM")) proc.kill("SIGTERM");
  const killAt = Date.now() + KILL_GRACE_MS;
  while (signalGroup(pid, 0) && Date.now() < killAt) await pause(25);
  signalGroup(pid, "SIGKILL");
  proc.kill("SIGKILL");
  await Promise.race([Promise.all([out.done, err.done]), pause(PIPE_GRACE_MS)]);
  await Promise.all([out.cancel(), err.cancel()]);
  const code = await Promise.race([proc.exited, pause(PIPE_GRACE_MS).then(() => 137)]);
  return { code, output: decode(outChunks) + decode(errChunks), timedOut: true };
}

const UNIT_TEST_FILE = /[._](?:test|spec)\.(?:ts|tsx|js|jsx|mts|cts|mjs|cjs)$/;

/** How many unit test files (bun's *.test.* / *_test.* / *.spec.* / *_spec.* names) the worktree holds, outside node_modules and .git; counting stops at `limit`. */
function countUnitTestFiles(worktree: string, limit: number): number {
  let count = 0;
  const walk = (relDir: string): void => {
    let entries;
    try {
      entries = readdirSync(join(worktree, relDir), { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (count >= limit) return;
      const rel = relDir === "" ? entry.name : `${relDir}/${entry.name}`;
      if (entry.isDirectory()) {
        if (entry.name !== "node_modules" && entry.name !== ".git") walk(rel);
      } else if (entry.isFile() && UNIT_TEST_FILE.test(entry.name)) count++;
    }
  };
  walk("");
  return count;
}

/** FR250 (3): true when the task's own test file draws a screen (imports react-dom or Testing Library) and the worktree holds more than one test file. */
function needsWholeSuiteRun(worktree: string, task: PlannedTask): boolean {
  const testFile = task.test_file;
  if (typeof testFile !== "string" || testFile === "") return false;
  try {
    const path = join(worktree, testFile);
    if (!existsSync(path) || !needsDomTestPreload(readFileSync(path, "utf-8"))) return false;
  } catch {
    return false;
  }
  return countUnitTestFiles(worktree, 2) > 1;
}

/** Runs the checks in order; every check that ran is passed to `record`; stops at the first failure. */
export async function runTaskChecks(
  input: { worktree: string; commands: ProjectCommands; language: AllowListLanguage; task: PlannedTask; taskIndex: number; timeoutMs?: number; only?: CheckName },
  record: (r: CheckRecord) => void
): Promise<{ ok: true } | { ok: false; output: string; check: CheckName; failing_scenarios: string[]; whole_suite?: true }> {
  const timeoutMs = input.timeoutMs ?? CHECK_TIMEOUT_MS;
  for (const { check, argv } of planChecks(input.commands, input.task)) {
    if (input.only && check !== input.only) continue;
    const at = new Date().toISOString();
    const command = argv.join(" ");
    const allowed = check === "unit" && argv.length > 0 ? checkCommandInWorktree(input.worktree, argv, input.commands, input.language) : ({ ok: true } as const);
    const r = !allowed.ok
      ? { code: REFUSED_EXIT_STATUS, output: allowed.reason, timedOut: false }
      : argv.length === 0
        ? { code: 127, output: `The ${check} command is empty.`, timedOut: false }
        : await run(argv, input.worktree, timeoutMs);
    // A scenarios run that exits 0 but ran nothing (the name filter matched no scenario) is not a pass.
    const vacuous = check === "scenarios" && r.code === 0 && !r.timedOut && scenariosExecuted(r.output) === 0;
    const code = vacuous ? 1 : r.code;
    const ok = code === 0 && !r.timedOut;
    const raw = r.timedOut
      ? `The ${check} check did not finish within ${timeoutMs} ms and was stopped.\n${r.output}`
      : vacuous
        ? `No scenario matched the task's scenario names, so none ran: ${input.task.scenarios.map((n) => `"${n}"`).join(", ")}.\n${r.output}`
        : r.output;
    const output = ok ? "" : failureOutputForModel(raw, input.task.files);
    record({ at, task: input.taskIndex, check, command, exit_status: code, output });
    if (!ok) {
      const failing = check === "scenarios" ? failingScenarios(r.output, input.task.scenarios) : [];
      return { ok: false, output: `The ${check} check failed (${command}, exit ${code}).\n${output}`, check, failing_scenarios: failing };
    }
    // FR250 (3): the task's own tests passed; a screen-drawing test is also tried with all the project's tests, as the final run will.
    if (check === "unit" && input.language === "typescript" && command !== words(input.commands.unit).join(" ") && needsWholeSuiteRun(input.worktree, input.task)) {
      const whole = await runWholeSuite(input, timeoutMs, record);
      if (whole) return { ok: false, output: whole, check: "unit", failing_scenarios: [], whole_suite: true };
    }
  }
  return { ok: true };
}

/** The plain whole-project unit run after a task's own unit run passed; the failure text for the worker, or null when it passed (or the command is not allowed to run). */
async function runWholeSuite(
  input: { worktree: string; commands: ProjectCommands; language: AllowListLanguage; task: PlannedTask; taskIndex: number },
  timeoutMs: number,
  record: (r: CheckRecord) => void
): Promise<string | null> {
  const argv = words(input.commands.unit);
  if (argv.length === 0) return null;
  const allowed = checkCommandInWorktree(input.worktree, argv, input.commands, input.language);
  if (!allowed.ok) return null;
  const at = new Date().toISOString();
  const command = argv.join(" ");
  const r = await run(argv, input.worktree, timeoutMs);
  const ok = r.code === 0 && !r.timedOut;
  const raw = r.timedOut ? `The unit check did not finish within ${timeoutMs} ms and was stopped.\n${r.output}` : r.output;
  const output = ok ? "" : failureOutputForModel(raw, input.task.files);
  record({ at, task: input.taskIndex, check: "unit", command, exit_status: r.code, output });
  if (ok) return null;
  return `The unit check failed (${command}, exit ${r.code}).\nThe task's own tests passed on their own; the failure appeared only when all the project's tests ran together.\n${output}`;
}

/**
 * The final run after the last task (FR69): the project's full unit command, then its scenarios command
 * with no name filter. Every command that ran is passed to `record`; stops at the first failure.
 */
export async function runFinalChecks(
  input: { worktree: string; commands: ProjectCommands; timeoutMs?: number },
  record: (r: CheckRecord) => void
): Promise<{ ok: true } | { ok: false; output: string }> {
  const timeoutMs = input.timeoutMs ?? CHECK_TIMEOUT_MS;
  const final: Array<{ check: CheckName; argv: string[] }> = [
    { check: "final_unit", argv: words(input.commands.unit) },
    { check: "final_scenarios", argv: words(input.commands.scenarios) },
  ];
  for (const { check, argv } of final) {
    const at = new Date().toISOString();
    const command = argv.join(" ");
    const r = argv.length === 0 ? { code: 127, output: `The ${check} command is empty.`, timedOut: false } : await run(argv, input.worktree, timeoutMs);
    const vacuous = check === "final_scenarios" && r.code === 0 && !r.timedOut && scenariosExecuted(r.output) === 0;
    const code = vacuous ? 1 : r.code;
    const ok = code === 0 && !r.timedOut;
    const raw = r.timedOut
      ? `The ${check} check did not finish within ${timeoutMs} ms and was stopped.\n${r.output}`
      : vacuous
        ? `The full scenarios run executed no scenario.\n${r.output}`
        : r.output;
    const output = ok ? "" : failureOutputForModel(raw, []);
    record({ at, task: null, check, command, exit_status: code, output });
    if (!ok) return { ok: false, output: `The ${check} check failed (${command}, exit ${code}).\n${output}` };
  }
  return { ok: true };
}
