/**
 * Tidy-and-check for the step-definition files the model just wrote (FR79): run the language's safe
 * automatic fixes on just those files, then the project's lint and typecheck, and report only the
 * errors that are in those files. Never uses an unsafe-fix flag.
 */

import { readFileSync } from "fs";
import { join } from "path";
import type { ProjectCommands } from "./projects";
import { CHECK_TIMEOUT_MS, run } from "./taskChecks";
import { MAX_TRIMMED_CHARS, trimFailureOutput } from "./trimOutput";

export interface StepFileCheckInput {
  folder: string; // the job worktree
  language: "typescript" | "python";
  commands: ProjectCommands; // project.commands, or the language defaults
  stepFiles: string[]; // worktree-relative paths just written, e.g. "features/steps/job_x_steps.py"
  timeoutMs?: number;
}
export type StepFileCheckResult =
  | { ok: true; fixed: string[] } // fixed = step files whose bytes the safe fixes changed
  | { ok: false; check: "lint" | "typecheck"; output: string; fixed: string[] }; // output = trimmed, names the command and exit status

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
  const text = trimFailureOutput(raw, stepFiles);
  return stepFiles.some((f) => text.includes(f)) ? text : raw.replace(/\r/g, "").trim().slice(0, MAX_TRIMMED_CHARS);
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
  const timeoutMs = input.timeoutMs ?? CHECK_TIMEOUT_MS;
  const before = snapshot(folder, stepFiles);
  // A fix command that cannot run, times out or exits non-zero (unfixable errors remain) is not a failure here.
  for (const argv of fixCommands(input.language, input.commands)) await run([...argv, ...stepFiles], folder, timeoutMs);
  const after = snapshot(folder, stepFiles);
  const fixed = stepFiles.filter((_, i) => before[i] !== after[i]);

  for (const check of ["lint", "typecheck"] as const) {
    const argv = words(input.commands[check]);
    if (argv.length === 0) continue;
    const command = argv.join(" ");
    const r = await run(argv, folder, timeoutMs);
    if (r.timedOut) {
      return { ok: false, check, fixed, output: `The ${check} check (${command}) did not finish within ${timeoutMs} ms and was stopped.` };
    }
    if (r.code !== 0 && r.output.split("\n").some((line) => stepFiles.some((f) => line.includes(f)))) {
      return { ok: false, check, fixed, output: `The ${check} check failed (${command}, exit ${r.code}).\n${trimmed(r.output, stepFiles)}` };
    }
  }
  return { ok: true, fixed };
}
