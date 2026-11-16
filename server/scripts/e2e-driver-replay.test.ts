import { describe, expect, it } from "bun:test";
import { runLoop, type DriverDeps, type DriverSteps, type ReplayRefusal, type ReplayStepResult, type RunResult } from "./e2e-driver-core";

/** M63zzzzzzg T1 / FR244 (3): a replay step runs before every run step; a refusal is an ordinary loop failure with no run. */

const REFUSALS: ReplayRefusal[] = [{ gate: "off-limits", step: "build-1", reason: "writes outside the project" }];

interface Opts {
  features?: string[];
  /** Replay results in order; when exhausted the replay passes. */
  replays?: Array<Partial<ReplayStepResult>>;
  /** Run results per feature in order; when exhausted the run passes. */
  runs?: Record<string, RunResult[]>;
  noReplay?: boolean;
  over?: Partial<DriverDeps>;
  maxRuns?: number;
}

let n = 0;
const pass = (): RunResult => ({ finished: true, result: "pass", runId: `p${++n}`, codeCommit: "c1" });
const fail = (): RunResult => ({ finished: true, result: "fail", runId: `f${++n}`, codeCommit: "c1" });

function harness(o: Opts = {}) {
  const calls: string[] = [];
  const diagnoseOpts: any[] = [];
  const addReplays: any[] = [];
  const stepNotes: Array<{ runId: string | null; step: string }> = [];
  const replays = [...(o.replays ?? [])];
  const runs: Record<string, RunResult[]> = {};
  for (const [k, v] of Object.entries(o.runs ?? {})) runs[k] = [...v];
  let runCount = 0;
  let replayCount = 0;
  const steps: DriverSteps = {
    run: async (f, opts) => {
      runCount++;
      calls.push(`run:${f}${opts ? `:resume=${opts.resumeFrom}` : ""}`);
      return runs[f]?.shift() ?? pass();
    },
    diagnose: async (id, opts) => (calls.push(`diagnose:${id}`), diagnoseOpts.push(opts), { finished: true, fixProposed: true, diagnosisPath: "d", faultStage: "s" }),
    planFix: async (id, r) => (calls.push(`plan-fix:${id}:${r}`), { finished: true, milestone: "M1" }),
    build: async (m) => (calls.push(`build:${m}`), { finished: true, status: "REVIEW" }),
    review: async (m) => (calls.push(`review:${m}`), { finished: true, status: "DONE" }),
    restart: async (f, mv) => (calls.push(`restart:${f}:${mv}`), { finished: true }),
    branchCheck: async () => ({ ok: true }),
    ...(o.noReplay
      ? {}
      : {
          replay: async (f: string) => {
            replayCount++;
            calls.push(`replay:${f}`);
            const r = replays.shift();
            return { finished: true, result: "pass", runId: `replay-${replayCount}`, reason: "ok", durationMs: 10, codeCommit: "c1", ...r } as ReplayStepResult;
          },
        }),
  };
  const deps: DriverDeps = {
    steps,
    roundLog: {
      addRun: async () => {},
      addReplay: async (e) => void addReplays.push(e),
      set: async () => {},
      step: async (runId, step) => void stepNotes.push({ runId, step }),
      end: async () => {},
    },
    alert: async () => {},
    features: o.features ?? ["A", "B", "C"],
    stopRequested: () => runCount >= (o.maxRuns ?? 20),
    log: () => {},
    maxRounds: 100,
    ...o.over,
  };
  return { deps, calls, diagnoseOpts, addReplays, stepNotes };
}

const refused = (): Partial<ReplayStepResult> => ({ result: "refused", refusals: REFUSALS, reason: "refused by off-limits" });

describe("replay before every run step (FR244 (3))", () => {
  it("(a) fresh runs: replay then run for the same feature each time", async () => {
    const h = harness();
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("end-condition");
    expect(h.calls).toEqual(["replay:A", "run:A", "replay:B", "run:B", "replay:C", "run:C"]);
  });

  it("(a) a resumed run: replay first, the run step still gets the resumeFrom", async () => {
    const h = harness({ over: { start: { at: "run", feature: "A", resumeFrom: "old1" } } });
    await runLoop(h.deps);
    expect(h.calls.slice(0, 2)).toEqual(["replay:A", "run:A:resume=old1"]);
  });

  it("(a) a re-check run: replay then run, both for the re-checked feature", async () => {
    const h = harness({
      features: ["A", "B"],
      runs: { B: [fail()] },
      over: { passedBefore: ["A"], recheckEvery: 1, start: { at: "run", feature: "B" } },
    });
    await runLoop(h.deps);
    // B fails, fix built (1 fix = recheckEvery), then A is re-checked: replay:A run:A, then B again
    const kinds = h.calls.map((c) => c.split(":")[0] + (c.startsWith("run:") || c.startsWith("replay:") ? ":" + c.split(":")[1] : ""));
    expect(kinds.slice(0, 2)).toEqual(["replay:B", "run:B"]);
    const i = h.calls.indexOf("replay:A");
    expect(i).toBeGreaterThan(0);
    expect(h.calls.slice(i, i + 4)).toEqual(["replay:A", "run:A", "replay:B", "run:B"]);
    const reA = h.addReplays.filter((e) => e.feature === "A");
    expect(reA[0].recheck).toBe(true);
  });

  it("(b) a refused replay: no run, diagnose with the refusals, plan, build, review, fresh restart, then replay again and run", async () => {
    const h = harness({ features: ["A"], replays: [refused()] });
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("end-condition");
    expect(h.calls).toEqual([
      "replay:A", "diagnose:replay-1", "plan-fix:replay-1:1", "build:M1", "review:M1", "restart:A:true", "replay:A", "run:A",
    ]);
    expect(h.diagnoseOpts[0].replay.refusals).toEqual(REFUSALS);
    expect(h.diagnoseOpts[0].replay.reason).toBe("refused by off-limits");
  });

  it("(b) a pending resumeFrom is dropped on a refusal: the run after the fix is fresh", async () => {
    const h = harness({ features: ["A"], replays: [refused()], over: { start: { at: "run", feature: "A", resumeFrom: "old1" } } });
    await runLoop(h.deps);
    expect(h.calls.filter((c) => c.startsWith("run:"))).toEqual(["run:A"]);
  });

  it("(c) a refusal at the round limit stops round-limit with no run", async () => {
    const h = harness({ features: ["A"], replays: [refused()], over: { maxRounds: 0 } });
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("round-limit");
    expect(h.calls).toEqual(["replay:A", "diagnose:replay-1"]);
  });

  it("(d) a refusal between passes resets the streak and never counts toward the end", async () => {
    const h = harness({ replays: [{}, {}, refused()] });
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("end-condition");
    // A, B pass; replay for C refused (no run); after the fix C, A, B must all pass in a row again
    expect(h.calls.filter((c) => c.startsWith("run:"))).toEqual(["run:A", "run:B", "run:C", "run:A", "run:B"]);
    expect(h.calls.indexOf("diagnose:replay-3")).toBe(h.calls.indexOf("replay:C") + 1);
  });

  it("(e) a replay that does not finish twice stops failed-twice with step replay and no run", async () => {
    const h = harness({ features: ["A"], replays: [{ finished: false, reason: "x" }, { finished: false, reason: "x" }] });
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("failed-twice");
    expect(out.alertText).toContain("replaying the saved good answers");
    expect(h.calls).toEqual(["replay:A", "replay:A"]);
  });

  it("(e) a replay that finishes without a result counts as not finished", async () => {
    const h = harness({ features: ["A"], replays: [{ result: undefined }, { result: undefined }] });
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("failed-twice");
    expect(h.calls.some((c) => c.startsWith("run:"))).toBe(false);
  });

  it("(f) addReplay gets one entry per replay, with notes attached to the replay id", async () => {
    const h = harness({ features: ["A"], replays: [refused()] });
    await runLoop(h.deps);
    expect(h.addReplays.length).toBe(2);
    expect(h.addReplays[0]).toMatchObject({ feature: "A", result: "refused", refusals: REFUSALS, durationMs: 10, runId: "replay-1" });
    expect(h.addReplays[1]).toMatchObject({ feature: "A", result: "pass", refusals: [], runId: "replay-2" });
    expect(h.stepNotes.some((s) => s.step === "replay" && s.runId === "replay-1")).toBe(true);
  });

  it("(g) with no replay step the loop is unchanged", async () => {
    const h = harness({ noReplay: true, runs: { B: [fail()] } });
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("end-condition");
    expect(h.calls.some((c) => c.startsWith("replay:"))).toBe(false);
    expect(h.calls[0]).toBe("run:A");
    expect(h.addReplays.length).toBe(0);
  });
});
