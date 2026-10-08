/**
 * Red gate (FR67, component C16): before any implementation is written, the new
 * scenarios must fail for the right reason. This file holds the language-neutral
 * types and the dispatch; each language has its own adapter.
 */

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
  | "passed"; // the scenario passed: it must fail first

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
