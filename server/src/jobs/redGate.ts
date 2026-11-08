/**
 * Red gate (FR67, component C16): before any implementation is written, the new
 * scenarios must fail for the right reason. This file holds the language-neutral
 * types and the dispatch; each language has its own adapter.
 */

import { patternRegex } from "./scenarios";
import { runRedGatePython } from "./redGatePython";
import { runRedGateTypescript } from "./redGateTypescript";

export type GateLanguage = "typescript" | "python";
export type GateFailureKind =
  | "compile_error" // typecheck of the project fails, or step files fail to load
  | "no_assertion" // a Then step definition in a new step file has no assertion (lint)
  | "dry_run" // strict dry run reports an undefined or pending step
  | "undefined"
  | "pending"
  | "ambiguous"
  | "given_when_error" // first failing step is a Given/When (incl. And/But under them)
  | "then_not_assertion" // a Then step failed with an error that is not an assertion failure
  | "passed" // the scenario passed: it must fail first
  | "keeps_working_failed" // a scenario tagged @keeps_working (M51n) did not pass: existing behaviour must pass
  | "existing_scenario_failed"; // an existing scenario that uses an allowed replaced library step no longer passes (FR84)

export interface GateFailure {
  kind: GateFailureKind;
  scenario?: string;
  step?: string;
  file?: string;
  detail: string;
}
export type GateResult = { ok: true } | { ok: false; failures: GateFailure[]; output: string };
export interface GateInput {
  folder: string;
  language: GateLanguage;
  /** Paths relative to folder: the approved feature file(s). */
  featureFiles: string[];
  /** Paths relative to folder: the NEW step-definition files only. */
  stepFiles: string[];
  timeoutMs?: number;
  /**
   * FR84: the project's pre-existing feature files to run as well, and the replaced library steps.
   * Only scenarios in these files that use one of the patterns are judged (they must pass).
   * `keyword` (Python only) is lower-case given/when/then/step.
   */
  existing?: { featureFiles: string[]; patterns: Array<{ pattern: string; keyword?: string }> };
}

/** M63zzi (FR155): an error that shows the step's code crashed (a bug in the step definition), not a precondition the job itself would create. */
const CRASH_ERROR =
  /^\s*(?:[\w.]*\.)?(?:TypeError|ReferenceError|SyntaxError)\b|ERR_INVALID_ARG|argument must be (?:of type|one of)|is not a function|is not a constructor|is not iterable|is not defined|Cannot (?:read|set|destructure) propert|Cannot destructure|Unexpected token|Invalid or unexpected token|before initialization/;

/**
 * M63zzi (FR155 part 1): the step and the error's first line of a given_when_error that is NOT a code crash (a missing file, an assertion
 * failure: the step needs what the job itself creates); null for a crash, another failure kind, or a failure with no error text.
 */
export function givenWhenErrorOf(failure: GateFailure): { step: string; error: string } | null {
  if (failure.kind !== "given_when_error" || !failure.step) return null;
  const m = /before any Then step(?: could fail)?: ([\s\S]*)$/.exec(failure.detail);
  const error = m?.[1].trim().split("\n")[0].trim() ?? "";
  if (error === "" || CRASH_ERROR.test(error)) return null;
  return { step: failure.step, error };
}

/** The reason sent to the model when an existing scenario using a replaced library step does not pass (FR84). `how` is e.g. `failed: <message>`. */
export function existingScenarioDetail(scenario: string, file: string, step: string, how: string): string {
  return `Existing scenario "${scenario}" (${file}) uses the replaced library step and must still pass, but step "${step}" ${how}. Fix the replacement so the project's existing behaviour still passes.`;
}

/** True when the step text (keyword stripped) matches one of the replaced patterns; `keyword` is the step's effective given/when/then (Python). */
export function usesReplacedStep(text: string, keyword: string | undefined, patterns: NonNullable<GateInput["existing"]>["patterns"]): boolean {
  return patterns.some((p) => patternRegex(p.pattern).test(text) && (!p.keyword || p.keyword === "step" || keyword === undefined || p.keyword === keyword));
}

/** The reason sent to the model when a keeps_working scenario does not pass (M51n). `how` is e.g. `failed: <message>`. */
export function keepsWorkingDetail(scenario: string, step: string, how: string): string {
  return `Scenario "${scenario}" is labelled keeps_working, so it must pass now, but step "${step}" ${how}. Fix the step definitions so this existing behaviour passes.`;
}

export const DEFAULT_GATE_TIMEOUT_MS = 120_000;
export const OUTPUT_LIMIT = 8 * 1024;

/** Keeps the tail of the runner output, which is where the errors are. */
export function truncateOutput(text: string): string {
  return text.length <= OUTPUT_LIMIT ? text : `...${text.slice(text.length - OUTPUT_LIMIT)}`;
}

export async function runRedGate(input: GateInput): Promise<GateResult> {
  if (input.language === "typescript") return runRedGateTypescript(input);
  return runRedGatePython(input);
}
