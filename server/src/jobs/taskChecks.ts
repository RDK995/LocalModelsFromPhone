/**
 * The ordered checks for one finished task (FR69, component C16): lint, typecheck, the task's unit
 * tests, then the project's scenarios limited to the task's scenario names. Each runs in the job
 * worktree with a time limit; the first non-zero exit stops the run. Commands are the project's
 * (FR63) plus the task's own `unit_test_command`; they are split on spaces and run without a shell.
 * The planner wrote `unit_test_command`, so it must pass the allow-list (FR70) or it is not run.
 * The red gate's `run` helper lives in files this task may not change, so this file has its own
 * small spawner with the same shape.
 */

import { type AllowListLanguage, checkCommand } from "./allowList";
import type { ProjectCommands } from "./projects";
import { DEFAULT_GATE_TIMEOUT_MS } from "./redGate";
import type { PlannedTask } from "./taskPlan";
import { trimFailureOutput } from "./trimOutput";

export const CHECK_TIMEOUT_MS = DEFAULT_GATE_TIMEOUT_MS;

export type CheckName = "lint" | "typecheck" | "unit" | "scenarios" | "guard" | "fail_first" | "final_unit" | "final_scenarios" | "worker_command";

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

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const words = (command: string) => command.trim().split(/\s+/).filter((w) => w !== "");

/** The checks to run for a task, in order. Cucumber-js and behave both take `--name <regex>`. */
export function planChecks(commands: ProjectCommands, task: PlannedTask): Array<{ check: CheckName; argv: string[] }> {
  const checks: Array<{ check: CheckName; argv: string[] }> = [
    { check: "lint", argv: words(commands.lint) },
    { check: "typecheck", argv: words(commands.typecheck) },
    { check: "unit", argv: words(task.unit_test_command) },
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

export async function run(argv: string[], cwd: string, timeoutMs: number): Promise<{ code: number; output: string; timedOut: boolean }> {
  let proc: ReturnType<typeof Bun.spawn>;
  try {
    proc = Bun.spawn(argv, { cwd, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  } catch (error) {
    return { code: 127, output: `Could not start "${argv.join(" ")}": ${error instanceof Error ? error.message : String(error)}`, timedOut: false };
  }
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    proc.kill();
  }, timeoutMs);
  try {
    const [out, err, code] = await Promise.all([new Response(proc.stdout as ReadableStream).text(), new Response(proc.stderr as ReadableStream).text(), proc.exited]);
    return { code, output: out + err, timedOut };
  } finally {
    clearTimeout(timer);
  }
}

/** Runs the checks in order; every check that ran is passed to `record`; stops at the first failure. */
export async function runTaskChecks(
  input: { worktree: string; commands: ProjectCommands; language: AllowListLanguage; task: PlannedTask; taskIndex: number; timeoutMs?: number },
  record: (r: CheckRecord) => void
): Promise<{ ok: true } | { ok: false; output: string }> {
  const timeoutMs = input.timeoutMs ?? CHECK_TIMEOUT_MS;
  for (const { check, argv } of planChecks(input.commands, input.task)) {
    const at = new Date().toISOString();
    const command = argv.join(" ");
    const allowed = check === "unit" && argv.length > 0 ? checkCommand(argv, input.commands, input.language) : ({ ok: true } as const);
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
    const output = ok ? "" : trimFailureOutput(raw, input.task.files);
    record({ at, task: input.taskIndex, check, command, exit_status: code, output });
    if (!ok) return { ok: false, output: `The ${check} check failed (${command}, exit ${code}).\n${output}` };
  }
  return { ok: true };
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
    const output = ok ? "" : trimFailureOutput(raw, []);
    record({ at, task: null, check, command, exit_status: code, output });
    if (!ok) return { ok: false, output: `The ${check} check failed (${command}, exit ${code}).\n${output}` };
  }
  return { ok: true };
}
