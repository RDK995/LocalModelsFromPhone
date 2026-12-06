import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createSteps, makeRoundLogSink, type StepsConfig } from "./e2e-driver";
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

// ---- M63zzzzzzg T3: the real driver's replay step (fake replay command)

describe("createSteps replay step (FR244)", () => {
  const SERVER_DIR = resolve(import.meta.dir, "..");
  let T: string;
  let repo: string;

  const exe = (name: string, body: string): string => {
    const p = join(T, name);
    writeFileSync(p, `#!/bin/sh\n${body}\n`);
    chmodSync(p, 0o755);
    return p;
  };

  /** A fake replay command: records its arguments, then writes `json` (when given) to <out-dir>/replay.json. */
  const fakeReplay = (json: string | null, code = 0): string =>
    exe(
      "replay-cmd",
      `printf '%s\\n' "$@" > "${T}/replay-args"
prev=""
out=""
for a in "$@"; do
  if [ "$prev" = "--out-dir" ]; then out="$a"; fi
  prev="$a"
done
mkdir -p "$out"
${json === null ? "" : `cat > "$out/replay.json" <<'JSON'\n${json}\nJSON`}
exit ${code}`,
    );

  const config = (replayCmd: string): StepsConfig =>
    ({
      repoRoot: repo,
      serverDir: SERVER_DIR,
      stateDir: join(T, "state"),
      evidenceDir: join(repo, ".harness", "evidence", "e2e"),
      roundLogPath: join(repo, ".harness", "evidence", "e2e", "round-log.md"),
      featuresPath: join(repo, "features.json"),
      claudeBin: exe("claude", `printf '%s\\n' "$@" > "${T}/claude-args"\nexit 0`),
      runnerCmd: ["true"],
      testServerCmd: ["true"],
      pluginDir: join(T, "plugin"),
      knownGoodReplayCmd: [replayCmd],
    }) as StepsConfig;

  beforeEach(() => {
    T = mkdtempSync(join(tmpdir(), "e2e-replay-step-"));
    repo = join(T, "repo");
    mkdirSync(join(repo, ".harness"), { recursive: true });
    const g = (...a: string[]) => Bun.spawnSync(["git", "-c", "user.email=t@t", "-c", "user.name=t", ...a], { cwd: repo });
    g("init", "-q", "-b", "work");
    g("commit", "-q", "--allow-empty", "-m", "first");
  });
  afterEach(() => rmSync(T, { recursive: true, force: true }));

  it("a passing replay gives result pass and gets --feature and --out-dir under the evidence folder", async () => {
    const cfg = config(fakeReplay(JSON.stringify({ feature: "f1", pass: true, reason: "replay passed", durationMs: 4200, refusals: [] })));
    const r = await createSteps(cfg).steps.replay!("f1");
    expect(r.finished).toBe(true);
    expect(r.result).toBe("pass");
    expect(r.refusals).toEqual([]);
    expect(r.reason).toBe("replay passed");
    expect(r.durationMs).toBe(4200);
    expect(r.runId?.startsWith("replay-")).toBe(true);
    expect(r.codeCommit).toMatch(/^[0-9a-f]{40}$/);
    const args = readFileSync(join(T, "replay-args"), "utf8").split("\n");
    expect(args.slice(0, 2)).toEqual(["--feature", "f1"]);
    expect(args[args.indexOf("--out-dir") + 1]).toBe(join(cfg.evidenceDir, r.runId!));
  });

  it("refusals give result refused with gate, step and reason only", async () => {
    const json = JSON.stringify({
      feature: "f1",
      pass: false,
      reason: "1 step refused",
      durationMs: 900,
      refusals: [{ gate: "off-limits", step: "build-1", reason: "writes outside", extra: 1 }],
    });
    const r = await createSteps(config(fakeReplay(json, 1))).steps.replay!("f1");
    expect(r.finished).toBe(true);
    expect(r.result).toBe("refused");
    expect(r.refusals).toEqual([{ gate: "off-limits", step: "build-1", reason: "writes outside" }]);
    expect(r.reason).toBe("1 step refused");
  });

  it("a scripted-model failure with no gate refusal is refused too", async () => {
    const json = JSON.stringify({ feature: "f1", pass: false, reason: "a saved reply no longer fits", durationMs: 5, refusals: [] });
    const r = await createSteps(config(fakeReplay(json, 1))).steps.replay!("f1");
    expect(r.finished).toBe(true);
    expect(r.result).toBe("refused");
    expect(r.refusals).toEqual([]);
  });

  it("no replay.json gives not finished", async () => {
    const r = await createSteps(config(fakeReplay(null, 1))).steps.replay!("f1");
    expect(r.finished).toBe(false);
    expect(r.reason).toContain("replay.json");
    expect(r.runId?.startsWith("replay-")).toBe(true);
  });

  it("a reason starting 'the replay stopped:' gives not finished", async () => {
    const json = JSON.stringify({ feature: "f1", pass: false, reason: "the replay stopped: boom", durationMs: 5, refusals: [] });
    const r = await createSteps(config(fakeReplay(json, 1))).steps.replay!("f1");
    expect(r.finished).toBe(false);
    expect(r.reason).toContain("the replay stopped: boom");
  });

  it("a command that cannot start gives not finished", async () => {
    const r = await createSteps(config(join(T, "does-not-exist"))).steps.replay!("f1");
    expect(r.finished).toBe(false);
  });

  it("diagnose passes opts.replay to the session prompt, with each refusal line", async () => {
    const { steps } = createSteps(config(fakeReplay(null)));
    await steps.diagnose("replay-x", { replay: { refusals: [{ gate: "off-limits", step: "build-1", reason: "writes outside" }], reason: "1 step refused" } });
    const prompt = readFileSync(join(T, "claude-args"), "utf8");
    expect(prompt).toContain("known-good replay");
    expect(prompt).toContain("off-limits");
    expect(prompt).toContain("build-1");
    expect(prompt).toContain("writes outside");
  });

  it("the sink's addReplay writes one replay entry", async () => {
    const path = join(T, "round-log.md");
    const lines: string[] = [];
    const sink = makeRoundLogSink(path, (l) => lines.push(l), (id) => `folder/${id}/`);
    await sink.addReplay!({
      round: 2,
      feature: "f1",
      runId: "replay-1",
      codeCommit: "abc",
      result: "refused",
      refusals: [{ gate: "g", step: "s", reason: "r" }],
      reason: "why",
      durationMs: 1500,
    });
    await sink.addReplay!({ round: 2, feature: "f1", result: "pass", refusals: [] });
    const text = readFileSync(path, "utf8");
    expect(text.match(/^## Replay \d+$/gm)).toEqual(["## Replay 1"]);
    expect(text).toContain("- Run folder: folder/replay-1/");
    expect(text).toContain("- Result: refused (1 refusals)");
    expect(text).toContain("- Duration: 1.5 s");
    expect(text).toContain("- Refusal: gate g | step s | reason r");
    expect(lines).toEqual([]);
  });
});

describe("createSteps replay step without known-good replies", () => {
  it("the default command is not run for a feature with no known-good folder; the step passes with a plain reason", async () => {
    const T = mkdtempSync(join(tmpdir(), "e2e-replay-none-"));
    try {
      const repo = join(T, "repo");
      mkdirSync(join(repo, ".harness"), { recursive: true });
      const cfg = {
        repoRoot: repo,
        serverDir: resolve(import.meta.dir, ".."),
        stateDir: join(T, "state"),
        evidenceDir: join(repo, ".harness", "evidence", "e2e"),
        roundLogPath: join(repo, "round-log.md"),
        featuresPath: join(repo, "features.json"),
        claudeBin: "true",
        runnerCmd: ["true"],
        testServerCmd: ["true"],
      } as StepsConfig;
      const r = await createSteps(cfg).steps.replay!("no-such-feature");
      expect(r.finished).toBe(true);
      expect(r.result).toBe("pass");
      expect(r.reason).toContain("no known-good replies");
    } finally {
      rmSync(T, { recursive: true, force: true });
    }
  });
});
