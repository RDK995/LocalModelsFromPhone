/**
 * Tidy-and-check for the step-definition files the model just wrote (FR79): run the language's safe
 * automatic fixes on just those files, then the project's lint and typecheck, and report only the
 * errors that are in those files. Never uses an unsafe-fix flag.
 */

import { readFileSync } from "fs";
import { join } from "path";
import type { ProjectCommands } from "./projects";
import { CHECK_TIMEOUT_MS, run } from "./taskChecks";
import { MAX_TRIMMED_CHARS, failureOutputForModel } from "./trimOutput";

export interface StepFileCheckInput {
  folder: string; // the job worktree
  language: "typescript" | "python";
  commands: ProjectCommands; // project.commands, or the language defaults
  stepFiles: string[]; // worktree-relative paths just written, e.g. "features/steps/job_x_steps.py"
  /** FR84: files (e.g. an allowed library-step replacement) that are linted and typechecked like step files but never passed to the fix commands. */
  checkOnlyFiles?: string[];
  timeoutMs?: number;
}
/** A lint finding (rule code and worktree-relative file) the safe fixes resolved. */
export interface ResolvedFinding {
  rule: string;
  file: string;
}
export type StepFileCheckResult =
  | { ok: true; fixed: string[]; resolved: ResolvedFinding[] } // fixed = step files whose bytes the safe fixes changed
  | { ok: false; check: "lint" | "typecheck"; output: string; fixed: string[]; resolved: ResolvedFinding[] }; // output = trimmed, names the command and exit status

const words = (command: string) => command.trim().split(/\s+/).filter((w) => w !== "");

/** The safe fix commands (formatter, then the linter's fix mode), each without the file arguments. */
function fixCommands(language: StepFileCheckInput["language"], commands: ProjectCommands): string[][] {
  const defaults =
    language === "python"
      ? [["uv", "run", "ruff", "format"], ["uv", "run", "ruff", "check", "--fix"]]
      : [["bunx", "biome", "format", "--write"], ["bunx", "biome", "lint", "--write"]];
  const configured = commands.format === undefined ? [] : words(commands.format);
  return configured.length > 0 ? [configured, defaults[1]] : defaults;
}

/**
 * The trimmed failure output. The trimmer keeps only lines that look like a failure, and a tool such as
 * ruff prints the rule on one line and the file on the next (` --> path:1:2`), so the trim can lose the
 * file; when it does, the raw output (capped to the same size) is sent instead.
 */
function trimmed(raw: string, stepFiles: string[]): string {
  const text = failureOutputForModel(raw, stepFiles);
  return stepFiles.some((f) => text.includes(f)) ? text : raw.replace(/\r/g, "").trim().slice(0, MAX_TRIMMED_CHARS);
}

/**
 * The linter's findings on just these files, read report-only (no fix flag). Python only (ruff's JSON output);
 * a linter that cannot run or whose output cannot be read yields no findings and never fails the job.
 */
async function findings(input: StepFileCheckInput, timeoutMs: number): Promise<ResolvedFinding[]> {
  if (input.language !== "python") return [];
  const r = await run(["uv", "run", "ruff", "check", "--output-format", "json", ...input.stepFiles], input.folder, timeoutMs);
  if (r.timedOut) return [];
  const start = r.output.indexOf("[");
  const end = r.output.lastIndexOf("]");
  if (start < 0 || end < start) return [];
  try {
    const parsed = JSON.parse(r.output.slice(start, end + 1)) as unknown;
    if (!Array.isArray(parsed)) return [];
    const out: ResolvedFinding[] = [];
    for (const item of parsed as Array<{ code?: unknown; filename?: unknown }>) {
      if (typeof item?.code !== "string" || typeof item.filename !== "string") continue;
      const name = item.filename;
      const file = input.stepFiles.find((f) => name === f || name === join(input.folder, f) || name.endsWith(`/${f}`));
      if (file !== undefined) out.push({ rule: item.code, file });
    }
    return out;
  } catch {
    return [];
  }
}

/** Findings present before the fixes and absent after, counting repeats of the same rule in the same file. */
function resolvedBetween(before: ResolvedFinding[], after: ResolvedFinding[]): ResolvedFinding[] {
  const remaining = [...after];
  const gone: ResolvedFinding[] = [];
  for (const f of before) {
    const i = remaining.findIndex((a) => a.rule === f.rule && a.file === f.file);
    if (i >= 0) remaining.splice(i, 1);
    else if (!gone.some((g) => g.rule === f.rule && g.file === f.file)) gone.push(f);
  }
  return gone;
}

const snapshot = (folder: string, files: string[]) =>
  files.map((f) => {
    try {
      return readFileSync(join(folder, f)).toString("base64");
    } catch {
      return null;
    }
  });

export async function tidyAndCheckStepFiles(input: StepFileCheckInput): Promise<StepFileCheckResult> {
  const { folder, stepFiles } = input;
  const reported = [...stepFiles, ...(input.checkOnlyFiles ?? []).filter((f) => !stepFiles.includes(f))];
  const timeoutMs = input.timeoutMs ?? CHECK_TIMEOUT_MS;
  const before = snapshot(folder, stepFiles);
  const findingsBefore = await findings(input, timeoutMs);
  // A fix command that cannot run, times out or exits non-zero (unfixable errors remain) is not a failure here.
  for (const argv of fixCommands(input.language, input.commands)) await run([...argv, ...stepFiles], folder, timeoutMs);
  const after = snapshot(folder, stepFiles);
  const fixed = stepFiles.filter((_, i) => before[i] !== after[i]);
  const resolved = findingsBefore.length === 0 ? [] : resolvedBetween(findingsBefore, await findings(input, timeoutMs));

  for (const check of ["lint", "typecheck"] as const) {
    const argv = words(input.commands[check]);
    if (argv.length === 0) continue;
    const command = argv.join(" ");
    const r = await run(argv, folder, timeoutMs);
    if (r.timedOut) {
      return { ok: false, check, fixed, resolved, output: `The ${check} check (${command}) did not finish within ${timeoutMs} ms and was stopped.` };
    }
    if (r.code !== 0 && r.output.split("\n").some((line) => reported.some((f) => line.includes(f)))) {
      return { ok: false, check, fixed, resolved, output: `The ${check} check failed (${command}, exit ${r.code}).\n${trimmed(r.output, reported)}` };
    }
  }
  return { ok: true, fixed, resolved };
}
