import { describe, expect, test } from "bun:test";
import { decideResume, FAULT_STAGES, parseFaultStage, type ResumeInput } from "./e2e-driver-resume";
import { sessionPrompt } from "./e2e-driver-sessions";

const base: ResumeInput = { faultStage: "task", checkpointFound: true, resumable: true, stuckStage: "working", changedFiles: [] };
const d = (o: Partial<ResumeInput>) => decideResume({ ...base, ...o });

describe("decideResume", () => {
  test("true for task and final_checks with a clean diff", () => {
    for (const f of ["task", "final_checks"] as const) {
      const r = d({ faultStage: f, changedFiles: ["server/src/jobs/other.ts"] });
      expect(r.resume_ok).toBe(true);
      expect(r.reason).toContain(f);
    }
  });
  test("true for job_plan while the stuck job is planning, even if taskPlanFoo.ts changed", () => {
    expect(d({ faultStage: "job_plan", stuckStage: "planning" }).resume_ok).toBe(true);
    expect(d({ faultStage: "job_plan", stuckStage: "planning", changedFiles: ["server/src/jobs/taskPlanFoo.ts", "server/src/jobs/planAccept.ts"] }).resume_ok).toBe(true);
  });
  test("false: no checkpoint, not resumable, fault_stage missing", () => {
    expect(d({ checkpointFound: false })).toEqual({ resume_ok: false, reason: "no checkpoint for this run" });
    expect(d({ resumable: false, resumableReason: "the job is at stage done" })).toEqual({ resume_ok: false, reason: "the job is at stage done" });
    expect(d({ faultStage: null })).toEqual({ resume_ok: false, reason: "fault_stage missing" });
  });
  test("false for faults before the resume point", () => {
    for (const f of ["questions", "scenarios", "feature_plan", "other"] as const) {
      const r = d({ faultStage: f });
      expect(r.resume_ok).toBe(false);
      expect(r.reason).toBe(`fault is in ${f}, before the resume point`);
    }
  });
  test("false for job_plan when stuck past planning", () => {
    expect(d({ faultStage: "job_plan", stuckStage: "working" }).resume_ok).toBe(false);
    expect(d({ faultStage: "job_plan", stuckStage: null }).resume_ok).toBe(false);
  });
  test("false when an earlier-stage file changed", () => {
    for (const p of ["server/src/jobs/featureChecksX.ts", "server/src/jobs/scenarios.ts", "featurePlan.ts"]) {
      const r = d({ changedFiles: [p] });
      expect(r.resume_ok).toBe(false);
      expect(r.reason).toBe(`the fix changed ${p.split("/").pop()}, an earlier-stage file`);
    }
  });
  test("taskPlan and planAccept files count only past the planning stage", () => {
    expect(d({ changedFiles: ["server/src/jobs/taskPlanFoo.ts"] }).resume_ok).toBe(false);
    expect(d({ changedFiles: ["server/src/jobs/planAccept.ts"] }).resume_ok).toBe(false);
  });
  test("a test file does not block", () => {
    expect(d({ changedFiles: ["server/src/jobs/featurePlan.test.ts", "server/src/jobs/scenarios.test.ts"] }).resume_ok).toBe(true);
  });
});

describe("parseFaultStage", () => {
  test("accepts the seven values and rejects others", () => {
    expect(FAULT_STAGES.length).toBe(7);
    for (const s of FAULT_STAGES) expect(parseFaultStage(s)).toBe(s);
    for (const v of ["", "Task", "tasks", " task", null, undefined, 3, {}]) expect(parseFaultStage(v)).toBeNull();
  });
});

describe("diagnose prompt", () => {
  test("holds the fault_stage line with all seven values", () => {
    const p = sessionPrompt("diagnose", { repoRoot: "/repo", roundLogPath: "/repo/log.md", runFolder: "/repo/.harness/evidence/e2e/r1", runId: "r1", round: "1" } as never);
    const line = p.split("\n").find((l) => l.includes('"fault_stage"'))!;
    expect(line).toBeDefined();
    for (const s of FAULT_STAGES) expect(line).toContain(`"${s}"`);
  });
});
