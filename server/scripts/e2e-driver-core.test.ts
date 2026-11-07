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
  return { deps, calls, alerts, logCalls, addRuns, sets, stepLines, ends: () => ends };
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

  it("stop-requested during the retry attempt is a stop, not a second failure (F1)", async () => {
    const h = harness({ run: [{ finished: false, reason: "crash" }] });
    let flag = false;
    h.deps.stopRequested = () => flag;
    const steps = h.deps.steps;
    let n = 0;
    const origRun = steps.run;
    steps.run = async (f) => {
      const r = await origRun(f);
      if (++n === 2) flag = true;
      return n === 2 ? { finished: false, reason: "killed" } : r;
    };
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("stop-requested");
    expect(h.calls).toEqual(["run:a", "run:a"]);
    expect(h.alerts).toHaveLength(1);
    expect(h.alerts[0]).toContain("I stopped the loop as you asked");
  });

  it("plan-fix stop: a fix that needs a test's checks changed ends with fix-needs-test-change, no second attempt (F2a)", async () => {
    const { h, out } = await stopCase(
      { run: [fail("1")], planFix: [{ finished: true, stop: "it would change what a test checks" }] },
      {},
      "fix-needs-test-change",
    );
    expect(h.calls).toEqual(["run:a", "diagnose:1", "plan-fix:1:1"]);
    expect(out.alertText).toContain("it would change what a test checks");
    expect(out.reason).toContain("it would change what a test checks");
  });

  it("a finished plan with neither a milestone nor a stop never starts a build and is not a fix-needs-test-change stop (N1)", async () => {
    const { h, out } = await stopCase({ run: [fail("1")], planFix: [{ finished: true }, { finished: true }] }, {}, "failed-twice");
    expect(h.calls.some((c) => c.startsWith("build:") || c.startsWith("review:"))).toBe(false);
    expect(h.calls.filter((c) => c.startsWith("plan-fix:"))).toHaveLength(2);
    expect(out.kind).not.toBe("fix-needs-test-change");
  });

  it("session-limit counts working sessions (O1)", async () => {
    const stuck = { finished: true, status: "IN_PROGRESS" };
    const { out } = await stopCase({ run: [fail("1")], build: Array(10).fill(stuck) }, { maxSessionsPerMilestone: 3 }, "session-limit");
    expect(out.alertText).toContain("(3 working sessions)");
    expect(out.alertText).not.toContain("rounds so far");
  });
});

describe("pass streak and commits (O3)", () => {
  it("a pass on a different commit than the previous pass restarts the streak at 1", async () => {
    const p = (id: string, c: string): RunResult => ({ finished: true, result: "pass", runId: id, codeCommit: c });
    const h = harness({ run: [p("1", "c1"), p("2", "c1"), p("3", "c2"), p("4", "c2"), p("5", "c2")] });
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("end-condition");
    expect(h.calls.filter((c) => c.startsWith("run:")).length).toBe(5);
    expect(out.streak).toBe(3);
  });
});

describe("round log and alerts", () => {
  it("alert text for fix-needs-test-change says a test's checks would change, gives the clipped reason and asks (F2a)", () => {
    const t = alertText("fix-needs-test-change", { feature: "ordering", reason: "r".repeat(2000) });
    expect(t.toLowerCase()).toContain("test");
    expect(t.toLowerCase()).toContain("check");
    expect(t).toContain("rrr...");
    expect(t.length).toBeLessThan(400);
    expect(t.trim().endsWith("?")).toBe(true);
    expect(t).not.toContain("failed to finish");
  });

  it("real-server-busy text says the run stalled because the real server was busy, and asks when to re-run (F2b)", () => {
    const t = alertText("real-server-busy", { feature: "ordering" });
    expect(t.toLowerCase()).toContain("busy");
    expect(t.toLowerCase()).toContain("re-run");
    expect(t).not.toContain("change to your real server");
  });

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
    const kinds: StopKind[] = ["end-condition", "round-limit", "no-fix", "real-server-busy", "milestone-blocked", "failed-twice", "on-main", "stop-requested", "session-limit", "fix-needs-test-change"];
    for (const k of kinds) {
      const t = alertText(k, { feature: "ordering", round: 3, step: "build", reason: "time limit", milestone: "M63zr" });
      expect(t.length).toBeGreaterThan(20);
      expect(t.length).toBeLessThan(400);
      expect(t).not.toMatch(/[\/\\]\w+\.\w+/);
    }
    expect(alertText("end-condition", {}).toLowerCase()).toContain("in a row");
  });

  it("alert texts stay under 400 characters even for very long reason, feature and milestone", () => {
    const kinds: StopKind[] = ["end-condition", "round-limit", "no-fix", "real-server-busy", "milestone-blocked", "failed-twice", "on-main", "stop-requested", "session-limit", "fix-needs-test-change"];
    for (const k of kinds) {
      const t = alertText(k, { step: "run", reason: "x".repeat(2000), feature: "f".repeat(300), milestone: "M".repeat(300), round: 5 });
      expect(t.length).toBeLessThan(400);
    }
  });
});

describe("hard stops from a session (FR142 (3), AC140)", () => {
  it("a signed-out build ends the loop at once: one build call, one alert", async () => {
    const h = harness({ run: [fail("1")], build: [{ finished: false, reason: "build session exited with status 1", hardStop: { kind: "signed-out" } }] });
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("signed-out");
    expect(h.calls.filter((c) => c.startsWith("build:"))).toHaveLength(1);
    expect(out.alertText).toContain("sign in to Claude again");
    expect(h.alerts).toEqual([out.alertText]);
    expect(h.ends()).toHaveLength(1);
  });

  it("an out-of-usage build ends the loop at once with the reset time in the alert", async () => {
    const h = harness({ run: [fail("1")], build: [{ finished: false, reason: "x", hardStop: { kind: "out-of-usage", resetAt: "5pm" } }] });
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("out-of-usage");
    expect(h.calls.filter((c) => c.startsWith("build:"))).toHaveLength(1);
    expect(out.alertText).toContain("out of usage");
    expect(out.alertText).toContain("5pm");
    expect(h.alerts).toHaveLength(1);
  });

  it("alertText for the two hard stops is plain and short, and the usage one omits the reset when unknown", () => {
    expect(alertText("signed-out", {})).toContain("sign in to Claude again");
    expect(alertText("out-of-usage", {})).toContain("out of usage");
    expect(alertText("out-of-usage", {})).not.toContain("resets");
    expect(alertText("out-of-usage", { resetAt: "5pm (Europe/London)" })).toContain("It resets 5pm (Europe/London).");
    expect(alertText("signed-out", {}).length).toBeLessThan(400);
    expect(alertText("out-of-usage", { resetAt: "5pm" }).length).toBeLessThan(400);
  });
});

describe("harness-missing hard stop (FR145, M63zy-AC2)", () => {
  it("a build that reports harness-missing ends the loop at once: one build call, one plain alert", async () => {
    const h = harness({ run: [fail("1")], build: [{ finished: false, reason: "harness folder missing", hardStop: { kind: "harness-missing" } }] });
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("harness-missing");
    expect(h.calls.filter((c) => c.startsWith("build:"))).toHaveLength(1);
    expect(h.alerts).toEqual([out.alertText]);
    expect(h.ends()).toHaveLength(1);
  });

  it("alertText is two short plain sentences with no file names", () => {
    const t = alertText("harness-missing", {});
    expect(t).toContain("harness");
    expect(t.length).toBeLessThan(400);
    expect(t).not.toMatch(/SKILL|\.md|\/|--/);
  });
});

describe("hard stops name the step that hit them (FR142 (3))", () => {
  it("a signed-out diagnose stops at once; the outcome reason and the round log end name the diagnose step", async () => {
    const h = harness({ run: [fail("1")], diagnose: [{ finished: false, reason: "diagnose session said Claude is not signed in", hardStop: { kind: "signed-out" } }] });
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("signed-out");
    expect(h.calls.filter((c) => c.startsWith("diagnose:"))).toHaveLength(1);
    expect(h.calls.some((c) => c.startsWith("plan-fix:"))).toBe(false);
    expect(out.reason).toContain("diagnose");
    expect(h.ends()).toEqual([out.reason]);
    expect(h.stepLines.filter((l) => l[1] === "diagnose")).toHaveLength(1);
    expect(h.alerts).toHaveLength(1);
  });

  it("an out-of-usage review names the review step and is never retried", async () => {
    const h = harness({ run: [fail("1")], review: [{ finished: false, reason: "x", hardStop: { kind: "out-of-usage" } }] });
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("out-of-usage");
    expect(h.calls.filter((c) => c.startsWith("review:"))).toHaveLength(1);
    expect(out.reason).toContain("review");
    expect(out.alertText).not.toContain("resets");
  });
});

describe("information-only phone updates (M63zv / FR142)", () => {
  type Sent = { kind: "problem" | "fix"; text: string };
  function withUpdate(
    script: Script,
    update?: (text: string) => Promise<{ ok: boolean; detail: string }>,
    over: Partial<DriverDeps> = {},
  ) {
    const h = harness(script, over);
    const notes: Array<[string, string, string]> = [];
    const texts: string[] = [];
    h.deps.roundLog.note = async (id, kind, outcome) => {
      h.calls.push(`note:${kind}`);
      notes.push([id, kind, outcome]);
    };
    if (update) {
      h.deps.update = async (text) => {
        h.calls.push("update");
        texts.push(text);
        return update(text);
      };
    }
    return { ...h, notes, texts };
  }
  const chain: Script = {
    run: [fail("2"), pass("3"), pass("4"), pass("5")],
    diagnose: [{ finished: true, fixProposed: true, diagnosisPath: "d", update: "The save button did nothing. Probably a missing handler." }],
    planFix: [{ finished: true, milestone: "M1", update: "Wire up the handler so save works." }],
  };
  const sentOk = async () => ({ ok: true, detail: "ok" });

  it("(a) sends the problem update after diagnose and the fix update after plan-fix, in order", async () => {
    const h = withUpdate(chain, sentOk);
    const base = await runLoop(harness(chain).deps);
    const out = await runLoop(h.deps);
    expect(h.texts).toEqual(["The save button did nothing. Probably a missing handler.", "Wire up the handler so save works."]);
    expect(h.calls.filter((c) => c !== "note:problem" && c !== "note:fix").slice(0, 8)).toEqual([
      "run:a",
      "diagnose:2",
      "update",
      "plan-fix:2:1",
      "update",
      "build:M1",
      "review:M1",
      "restart:a:true",
    ]);
    expect(h.notes.map((n) => [n[1], n[2]])).toEqual([
      ["problem", "sent: The save button did nothing. Probably a missing handler."],
      ["fix", "sent: Wire up the handler so save works."],
    ]);
    expect(out.kind).toBe(base.kind);
    expect(out.round).toBe(base.round);
  });

  it("(b) missing or blank update text uses a plain fallback with no question", async () => {
    const h = withUpdate(
      { run: [fail("2"), pass("3"), pass("4"), pass("5")], diagnose: [{ finished: true, fixProposed: true, diagnosisPath: "d", update: "   " }] },
      sentOk,
    );
    await runLoop(h.deps);
    expect(h.texts.length).toBe(2);
    for (const t of h.texts) {
      expect(t.length).toBeGreaterThan(0);
      expect(t).not.toContain("?");
    }
    expect(h.texts[0]).toContain("a");
  });

  it("clips a long update to 600 characters", async () => {
    const h = withUpdate({ ...chain, diagnose: [{ finished: true, fixProposed: true, diagnosisPath: "d", update: "x".repeat(2000) }] }, sentOk);
    await runLoop(h.deps);
    expect(h.texts[0].length).toBeLessThanOrEqual(600);
  });

  it("(c) a not-ok send and a throwing send are noted as not sent and the loop goes on", async () => {
    const base = await runLoop(harness(chain).deps);
    const bad = withUpdate(chain, async () => ({ ok: false, detail: "phone offline" }));
    const out1 = await runLoop(bad.deps);
    expect(bad.notes.map((n) => n[2])).toEqual(["not sent: phone offline", "not sent: phone offline"]);
    expect(out1.kind).toBe(base.kind);
    expect(bad.alerts.length).toBe(1);
    expect(bad.logCalls.some((l) => l.includes("phone offline"))).toBe(true);

    const boom = withUpdate(chain, async () => {
      throw new Error("kaboom");
    });
    const out2 = await runLoop(boom.deps);
    expect(boom.notes.map((n) => n[2])).toEqual(["not sent: kaboom", "not sent: kaboom"]);
    expect(out2.kind).toBe(base.kind);
    expect(out2.round).toBe(base.round);
  });

  it("a note that throws does not stop the loop", async () => {
    const h = withUpdate(chain, sentOk);
    h.deps.roundLog.note = async () => {
      throw new Error("log broke");
    };
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("end-condition");
    expect(h.logCalls.some((l) => l.includes("log broke"))).toBe(true);
  });

  it("(d) a no-fix diagnosis still sends the problem update, then stops no-fix with its usual alert", async () => {
    const script: Script = { run: [fail("2")], diagnose: [{ finished: true, fixProposed: false, diagnosisPath: "d", update: "Nothing safe to fix." }] };
    const h = withUpdate(script, sentOk);
    const plain = harness(script);
    const out = await runLoop(h.deps);
    const ref = await runLoop(plain.deps);
    expect(h.texts).toEqual(["Nothing safe to fix."]);
    expect(out.kind).toBe("no-fix");
    expect(h.alerts).toEqual(plain.alerts);
    expect(ref.kind).toBe("no-fix");
  });

  it("(e) a plan that returns a stop sends no fix update", async () => {
    const h = withUpdate({ run: [fail("2")], planFix: [{ finished: true, stop: "needs a test change" }] }, sentOk);
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("fix-needs-test-change");
    expect(h.notes.map((n) => n[1])).toEqual(["problem"]);
    expect(h.texts.length).toBe(1);
  });

  it("(f) with no update dep the loop behaves as before", async () => {
    const h = withUpdate(chain);
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("end-condition");
    expect(h.notes).toEqual([]);
    expect(h.calls).not.toContain("update");
  });
});
