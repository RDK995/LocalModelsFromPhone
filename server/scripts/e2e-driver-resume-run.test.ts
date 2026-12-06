import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs, resumeRunFor } from "./e2e-driver";
import { runLoop, type DriverDeps, type DriverSteps, type RunResult } from "./e2e-driver-core";

/** --resume-run: a hand-started build names the failed run it fixes, so the loop makes its usual resume decision instead of a fresh run. */

const pass = (id: string, resumed?: boolean): RunResult => ({ finished: true, result: "pass", runId: id, ...(resumed ? { resumed } : {}) });

function harness(resumeOk: boolean) {
  const calls: string[] = [];
  const steps: DriverSteps = {
    run: async (f, o) => (calls.push(o ? `run:${f}:resume-from:${o.resumeFrom}` : `run:${f}`), pass("r", !!o)),
    diagnose: async () => ({ finished: true, fixProposed: true, faultStage: "task" }),
    planFix: async () => ({ finished: true, milestone: "M1" }),
    build: async (m) => (calls.push(`build:${m}`), { finished: true, status: "DONE" }),
    review: async () => ({ finished: true, status: "DONE" }),
    restart: async (f, mv, runId) => (calls.push(`restart:${f}:${mv}:${runId ?? "-"}`), { finished: true }),
    branchCheck: async () => ({ ok: true }),
    decideResume: async (i) => (calls.push(`decide:${i.runId}:${i.milestone}:${i.faultStage}`), { resume_ok: resumeOk, reason: "r" }),
    replayGate: async () => (calls.push("gate"), { ok: true }),
  };
  const deps = (start: DriverDeps["start"]): DriverDeps => ({
    steps,
    roundLog: { addRun: async () => {}, set: async () => {}, step: async () => {}, end: async () => {} },
    alert: async () => {},
    features: ["a"],
    start,
    maxRounds: 1,
    stopRequested: () => false,
    log: () => {},
  });
  return { calls, deps };
}

describe("build start with resumeRun", () => {
  it("resume allowed: the gate runs, no restart, the first run resumes the named run", async () => {
    const h = harness(true);
    await runLoop(h.deps({ at: "build", milestone: "M9", feature: "a", resumeRun: { runId: "r57", faultStage: "task" } }));
    expect(h.calls.slice(0, 4)).toEqual(["build:M9", "decide:r57:M9:task", "gate", "run:a:resume-from:r57"]);
  });

  it("resume refused: restart with move-aside for the named run, then a fresh run", async () => {
    const h = harness(false);
    await runLoop(h.deps({ at: "build", milestone: "M9", feature: "a", resumeRun: { runId: "r57", faultStage: "task" } }));
    expect(h.calls.slice(0, 4)).toEqual(["build:M9", "decide:r57:M9:task", "restart:a:true:r57", "run:a"]);
  });

  it("no resumeRun: unchanged (restart, fresh run, no decision)", async () => {
    const h = harness(true);
    await runLoop(h.deps({ at: "build", milestone: "M9", feature: "a" }));
    expect(h.calls.slice(0, 3)).toEqual(["build:M9", "restart:a:true:-", "run:a"]);
  });
});

describe("resumeRunFor / --resume-run", () => {
  let dir: string;
  beforeEach(() => (dir = mkdtempSync(join(tmpdir(), "resume-run-"))));
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("reads the fault stage from the run's diagnosis.json", () => {
    mkdirSync(join(dir, "ev", "r1"), { recursive: true });
    writeFileSync(join(dir, "ev", "r1", "diagnosis.json"), JSON.stringify({ fault_stage: "task" }));
    expect(resumeRunFor({ repoRoot: dir, evidenceDir: join(dir, "ev") }, "r1")).toEqual({ runId: "r1", faultStage: "task" });
  });

  it("an unknown fault stage is null; a missing diagnosis.json throws", () => {
    mkdirSync(join(dir, "ev", "r2"), { recursive: true });
    writeFileSync(join(dir, "ev", "r2", "diagnosis.json"), JSON.stringify({ fault_stage: "??" }));
    expect(resumeRunFor({ repoRoot: dir, evidenceDir: join(dir, "ev") }, "r2").faultStage).toBeNull();
    expect(() => resumeRunFor({ repoRoot: dir, evidenceDir: join(dir, "ev") }, "nope")).toThrow("no diagnosis.json");
  });

  it("is a value option", () => {
    expect(parseArgs(["--start-at", "build", "--resume-run", "r1"]).values.get("--resume-run")).toBe("r1");
  });
});
