import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { driverCodeFingerprint, freshCopyArgs, runStartFromArgs, parseArgs } from "./e2e-driver";
import { alertText, runLoop, type DriverDeps, type DriverSteps, type RunResult } from "./e2e-driver-core";

/** M63zzzzzn-T2 / FR230 (1): the driver stops on its old in-memory code and hands over to a fresh copy; fake steps and a temp dir only. */

const FEATURES = ["a", "b"];
const pass = (id: string): RunResult => ({ finished: true, result: "pass", runId: id });
const fail = (id: string): RunResult => ({ finished: true, result: "fail", runId: id });

function harness(opts: { runs: RunResult[]; codeChanged?: () => boolean; start?: DriverDeps["start"] }) {
  const calls: string[] = [];
  const alerts: string[] = [];
  const ends: string[] = [];
  const runs = [...opts.runs];
  const steps: DriverSteps = {
    run: async (f, o) => (calls.push(o ? `run:${f}:resume-from:${o.resumeFrom}` : `run:${f}`), runs.shift() ?? pass("r")),
    diagnose: async (id) => (calls.push(`diagnose:${id}`), { finished: true, fixProposed: true, faultStage: "task" }),
    planFix: async () => ({ finished: true, milestone: "M1" }),
    build: async () => ({ finished: true, status: "DONE" }),
    review: async () => ({ finished: true, status: "DONE" }),
    restart: async (f, mv, runId) => (calls.push(`restart:${f}:${mv}:${runId ?? "-"}`), { finished: true }),
    branchCheck: async () => ({ ok: true }),
    decideResume: async () => ({ resume_ok: true, reason: "r" }),
    replayGate: async () => ({ ok: true }),
  };
  const deps: DriverDeps = {
    steps,
    roundLog: { addRun: async () => {}, set: async () => {}, step: async () => {}, end: async (r) => void ends.push(r) },
    alert: async (t) => void alerts.push(t),
    features: FEATURES,
    stopRequested: () => false,
    log: () => {},
    start: opts.start,
    ...(opts.codeChanged ? { codeChanged: opts.codeChanged } : {}),
  };
  return { deps, calls, alerts, ends };
}

describe("code-changed stop in the loop", () => {
  it("a hook that turns true before a run step stops with code-changed, feature, round and resume point; no alert, no round-log end", async () => {
    let n = 0;
    // false for the first run, true before the run that follows the fix (resume pending)
    const h = harness({ runs: [fail("r1")], codeChanged: () => ++n > 1 });
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("code-changed");
    expect(out.feature).toBe("a");
    expect(out.round).toBe(1);
    expect(out.resumeFrom).toBe("r1");
    expect(h.calls).toEqual(["run:a", "diagnose:r1"]);
    expect(h.alerts).toEqual([]);
    expect(h.ends).toEqual([]);
  });

  it("true at once: no run is started and there is no resume point", async () => {
    const h = harness({ runs: [], codeChanged: () => true });
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("code-changed");
    expect(out.feature).toBe("a");
    expect(out.resumeFrom).toBeUndefined();
    expect(h.calls).toEqual([]);
    expect(h.alerts).toEqual([]);
  });

  it("hook false or absent: the loop runs as today", async () => {
    for (const hook of [undefined, () => false]) {
      const h = harness({ runs: [pass("r1"), pass("r2")], codeChanged: hook });
      const out = await runLoop(h.deps);
      expect(out.kind).toBe("end-condition");
      expect(h.alerts.length).toBe(1);
      expect(h.ends.length).toBe(1);
    }
  });

  it("alertText has a plain case for code-changed", () => {
    expect(alertText("code-changed", {}).length).toBeGreaterThan(0);
  });
});

describe("--resume-from start", () => {
  it("DriverStart run with resumeFrom: the first run step is resumed", async () => {
    const h = harness({ runs: [pass("r2"), pass("r3")], start: { at: "run", feature: "b", resumeFrom: "r1" } });
    await runLoop(h.deps);
    expect(h.calls[0]).toBe("run:b:resume-from:r1");
    expect(h.calls[1]).toBe("run:a");
  });

  it("the argument mapping: --feature with --resume-from gives a resumed run start; without --feature it is refused", () => {
    expect(runStartFromArgs(parseArgs(["--feature", "b", "--resume-from", "r1"]).values)).toEqual({ at: "run", feature: "b", resumeFrom: "r1" });
    expect(runStartFromArgs(parseArgs(["--feature", "b"]).values)).toEqual({ at: "run", feature: "b" });
    expect(runStartFromArgs(parseArgs([]).values)).toBeUndefined();
    expect(() => runStartFromArgs(parseArgs(["--resume-from", "r1"]).values)).toThrow(/--resume-from/);
  });
});

describe("fresh copy arguments", () => {
  it("keeps other options, drops the old position options, names feature, round and resume point", () => {
    const args = freshCopyArgs(
      ["--state-dir", "s", "--feature", "x", "--round", "1", "--start-at", "build", "--milestone", "M", "--resume-run", "r0", "--resume-from", "r9", "--no-real-url", "--max-rounds", "7"],
      { feature: "b", round: 3, resumeFrom: "r4" },
    );
    expect(args).toEqual(["--state-dir", "s", "--no-real-url", "--max-rounds", "7", "--feature", "b", "--round", "3", "--resume-from", "r4"]);
  });

  it("no resume point: no --resume-from", () => {
    expect(freshCopyArgs(["--feature", "x", "--resume-from", "r9"], { feature: "b", round: 0 })).toEqual(["--feature", "b", "--round", "0"]);
  });
});

describe("driverCodeFingerprint", () => {
  let root: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "fp-"));
    mkdirSync(join(root, "scripts"));
    writeFileSync(join(root, "scripts", "entry.ts"), 'import { a } from "./a";\nexport const e = a;\n');
    writeFileSync(join(root, "scripts", "a.ts"), 'import { b } from "../b";\nexport const a = b;\n');
    writeFileSync(join(root, "b.ts"), "export const b = 1;\n");
    writeFileSync(join(root, "other.ts"), "export const o = 1;\n");
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it("changes when an imported file changes, not when an unrelated file does", () => {
    const entry = join(root, "scripts", "entry.ts");
    const before = driverCodeFingerprint(entry, root);
    expect(driverCodeFingerprint(entry, root)).toBe(before);
    writeFileSync(join(root, "other.ts"), "export const o = 2;\n");
    expect(driverCodeFingerprint(entry, root)).toBe(before);
    writeFileSync(join(root, "b.ts"), "export const b = 2;\n");
    expect(driverCodeFingerprint(entry, root)).not.toBe(before);
  });

  it("changes when the entry changes", () => {
    const entry = join(root, "scripts", "entry.ts");
    const before = driverCodeFingerprint(entry, root);
    writeFileSync(entry, 'import { a } from "./a";\nexport const e = a + 1;\n');
    expect(driverCodeFingerprint(entry, root)).not.toBe(before);
  });
});
