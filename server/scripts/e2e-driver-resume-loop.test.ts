import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createSteps, makeRoundLogSink, type StepsConfig } from "./e2e-driver";
import { alertText, runLoop, type DriverDeps, type DriverSteps, type RunResult } from "./e2e-driver-core";
import { decideAndRecordResume, mergeResumeIntoFixPlan, milestoneBaseline } from "./e2e-driver-resume";

/** M63zzzz-T4b / FR198 (5), (6): the driver resumes from the failed run's checkpoint when the decision says so, with fake steps only. */

const FEATURES = ["a", "b"];
const pass = (id: string, resumed?: boolean): RunResult => ({ finished: true, result: "pass", runId: id, ...(resumed ? { resumed } : {}) });
const fail = (id: string): RunResult => ({ finished: true, result: "fail", runId: id });

function harness(opts: { runs: RunResult[]; resumeOk?: boolean[]; gateOk?: boolean; withDecide?: boolean }) {
  const calls: string[] = [];
  const alerts: string[] = [];
  const addRuns: any[] = [];
  const runs = [...opts.runs];
  const decisions = [...(opts.resumeOk ?? [])];
  const steps: DriverSteps = {
    run: async (f, o) => (calls.push(o ? `run:${f}:resume-from:${o.resumeFrom}` : `run:${f}`), runs.shift() ?? pass("r")),
    diagnose: async (id) => (calls.push(`diagnose:${id}`), { finished: true, fixProposed: true, faultStage: "task" }),
    planFix: async () => ({ finished: true, milestone: "M1" }),
    build: async () => ({ finished: true, status: "DONE" }),
    review: async () => ({ finished: true, status: "DONE" }),
    restart: async (f, mv, runId) => (calls.push(`restart:${f}:${mv}:${runId ?? "-"}`), { finished: true }),
    branchCheck: async () => ({ ok: true }),
    ...(opts.withDecide === false
      ? {}
      : {
          decideResume: async (i: { faultStage: string | null }) => (calls.push(`decide:${i.faultStage}`), { resume_ok: decisions.shift() ?? false, reason: "r" }),
          replayGate: async () => (calls.push("gate"), opts.gateOk === false ? { ok: false, reason: "red" } : { ok: true }),
        }),
  };
  const deps: DriverDeps = {
    steps,
    roundLog: { addRun: async (e) => void addRuns.push(e), set: async () => {}, step: async () => {}, end: async () => {} },
    alert: async (t) => void alerts.push(t),
    features: FEATURES,
    stopRequested: () => false,
    log: () => {},
  };
  return { deps, calls, alerts, addRuns };
}

describe("resume in the loop", () => {
  it("resume_ok true: the gate runs, there is no restart, and the run is called with the failed run's id", async () => {
    const h = harness({ runs: [fail("r1"), pass("r2", true), pass("r3"), pass("r4"), pass("r5")], resumeOk: [true] });
    await runLoop(h.deps);
    expect(h.calls.slice(0, 5)).toEqual(["run:a", "diagnose:r1", "decide:task", "gate", "run:a:resume-from:r1"]);
  });

  it("resume_ok false: a restart with move-aside for the failed run and a plain fresh run, no resume-from", async () => {
    const h = harness({ runs: [fail("r1"), pass("r2"), pass("r3")], resumeOk: [false] });
    await runLoop(h.deps);
    expect(h.calls.slice(0, 5)).toEqual(["run:a", "diagnose:r1", "decide:task", "restart:a:true:r1", "run:a"]);
    expect(h.calls.some((c) => c.includes("resume-from") || c === "gate")).toBe(false);
  });

  it("steps without decideResume behave as before: restart, fresh run", async () => {
    const h = harness({ runs: [fail("r1"), pass("r2"), pass("r3")], withDecide: false });
    await runLoop(h.deps);
    expect(h.calls.slice(0, 4)).toEqual(["run:a", "diagnose:r1", "restart:a:true:r1", "run:a"]);
  });

  it("a failing gate stops with replay-failed and one plain alert; no run is started", async () => {
    const h = harness({ runs: [fail("r1")], resumeOk: [true], gateOk: false });
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("replay-failed");
    expect(h.alerts).toEqual([alertText("replay-failed", {})]);
    expect(h.alerts[0]).toBe("Stopped: the saved plan or red-test replays fail on the new code, so the resumed run would not be trusted.");
    expect(h.calls).toEqual(["run:a", "diagnose:r1", "decide:task", "gate"]);
  });

  it("a resumed pass is passed from checkpoint, does not move the streak, and the next run is fresh; a fresh pass counts", async () => {
    const h = harness({ runs: [fail("r1"), pass("r2", true), pass("r3"), pass("r4")], resumeOk: [true] });
    const out = await runLoop(h.deps);
    expect(h.calls).toEqual([
      "run:a", "diagnose:r1", "decide:task", "gate", "run:a:resume-from:r1",
      "restart:a:true:r2", "run:a", "run:b",
    ]);
    expect(h.addRuns.map((e) => !!e.fromCheckpoint)).toEqual([false, true, false, false]);
    // two fresh passes in a row end the loop; the resumed pass was not one of them
    expect(out.kind).toBe("end-condition");
    expect(out.streak).toBe(2);
  });
});

describe("the round log notes a pass from a checkpoint", () => {
  it("the run's reason starts with passed from checkpoint", async () => {
    const dir = mkdtempSync(join(tmpdir(), "e2e-resume-log-"));
    try {
      const path = join(dir, "round-log.md");
      const { createRoundLog } = await import("./e2e-round-log");
      createRoundLog(path);
      const sink = makeRoundLogSink(path, () => {});
      await sink.addRun({ round: 1, feature: "a", runId: "r2", codeCommit: "abc", result: "pass", runnerReason: "PASS a: ok", fromCheckpoint: true });
      expect(readFileSync(path, "utf8")).toContain("passed from checkpoint: PASS a: ok");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("decideAndRecordResume", () => {
  let T: string;
  beforeEach(() => {
    T = mkdtempSync(join(tmpdir(), "e2e-resume-decide-"));
  });
  afterEach(() => rmSync(T, { recursive: true, force: true }));

  const setup = (baseline: unknown = "abc123 on branch-x") => {
    const state = join(T, "state.json");
    writeFileSync(state, JSON.stringify({ milestones: [{ id: "M1", baseline }] }));
    const plan = join(T, "fix-plan.json");
    writeFileSync(plan, JSON.stringify({ milestone: "M1", phone_update: "keep me", extra: [1] }));
    return { state, plan };
  };
  const preview = { checkpointFound: true, resumable: true, reason: "ok", stuckStage: "working" };
  const decide = (o: { files?: string[] | undefined; faultStage: any; state: string; plan: string; baselines?: string[] }) =>
    decideAndRecordResume({
      runId: "r1", milestone: "M1", faultStage: o.faultStage, fixPlanPath: o.plan, statePath: o.state,
      changedFiles: (b) => (o.baselines?.push(b), o.files),
      preview: () => preview,
    });

  it("merges resume_ok, resume_reason and fault_stage into fix-plan.json, keeping the other fields; baseline is the first token", () => {
    const { state, plan } = setup();
    const baselines: string[] = [];
    const d = decide({ files: ["server/src/jobs/other.ts"], faultStage: "task", state, plan, baselines });
    expect(d.resume_ok).toBe(true);
    expect(baselines).toEqual(["abc123"]);
    const j = JSON.parse(readFileSync(plan, "utf8"));
    expect(j).toMatchObject({ milestone: "M1", phone_update: "keep me", extra: [1], resume_ok: true, fault_stage: "task" });
    expect(typeof j.resume_reason).toBe("string");
  });

  it("a fault in questions, or a changed featurePlan.ts, or a missing fault_stage, gives resume_ok false", () => {
    for (const [faultStage, files] of [["questions", []], ["task", ["server/src/jobs/featurePlan.ts"]], [null, []]] as const) {
      const { state, plan } = setup();
      expect(decide({ files: [...files], faultStage, state, plan }).resume_ok).toBe(false);
      expect(JSON.parse(readFileSync(plan, "utf8")).resume_ok).toBe(false);
    }
  });

  it("no baseline or an unreadable diff gives resume_ok false and still writes the fields", () => {
    const a = setup(null);
    expect(decide({ files: [], faultStage: "task", state: a.state, plan: a.plan }).resume_ok).toBe(false);
    const b = setup();
    expect(decide({ files: undefined, faultStage: "task", state: b.state, plan: b.plan }).resume_ok).toBe(false);
    expect(JSON.parse(readFileSync(b.plan, "utf8")).resume_reason).toContain("could not tell");
  });

  it("milestoneBaseline and mergeResumeIntoFixPlan on bad input", () => {
    expect(milestoneBaseline(join(T, "nope.json"), "M1")).toBeUndefined();
    expect(mergeResumeIntoFixPlan(join(T, "nope.json"), { resume_ok: false, resume_reason: "x", fault_stage: null })).toBe(false);
  });
});

describe("real steps", () => {
  const SERVER_DIR = resolve(import.meta.dir, "..");
  let T: string;
  let repo: string;
  const exe = (name: string, body: string) => {
    const p = join(T, name);
    writeFileSync(p, `#!/bin/sh\n${body}\n`);
    chmodSync(p, 0o755);
    return p;
  };
  const config = (over: Partial<StepsConfig> = {}): StepsConfig => ({
    repoRoot: repo,
    serverDir: SERVER_DIR,
    stateDir: join(T, "state"),
    evidenceDir: join(repo, ".harness", "evidence", "e2e"),
    roundLogPath: join(repo, "round-log.md"),
    featuresPath: join(repo, "features.json"),
    claudeBin: exe("claude", "exit 0"),
    runnerCmd: [exe("runner", `echo "$@" >> ${T}/runner-args\nprev=""\nfor a in "$@"; do [ "$prev" = "--out-dir" ] && mkdir -p "$a"; prev="$a"; done\necho "PASS f: ok"\nexit 0`)],
    testServerCmd: [exe("ts", `echo "$@" >> ${T}/ts-calls\ncase "$1" in status) if [ -f ${T}/up ]; then echo "running: pid 1"; else echo "not running"; fi;; start) touch ${T}/up;; stop) rm -f ${T}/up;; move-aside) echo "moved: x";; esac\nexit 0`)],
    ...over,
  });
  beforeEach(() => {
    T = mkdtempSync(join(tmpdir(), "e2e-resume-steps-"));
    repo = join(T, "repo");
    mkdirSync(join(repo, ".harness"), { recursive: true });
    writeFileSync(join(repo, "features.json"), JSON.stringify({ features: [{ name: "f1" }] }));
  });
  afterEach(() => rmSync(T, { recursive: true, force: true }));

  it("the move-aside passes --run-id of the run whose state is moved aside; without one it does not", async () => {
    const { steps } = createSteps(config());
    await steps.restart("f1", true, "run-x");
    await steps.restart("f1", true);
    const calls = readFileSync(join(T, "ts-calls"), "utf8").split("\n").filter((l) => l.startsWith("move-aside"));
    expect(calls).toEqual(["move-aside --project f1 --run-id run-x", "move-aside --project f1"]);
  });

  it("run with resumeFrom calls the runner with --resume-from and does not touch the test server", async () => {
    const { steps } = createSteps(config());
    const r = await steps.run("f1", { resumeFrom: "run-x" });
    expect(r).toMatchObject({ finished: true, result: "pass", resumed: true });
    expect(readFileSync(join(T, "runner-args"), "utf8")).toContain("--resume-from run-x");
    expect(() => readFileSync(join(T, "ts-calls"), "utf8")).toThrow();
  });

  it("a plain run has no --resume-from and no resumed flag", async () => {
    const { steps } = createSteps(config());
    const r = await steps.run("f1");
    expect(r.resumed).toBeUndefined();
    expect(readFileSync(join(T, "runner-args"), "utf8")).not.toContain("--resume-from");
  });

  it("the replay gate follows the command's exit status", async () => {
    expect(await createSteps(config({ replayCmd: [exe("g0", "exit 0")] })).steps.replayGate!()).toEqual({ ok: true });
    const bad = await createSteps(config({ replayCmd: [exe("g1", "exit 1")] })).steps.replayGate!();
    expect(bad.ok).toBe(false);
  });

  it("diagnose reads fault_stage; a missing or invalid one is null and diagnosis stays valid", async () => {
    for (const [extra, want] of [[`,"fault_stage":"task"`, "task"], ["", null], [`,"fault_stage":"nonsense"`, null]] as const) {
      const f = join(repo, ".harness", "evidence", "e2e", "run-a");
      mkdirSync(f, { recursive: true });
      const plugin = join(T, "plugin");
      mkdirSync(join(plugin, "skills", "implement"), { recursive: true });
      writeFileSync(join(plugin, "skills", "implement", "SKILL.md"), "# implement\n");
      const bin = exe("claude2", `echo "# d" > ${f}/diagnosis.md; echo '{"fix_proposed":true,"fix_kind":"code","real_server_busy":false${extra}}' > ${f}/diagnosis.json`);
      const r = await createSteps(config({ claudeBin: bin, pluginDir: plugin })).steps.diagnose("run-a");
      expect(r.finished).toBe(true);
      expect(r.faultStage).toBe(want);
    }
  });
});
