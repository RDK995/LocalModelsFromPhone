import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runLoop, type DriverDeps, type DriverSteps, type RunResult } from "./e2e-driver-core";
import { makeRoundLogSink, readRecheckCount, writeRecheckCount } from "./e2e-driver";

/** M63zzzzzi T2 / FR226: after every 5th built fix the loop re-runs, fresh, each feature that has passed at least once. */

const FEATURES = ["A", "B", "C"];

interface Opts {
  /** Scripted result per feature for each call, in order; when exhausted the `fallback` for that feature applies. */
  script?: Record<string, RunResult[]>;
  fallback?: Record<string, RunResult>;
  maxRuns?: number;
  over?: Partial<DriverDeps>;
  resumeOk?: boolean;
}

let n = 0;
const fail = (): RunResult => ({ finished: true, result: "fail", runId: `f${++n}`, codeCommit: "c1" });
const ok = (): RunResult => ({ finished: true, result: "pass", runId: `p${++n}`, codeCommit: "c1" });

function harness(o: Opts = {}) {
  const calls: string[] = [];
  const runArgs: Array<{ feature: string; opts?: { resumeFrom: string } }> = [];
  const addRuns: any[] = [];
  const counts: number[] = [];
  const scripts: Record<string, RunResult[]> = {};
  for (const [k, v] of Object.entries(o.script ?? {})) scripts[k] = [...v];
  let runs = 0;
  const steps: DriverSteps = {
    run: async (f, opts) => {
      runs++;
      calls.push(`run:${f}${opts ? ":resume" : ""}`);
      runArgs.push({ feature: f, opts });
      const s = scripts[f];
      if (s && s.length) return s.shift()!;
      return (o.fallback?.[f] ?? (f === "B" ? fail() : ok()));
    },
    diagnose: async (id) => (calls.push(`diagnose:${id}`), { finished: true, fixProposed: true, diagnosisPath: "d", faultStage: "s" }),
    planFix: async (id, r) => (calls.push(`plan-fix:${id}:${r}`), { finished: true, milestone: "M1" }),
    build: async (m) => (calls.push(`build:${m}`), { finished: true, status: "REVIEW" }),
    review: async (m) => (calls.push(`review:${m}`), { finished: true, status: "DONE" }),
    restart: async (f, mv) => (calls.push(`restart:${f}:${mv}`), { finished: true }),
    ...(o.resumeOk ? { decideResume: async () => ({ resume_ok: true, reason: "ok" }) } : {}),
    branchCheck: async () => ({ ok: true }),
  };
  const deps: DriverDeps = {
    steps,
    roundLog: { addRun: async (e) => void addRuns.push(e), set: async () => {}, step: async () => {}, end: async () => {} },
    alert: async () => {},
    features: FEATURES,
    stopRequested: () => runs >= (o.maxRuns ?? 20),
    log: () => {},
    maxRounds: 100,
    start: { at: "run", feature: "B" },
    onFixCount: (c) => void counts.push(c),
    ...o.over,
  };
  return { deps, calls, runArgs, addRuns, counts };
}

const runsOf = (calls: string[]) => calls.filter((c) => c.startsWith("run:"));

describe("re-check after every 5th built fix (FR226)", () => {
  it("runs a previously passed feature fresh after the 5th fix, not before, and restarts the count", async () => {
    const h = harness({ over: { passedBefore: ["A"] }, maxRuns: 17 });
    await runLoop(h.deps);
    // B x5 (fixes 1-5), then A re-check, B, B x4 more (fixes 1-4 of the next batch)...
    expect(runsOf(h.calls).slice(0, 7)).toEqual(["run:B", "run:B", "run:B", "run:B", "run:B", "run:A", "run:B"]);
    const reA = h.addRuns.filter((e) => e.feature === "A");
    expect(reA.length).toBeGreaterThanOrEqual(1);
    expect(reA[0].recheck).toBe(true);
    expect(h.runArgs[5].opts).toBeUndefined();
    expect(h.addRuns.filter((e) => e.feature === "B").every((e) => e.recheck === undefined)).toBe(true);
    expect(h.counts.slice(0, 6)).toEqual([1, 2, 3, 4, 5, 0]);
    // next batch: 4 fixes give no re-check, the 5th re-checks again
    const rs = runsOf(h.calls);
    expect(rs.filter((c) => c === "run:A").length).toBe(2);
    expect(rs.slice(5, 13)).toEqual(["run:A", "run:B", "run:B", "run:B", "run:B", "run:B", "run:A", "run:B"]);
    expect(h.counts.slice(6, 12)).toEqual([1, 2, 3, 4, 5, 0]);
  });

  it("a feature whose only pass was helped is not re-checked; a fresh pass in the loop is re-checked; passedBefore [A, C] re-checks both in order", async () => {
    // helped-only: A's only runs are helped
    const h1 = harness({
      script: { A: [{ finished: true, result: "pass", helped: 1, runId: "ha", codeCommit: "c1" }, { finished: true, result: "fail", helped: 1, runId: "hb", codeCommit: "c1" }] },
      fallback: { A: { finished: true, result: "fail", helped: 1, runId: "hz", codeCommit: "c1" } },
      over: { start: { at: "run", feature: "A" } },
      maxRuns: 12,
    });
    await runLoop(h1.deps);
    expect(h1.addRuns.some((e) => e.recheck)).toBe(false);
    expect(h1.counts).toContain(0);

    // passed during the loop: C passes fresh first, then B fails 5 times
    const h2 = harness({ over: { start: { at: "run", feature: "C" } }, maxRuns: 9, script: { C: [ok()] } });
    // after C passes the loop goes on to A (pass) then B (fail...): A and C both passed fresh
    await runLoop(h2.deps);
    const rc2 = h2.addRuns.filter((e) => e.recheck).map((e) => e.feature);
    expect(rc2).toEqual(["A", "C"].slice(0, rc2.length));
    expect(rc2.length).toBeGreaterThan(0);

    const h3 = harness({ over: { passedBefore: ["A", "C"] }, maxRuns: 9 });
    await runLoop(h3.deps);
    expect(h3.addRuns.filter((e) => e.recheck).map((e) => e.feature)).toEqual(["A", "C"]);
    expect(runsOf(h3.calls).slice(5, 8)).toEqual(["run:A", "run:C", "run:B"]);
  });

  it("fixesSinceRecheck 4 re-checks after the very next built fix; with nothing passed the count still restarts", async () => {
    const h = harness({ over: { passedBefore: ["A"], fixesSinceRecheck: 4 }, maxRuns: 3 });
    await runLoop(h.deps);
    expect(runsOf(h.calls).slice(0, 3)).toEqual(["run:B", "run:A", "run:B"]);
    expect(h.counts.slice(0, 2)).toEqual([5, 0]);

    const h2 = harness({ maxRuns: 6 });
    await runLoop(h2.deps);
    expect(h2.addRuns.some((e) => e.recheck)).toBe(false);
    expect(runsOf(h2.calls).slice(0, 6).every((c) => c === "run:B")).toBe(true);
    expect(h2.counts.slice(0, 6)).toEqual([1, 2, 3, 4, 5, 0]);
  });

  it("a failing re-check is an ordinary loop failure: diagnose, plan, build, review, restart, then the feature runs again; the rest of the queue is dropped", async () => {
    const h = harness({
      over: { passedBefore: ["A", "C"] },
      script: { A: [{ finished: true, result: "fail", runId: "reA", codeCommit: "c1" }] },
      fallback: { B: { finished: true, result: "fail", runId: "fb", codeCommit: "c1" } },
      maxRuns: 8,
    });
    await runLoop(h.deps);
    const i = h.calls.indexOf("run:A");
    expect(h.calls.slice(i, i + 7)).toEqual(["run:A", "diagnose:reA", "plan-fix:reA:6", "build:M1", "review:M1", "restart:A:true", "run:A"]);
    // C was queued behind A but never re-checked before A ran again
    expect(h.calls[i + 7]).not.toBe("run:C");
    expect(h.addRuns.find((e) => e.runId === "reA").recheck).toBe(true);
  });

  it("with the resume decision saying resume_ok, the re-check still runs fresh after a restart and the resume is dropped", async () => {
    const h = harness({ resumeOk: true, over: { passedBefore: ["A"], fixesSinceRecheck: 4 }, maxRuns: 3 });
    await runLoop(h.deps);
    expect(h.calls.slice(0, 7)).toEqual(["run:B", "diagnose:" + h.addRuns[0].runId, "plan-fix:" + h.addRuns[0].runId + ":1", "build:M1", "review:M1", "restart:B:true", "run:A"]);
    expect(h.runArgs[1].feature).toBe("A");
    expect(h.runArgs[1].opts).toBeUndefined();
    // the loop then goes on with B, fresh too (the resume was dropped)
    expect(h.runArgs[2].feature).toBe("B");
    expect(h.runArgs[2].opts).toBeUndefined();
  });

  it("the start-at-build fix counts and can trigger the re-check", async () => {
    const h = harness({ over: { passedBefore: ["A"], fixesSinceRecheck: 4, start: { at: "build", milestone: "M9", feature: "B" } }, maxRuns: 2 });
    await runLoop(h.deps);
    expect(h.calls.slice(0, 5)).toEqual(["build:M9", "review:M9", "restart:B:true", "run:A", "run:B"]);
    expect(h.counts.slice(0, 2)).toEqual([5, 0]);
  });
});

describe("driver: re-check in the round log and recheck.json", () => {
  let T: string;
  beforeEach(() => void (T = mkdtempSync(join(tmpdir(), "e2e-recheck-test-"))));
  afterEach(() => rmSync(T, { recursive: true, force: true }));

  it("the real round-log sink records a re-check run with its result and a Re-check line", async () => {
    const path = join(T, "round-log.md");
    const sink = makeRoundLogSink(path, () => undefined);
    await sink.addRun({ round: 5, feature: "A", runId: "r1", codeCommit: "c1", result: "pass", runnerReason: "fine", recheck: true });
    await sink.addRun({ round: 5, feature: "B", runId: "r2", codeCommit: "c1", result: "fail", runnerReason: "bad" });
    const text = readFileSync(path, "utf8");
    const entry = text.slice(text.indexOf("r1"), text.indexOf("r2"));
    expect(entry).toContain("- Result: pass");
    expect(entry).toContain("- Re-check: yes");
    expect(text.slice(text.indexOf("r2"))).not.toContain("Re-check");
  });

  it("readRecheckCount and writeRecheckCount round-trip; missing or bad files read as 0", () => {
    expect(readRecheckCount(T)).toBe(0);
    writeRecheckCount(T, 3);
    expect(readRecheckCount(T)).toBe(3);
    expect(JSON.parse(readFileSync(join(T, "recheck.json"), "utf8"))).toEqual({ fixes_since_recheck: 3 });
    for (const bad of ["not json", "{}", '{"fixes_since_recheck": -1}', '{"fixes_since_recheck": 1.5}', '{"fixes_since_recheck": "2"}']) {
      writeFileSync(join(T, "recheck.json"), bad);
      expect(readRecheckCount(T)).toBe(0);
    }
    mkdirSync(join(T, "x"));
    expect(readRecheckCount(join(T, "x"))).toBe(0);
  });
});
