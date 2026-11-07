import { describe, expect, it } from "bun:test";
import {
  alertText,
  runLoop,
  type DriverDeps,
  type DriverSteps,
  type MilestoneResult,
  type RunResult,
  type StepName,
  type StopKind,
} from "./e2e-driver-core";

/** M63zs-T2 / FR137, FR141: the loop driver core, driven by fake steps that record call order. */

const FEATURES = ["a", "b", "c"];
const ok = { finished: true };

interface Script {
  run?: Array<RunResult>;
  diagnose?: Array<Record<string, unknown>>;
  planFix?: Array<Record<string, unknown>>;
  build?: Array<MilestoneResult>;
  review?: Array<MilestoneResult>;
  restart?: Array<Record<string, unknown>>;
}

function harness(script: Script, over: Partial<DriverDeps> & { branchOk?: () => boolean } = {}) {
  const calls: string[] = [];
  const alerts: string[] = [];
  const logCalls: string[] = [];
  const addRuns: any[] = [];
  const sets: any[] = [];
  const stepLines: any[] = [];
  let ends: string[] = [];
  const q = (name: keyof Script, def: any) => {
    const list = [...((script[name] as any[]) ?? [])];
    return () => (list.length ? list.shift() : def);
  };
  const nextRun = q("run", { finished: true, result: "pass", runId: "r" });
  const nextDiag = q("diagnose", { finished: true, fixProposed: true, diagnosisPath: "d" });
  const nextPlan = q("planFix", { finished: true, milestone: "M1" });
  const nextBuild = q("build", { finished: true, status: "REVIEW" });
  const nextReview = q("review", { finished: true, status: "DONE" });
  const nextRestart = q("restart", { finished: true });
  const steps: DriverSteps = {
    run: async (f) => (calls.push(`run:${f}`), nextRun()),
    diagnose: async (id) => (calls.push(`diagnose:${id}`), nextDiag()),
    planFix: async (id, r) => (calls.push(`plan-fix:${id}:${r}`), nextPlan()),
    build: async (m) => (calls.push(`build:${m}`), nextBuild()),
    review: async (m) => (calls.push(`review:${m}`), nextReview()),
    restart: async (f, mv) => (calls.push(`restart:${f}:${mv}`), nextRestart()),
    branchCheck: async () => {
      const good = over.branchOk ? over.branchOk() : true;
      return good ? { ok: true } : { ok: false, reason: "on main" };
    },
  };
  const deps: DriverDeps = {
    steps,
    roundLog: {
      addRun: async (e) => void addRuns.push(e),
      set: async (id, f) => void sets.push([id, f]),
      step: async (id, s, a, o) => void stepLines.push([id, s, a, o]),
      end: async (r) => void ends.push(r),
    },
    alert: async (t) => void alerts.push(t),
    features: FEATURES,
    stopRequested: () => false,
    log: (l) => void logCalls.push(l),
    ...over,
  };
  return { deps, calls, alerts, addRuns, sets, stepLines, ends: () => ends };
}

const fail = (id: string): RunResult => ({ finished: true, result: "fail", runId: id });
const pass = (id: string): RunResult => ({ finished: true, result: "pass", runId: id });

describe("runLoop order", () => {
  it("passes move to the next feature in file order", async () => {
    const h = harness({ run: [pass("1"), pass("2"), pass("3")] });
    const out = await runLoop(h.deps);
    expect(h.calls).toEqual(["run:a", "run:b", "run:c"]);
    expect(out.kind).toBe("end-condition");
    expect(out.streak).toBe(3);
  });

  it("end condition: one alert, one round-log end, asks about the real server", async () => {
    const h = harness({ run: [pass("1"), pass("2"), pass("3")] });
    const out = await runLoop(h.deps);
    expect(h.alerts).toEqual([out.alertText]);
    expect(h.ends().length).toBe(1);
    expect(out.alertText.toLowerCase()).toContain("restart");
    expect(h.addRuns.length).toBe(3);
  });

  it("the full fail chain, then re-run of the same feature", async () => {
    const h = harness({
      run: [pass("1"), fail("2"), pass("3"), pass("4"), pass("5")],
      build: [{ finished: true, status: "IN_PROGRESS" }, { finished: true, status: "REVIEW" }],
      review: [{ finished: true, status: "REVIEW" }, { finished: true, status: "DONE" }],
    });
    const out = await runLoop(h.deps);
    expect(h.calls).toEqual([
      "run:a",
      "run:b",
      "diagnose:2",
      "plan-fix:2:1",
      "build:M1",
      "build:M1",
      "review:M1",
      "review:M1",
      "restart:b:true",
      "run:b",
      "run:c",
      "run:a",
    ]);
    expect(out.kind).toBe("end-condition");
    expect(out.round).toBe(1);
    expect(h.sets).toEqual([
      ["2", { diagnosis: "d" }],
      ["2", { milestone: "M1" }],
    ]);
  });

  it("a new fix resets the streak", async () => {
    const h = harness({ run: [pass("1"), pass("2"), fail("3"), pass("4"), pass("5"), pass("6")] });
    const out = await runLoop(h.deps);
    expect(h.calls.filter((c) => c.startsWith("run:")).length).toBe(6);
    expect(out.kind).toBe("end-condition");
  });

  it("start at build begins with build, review, restart with move-aside, then run", async () => {
    const h = harness(
      { run: [pass("1"), pass("2"), pass("3")] },
      { start: { at: "build", milestone: "M9", feature: "b" }, round: 2 },
    );
    const out = await runLoop(h.deps);
    expect(h.calls.slice(0, 5)).toEqual(["build:M9", "review:M9", "restart:b:true", "run:b", "run:c"]);
    expect(out.round).toBe(3);
  });

  it("build reaching DONE skips review", async () => {
    const h = harness({ run: [fail("1")], build: [{ finished: true, status: "DONE" }] }, { maxRounds: 5 });
    h.deps.stopRequested = () => h.calls.includes("run:a") && h.calls.filter((c) => c === "run:a").length > 1;
    await runLoop(h.deps);
    expect(h.calls).not.toContain("review:M1");
  });
});

describe("runLoop stops", () => {
  async function stopCase(script: Script, over: Partial<DriverDeps> & { branchOk?: () => boolean } = {}, kind: StopKind) {
    const h = harness(script, over);
    const out = await runLoop(h.deps);
    expect(out.kind).toBe(kind);
    expect(h.alerts.length).toBe(1);
    expect(h.alerts[0]).toBe(out.alertText);
    expect(h.ends().length).toBe(1);
    expect(out.alertText.length).toBeLessThan(400);
    return { h, out };
  }

  it("no-fix", async () => {
    const { h } = await stopCase({ run: [fail("1")], diagnose: [{ finished: true, fixProposed: false }] }, {}, "no-fix");
    expect(h.calls).toEqual(["run:a", "diagnose:1"]);
  });

  it("real-server-busy", async () => {
    const { h } = await stopCase(
      { run: [fail("1")], diagnose: [{ finished: true, fixProposed: true, realServerBusy: true }] },
      {},
      "real-server-busy",
    );
    expect(h.calls).toEqual(["run:a", "diagnose:1"]);
  });

  it("round-limit is checked after diagnosis and before plan-fix", async () => {
    const { h } = await stopCase({ run: [fail("1")] }, { round: 5, maxRounds: 5 }, "round-limit");
    expect(h.calls).toEqual(["run:a", "diagnose:1"]);
  });

  it("milestone-blocked from build", async () => {
    const { h } = await stopCase({ run: [fail("1")], build: [{ finished: true, status: "BLOCKED" }] }, {}, "milestone-blocked");
    expect(h.calls).toEqual(["run:a", "diagnose:1", "plan-fix:1:1", "build:M1"]);
  });

  it("milestone-blocked from review", async () => {
    await stopCase({ run: [fail("1")], review: [{ finished: true, status: "BLOCKED" }] }, {}, "milestone-blocked");
  });

  it("session-limit when more than the allowed sessions are used", async () => {
    const stuck = { finished: true, status: "IN_PROGRESS" };
    const { h } = await stopCase(
      { run: [fail("1")], build: Array(10).fill(stuck) },
      { maxSessionsPerMilestone: 3 },
      "session-limit",
    );
    expect(h.calls.filter((c) => c.startsWith("build:")).length).toBe(3);
  });

  it("failed-twice after one retry", async () => {
    const { h, out } = await stopCase(
      { run: [{ finished: false, reason: "crash" }, { finished: false, reason: "timeout" }] },
      {},
      "failed-twice",
    );
    expect(h.calls).toEqual(["run:a", "run:a"]);
    expect(out.reason).toContain("timeout");
  });

  it("one unfinished step is retried and then carries on", async () => {
    const h = harness({
      run: [{ finished: false, reason: "crash" }, pass("1"), pass("2"), pass("3")],
    });
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("end-condition");
    expect(h.calls.slice(0, 2)).toEqual(["run:a", "run:a"]);
  });

  it("a successful step resets the failure count", async () => {
    const h = harness({
      run: [fail("1")],
      build: [{ finished: false, reason: "x" }, { finished: true, status: "IN_PROGRESS" }, { finished: false, reason: "y" }, { finished: true, status: "REVIEW" }],
    });
    h.deps.stopRequested = () => h.calls.includes("restart:a:true");
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("stop-requested");
    expect(h.calls.filter((c) => c.startsWith("build:")).length).toBe(4);
  });

  it("on-main stops before any step starts", async () => {
    const { h } = await stopCase({}, { branchOk: () => false }, "on-main");
    expect(h.calls).toEqual([]);
  });

  it("stop-requested between steps", async () => {
    let n = 0;
    const { h, out } = await stopCase({ run: [pass("1")] }, { stopRequested: () => ++n > 1 }, "stop-requested");
    expect(h.calls).toEqual(["run:a"]);
    expect(out.alertText.toLowerCase()).toContain("kept");
  });

  it("stop-requested before a retry", async () => {
    let n = 0;
    const { h } = await stopCase({ run: [{ finished: false }] }, { stopRequested: () => ++n > 1 }, "stop-requested");
    expect(h.calls).toEqual(["run:a"]);
  });
});

describe("round log and alerts", () => {
  it("logs a step line per attempt and addRun with known fields", async () => {
    const h = harness({
      run: [{ finished: false, reason: "crash" }, { finished: true, result: "pass", runId: "7", codeCommit: "abc", runnerReason: "ok" }, pass("8"), pass("9")],
    });
    await runLoop(h.deps);
    expect(h.stepLines[0].slice(1, 3)).toEqual(["run", 1]);
    expect(h.stepLines[1].slice(1, 3)).toEqual(["run", 2]);
    expect(h.addRuns[0]).toEqual({ round: 0, feature: "a", runId: "7", codeCommit: "abc", result: "pass", runnerReason: "ok" });
  });

  it("alert texts are plain, short and fit every kind", () => {
    const kinds: StopKind[] = ["end-condition", "round-limit", "no-fix", "real-server-busy", "milestone-blocked", "failed-twice", "on-main", "stop-requested", "session-limit"];
    for (const k of kinds) {
      const t = alertText(k, { feature: "ordering", round: 3, step: "build", reason: "time limit", milestone: "M63zr" });
      expect(t.length).toBeGreaterThan(20);
      expect(t.length).toBeLessThan(400);
      expect(t).not.toMatch(/[\/\\]\w+\.\w+/);
    }
    expect(alertText("end-condition", {}).toLowerCase()).toContain("in a row");
  });

  it("alert texts stay under 400 characters even for very long reason, feature and milestone", () => {
    const kinds: StopKind[] = ["end-condition", "round-limit", "no-fix", "real-server-busy", "milestone-blocked", "failed-twice", "on-main", "stop-requested", "session-limit"];
    for (const k of kinds) {
      const t = alertText(k, { step: "run", reason: "x".repeat(2000), feature: "f".repeat(300), milestone: "M".repeat(300), round: 5 });
      expect(t.length).toBeLessThan(400);
    }
  });
});
