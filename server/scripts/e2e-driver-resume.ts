/**
 * The driver's resume decision (FR198 (5)): pure, no file or clock access. A resume restarts the stuck job from its saved
 * checkpoint, so it is only safe when the fix lives at or after the resume point and touches no earlier-stage file.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { FAULT_STAGES } from "./e2e-driver-sessions";

export { FAULT_STAGES };
export type FaultStage = (typeof FAULT_STAGES)[number];

/** Basename patterns of files that run before a job's resume point; "*" matches any run of characters. */
export const EARLIER_STAGE_FILES: readonly string[] = [
  "featureQuestions.ts",
  "featurePlan.ts",
  "featureChecks*.ts",
  "featureJobChecks.ts",
  "checkMenu.ts",
  "scenarios.ts",
  "settledCommandScenarios.ts",
];

/** Planning files: earlier-stage only when the stuck job is past its planning stage. */
export const PLAN_FILES: readonly string[] = ["planAccept.ts", "taskPlan*.ts"];

/** The job record's stage string for planning (jobs/jobStore stage values; e2e-checkpoint planRewind). */
export const PLANNING_STAGE = "planning";

export function parseFaultStage(value: unknown): FaultStage | null {
  return typeof value === "string" && (FAULT_STAGES as readonly string[]).includes(value) ? (value as FaultStage) : null;
}

function matches(pattern: string, name: string): boolean {
  const re = new RegExp(`^${pattern.split("*").map((p) => p.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`);
  return re.test(name);
}

/** True when the path's basename matches any pattern; a test file (*.test.ts) never counts. */
function matchesAny(patterns: readonly string[], path: string): boolean {
  const name = basename(path);
  if (name.endsWith(".test.ts")) return false;
  return patterns.some((p) => matches(p, name));
}

export interface ResumeInput {
  faultStage: FaultStage | null;
  checkpointFound: boolean;
  resumable: boolean;
  resumableReason?: string;
  /** The stuck job's stage, e.g. "planning". */
  stuckStage: string | null;
  changedFiles: string[];
}

export function decideResume(input: ResumeInput): { resume_ok: boolean; reason: string } {
  const no = (reason: string) => ({ resume_ok: false, reason });
  if (!input.checkpointFound) return no("no checkpoint for this run");
  if (!input.resumable) return no(input.resumableReason || "the checkpoint cannot be resumed");
  const f = input.faultStage;
  if (f === null) return no("fault_stage missing");
  const inPlanning = input.stuckStage === PLANNING_STAGE;
  if (!(f === "task" || f === "final_checks" || (f === "job_plan" && inPlanning))) {
    return no(f === "job_plan" ? "fault is in job_plan but the stuck job is already past planning" : `fault is in ${f}, before the resume point`);
  }
  for (const path of input.changedFiles) {
    if (matchesAny(EARLIER_STAGE_FILES, path) || (!inPlanning && matchesAny(PLAN_FILES, path))) {
      return no(`the fix changed ${basename(path)}, an earlier-stage file`);
    }
  }
  return { resume_ok: true, reason: `fault in ${f}; fix touches no earlier-stage file` };
}

/** The first token of the milestone's `baseline` field in .harness/state.json ("<sha> on <branch>"); undefined when there is none. */
export function milestoneBaseline(statePath: string, milestone: string): string | undefined {
  try {
    const state = JSON.parse(readFileSync(statePath, "utf8"));
    const ms = state?.milestones as unknown;
    const entry = Array.isArray(ms)
      ? (ms as Array<{ id?: string; baseline?: unknown }>).find((m) => m.id === milestone)
      : (ms as Record<string, { baseline?: unknown }> | undefined)?.[milestone];
    const first = typeof entry?.baseline === "string" ? entry.baseline.trim().split(/\s+/)[0] : "";
    return first || undefined;
  } catch {
    return undefined;
  }
}

/** Adds resume_ok, resume_reason and fault_stage to the run's fix-plan.json, keeping every other field. Returns false when the file is not a JSON object. */
export function mergeResumeIntoFixPlan(path: string, fields: { resume_ok: boolean; resume_reason: string; fault_stage: FaultStage | null }): boolean {
  let plan: unknown;
  try {
    plan = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return false;
  }
  if (!plan || typeof plan !== "object" || Array.isArray(plan)) return false;
  writeFileSync(path, JSON.stringify({ ...(plan as Record<string, unknown>), ...fields }, null, 2) + "\n");
  return true;
}

export interface ResumeDecisionDeps {
  runId: string;
  milestone: string;
  faultStage: FaultStage | null;
  /** The failed run's fix-plan.json. */
  fixPlanPath: string;
  statePath: string;
  /** Lines of `git diff --name-only <baseline>..HEAD`, or undefined when git could not say. */
  changedFiles(baseline: string): string[] | undefined;
  preview(): { checkpointFound: boolean; resumable: boolean; reason: string; stuckStage: string | null };
}

/** FR198 (5): decides whether the run just fixed can be resumed and records the answer in its fix-plan.json. Never throws. */
export function decideAndRecordResume(d: ResumeDecisionDeps): { resume_ok: boolean; reason: string } {
  let decision: { resume_ok: boolean; reason: string };
  try {
    const baseline = milestoneBaseline(d.statePath, d.milestone);
    const files = baseline ? d.changedFiles(baseline) : undefined;
    if (!files) {
      decision = { resume_ok: false, reason: "could not tell which files the fix changed" };
    } else {
      const p = d.preview();
      decision = decideResume({
        faultStage: d.faultStage,
        checkpointFound: p.checkpointFound,
        resumable: p.resumable,
        resumableReason: p.reason,
        stuckStage: p.stuckStage,
        changedFiles: files,
      });
    }
  } catch (e) {
    decision = { resume_ok: false, reason: `the resume check failed: ${e instanceof Error ? e.message : String(e)}` };
  }
  mergeResumeIntoFixPlan(d.fixPlanPath, { resume_ok: decision.resume_ok, resume_reason: decision.reason, fault_stage: d.faultStage });
  return decision;
}
