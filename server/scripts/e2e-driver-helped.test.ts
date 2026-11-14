import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { runLoop, type DriverDeps, type DriverSteps, type RunResult } from "./e2e-driver-core";
import { createSteps, makeRoundLogSink, type StepsConfig } from "./e2e-driver";
import { sessionPrompt, type SessionContext } from "./e2e-driver-sessions";

/** M63zzzzzh T2 / FR225: a run with helped answers is never a pass, goes to diagnosis for every trap, and is planned as one round. */

const FEATURES = ["a", "b", "c"];

function harness(runs: RunResult[], over: { maxRounds?: number } = {}) {
  const calls: string[] = [];
  const addRuns: any[] = [];
  const diagOpts: any[] = [];
  const planOpts: any[] = [];
  const list = [...runs];
  const steps: DriverSteps = {
    run: async (f) => (calls.push(`run:${f}`), list.length ? list.shift()! : { finished: true, result: "pass", runId: "r" }),
    diagnose: async (id, opts) => (calls.push(`diagnose:${id}`), diagOpts.push(opts), { finished: true, fixProposed: true, diagnosisPath: "d" }),
    planFix: async (id, r, opts) => (calls.push(`plan-fix:${id}:${r}`), planOpts.push(opts), { finished: true, milestone: "M1" }),
    build: async (m) => (calls.push(`build:${m}`), { finished: true, status: "REVIEW" }),
    review: async (m) => (calls.push(`review:${m}`), { finished: true, status: "DONE" }),
    restart: async (f, mv) => (calls.push(`restart:${f}:${mv}`), { finished: true }),
    branchCheck: async () => ({ ok: true }),
  };
  const deps: DriverDeps = {
    steps,
    roundLog: {
      addRun: async (e) => void addRuns.push(e),
      set: async () => {},
      step: async () => {},
      end: async () => {},
    },
    alert: async () => {},
    features: FEATURES,
    stopRequested: () => false,
    log: () => {},
    maxRounds: over.maxRounds ?? 3,
  };
  return { deps, calls, addRuns, diagOpts, planOpts };
}

const helpedRun = (id: string, helped = 1): RunResult => ({
  finished: true,
  result: "fail",
  helped,
  runId: id,
  codeCommit: "c1",
  runnerReason: "all jobs were approved; a stand-in answered a question",
});
const pass = (id: string): RunResult => ({ finished: true, result: "pass", runId: id, codeCommit: "c1" });

describe("core: a helped run is never a pass", () => {
  it("never finishes with the end condition when every run is helped", async () => {
    const h = harness(Array.from({ length: 12 }, (_, i) => helpedRun(`h${i}`)), { maxRounds: 3 });
    const out = await runLoop(h.deps);
    expect(out.kind).not.toBe("end-condition");
    expect(out.kind).toBe("round-limit");
    expect(h.addRuns.length).toBeGreaterThan(0);
    for (const e of h.addRuns) {
      expect(e.result).toBe("fail");
      expect(e.helped).toBe(1);
    }
  });

  it("a helped run in a mixed sequence resets the streak", async () => {
    // a pass, b pass, c helped (streak reset), then a, b, c pass again from zero
    const h = harness([pass("1"), pass("2"), helpedRun("3"), pass("4"), pass("5"), pass("6")]);
    const out = await runLoop(h.deps);
    expect(out.kind).toBe("end-condition");
    // the end condition came only after the three fresh passes, not on the helped run
    expect(h.calls.filter((c) => c.startsWith("run:")).length).toBe(6);
    expect(h.calls).toContain("diagnose:3");
    expect(h.addRuns.find((e) => e.runId === "3").helped).toBe(1);
    expect(h.addRuns.find((e) => e.runId === "1").helped).toBeUndefined();
  });

  it("treats result pass with helped 2 as a fail", async () => {
    const h = harness([{ finished: true, result: "pass", helped: 2, runId: "x", codeCommit: "c1" }, pass("2"), pass("3"), pass("4")]);
    const out = await runLoop(h.deps);
    expect(h.calls).toContain("diagnose:x");
    expect(h.calls).toContain("plan-fix:x:1");
    expect(out.kind).toBe("end-condition");
    // streak counted only the three later passes
    expect(h.calls.filter((c) => c.startsWith("run:")).length).toBe(4);
  });

  it("gives diagnose and plan-fix the helped count and plans exactly once for the run", async () => {
    const h = harness([helpedRun("h1", 2)]);
    await runLoop({ ...h.deps, maxRounds: 1 });
    expect(h.diagOpts[0]).toEqual({ helped: 2 });
    expect(h.planOpts[0]).toEqual({ helped: 2 });
    expect(h.calls.filter((c) => c.startsWith("plan-fix:h1")).length).toBe(1);
    expect(h.calls.filter((c) => c.startsWith("build:")).length).toBe(1);
  });

  it("does not pass helped options for an ordinary fail", async () => {
    const h = harness([{ finished: true, result: "fail", runId: "f1" }]);
    await runLoop({ ...h.deps, maxRounds: 1 });
    expect(h.diagOpts[0]).toBeUndefined();
    expect(h.planOpts[0]).toBeUndefined();
  });
});

// ---- driver run step

const SERVER_DIR = resolve(import.meta.dir, "..");
let T: string;
let repo: string;

function exe(name: string, body: string): string {
  const p = join(T, name);
  writeFileSync(p, `#!/bin/sh\n${body}\n`);
  chmodSync(p, 0o755);
  return p;
}

function helpedRunner(code: 0 | 1, n: number): string {
  return exe(
    "runner",
    `prev=""
out=""
for a in "$@"; do
  if [ "$prev" = "--out-dir" ]; then out="$a"; fi
  prev="$a"
done
mkdir -p "$out"
printf '%s\\n' "- Result: FAIL (helped ${n})" "- The owner's real server: never busy" "## Helped answers" > "$out/report.md"
echo "FAIL f: helped ${n}"
exit ${code}`,
  );
}

function fakeTestServer(): string {
  return exe("test-server", `case "$1" in status) echo "running: pid 1";; esac\nexit 0`);
}

function config(runner: string): StepsConfig {
  return {
    repoRoot: repo,
    serverDir: SERVER_DIR,
    stateDir: join(T, "state"),
    evidenceDir: join(repo, ".harness", "evidence", "e2e"),
    roundLogPath: join(repo, ".harness", "evidence", "e2e", "round-log.md"),
    featuresPath: join(repo, "features.json"),
    claudeBin: exe("claude", "exit 0"),
    runnerCmd: [runner],
    testServerCmd: [fakeTestServer()],
    realUrl: "http://127.0.0.1:7789",
    pluginDir: join(T, "plugin"),
  } as StepsConfig;
}

beforeEach(() => {
  T = mkdtempSync(join(tmpdir(), "e2e-helped-test-"));
  repo = join(T, "repo");
  mkdirSync(join(repo, ".harness"), { recursive: true });
  writeFileSync(join(repo, "features.json"), JSON.stringify({ features: [{ name: "f1" }] }));
  const g = (...a: string[]) => Bun.spawnSync(["git", "-c", "user.email=t@t", "-c", "user.name=t", ...a], { cwd: repo });
  g("init", "-q", "-b", "work");
  g("commit", "-q", "--allow-empty", "-m", "first");
});

afterEach(() => rmSync(T, { recursive: true, force: true }));

describe("driver run step: helped report", () => {
  for (const code of [0, 1] as const) {
    it(`gives fail with helped 2 for a report saying FAIL (helped 2), runner exit ${code}, and the round log shows it`, async () => {
      const cfg = config(helpedRunner(code, 2));
      const { steps } = createSteps(cfg);
      const r = await steps.run("f1");
      expect(r.finished).toBe(true);
      expect(r.result).toBe("fail");
      expect(r.helped).toBe(2);
      const sink = makeRoundLogSink(cfg.roundLogPath, () => undefined);
      await sink.addRun({ round: 0, feature: "f1", runId: r.runId, codeCommit: r.codeCommit, result: r.result, runnerReason: r.runnerReason, helped: r.helped });
      expect(readFileSync(cfg.roundLogPath, "utf8")).toContain("- Result: fail (helped 2)");
    });
  }
});

// ---- prompts

const DIAG: SessionContext = { repoRoot: "/r", roundLogPath: ".harness/evidence/e2e/round-log.md", runId: "RID", runFolder: ".harness/evidence/e2e/RID/", codePaths: ["server/src"] };
const PLAN: SessionContext = { repoRoot: "/r", roundLogPath: ".harness/evidence/e2e/round-log.md", runId: "RID", runFolder: ".harness/evidence/e2e/RID/", feature: "f", round: 2 };

describe("prompts for a helped run", () => {
  it("diagnose names the helped answers, calls each question a trap and asks for every trap", () => {
    const p = sessionPrompt("diagnose", { ...DIAG, helped: 2 });
    expect(p).toContain("2 helped answers");
    expect(p).toContain("## Helped answers");
    expect(p).toContain("is never a pass");
    expect(p).toContain("every helped question is a trap");
    expect(p).toContain("diagnosis.md must cover every trap in the run");
    expect(p).toContain("each helped answer's question");
  });

  it("plan-fix asks for every proposed fix planned together as the one milestone of the round", () => {
    const p = sessionPrompt("plan-fix", { ...PLAN, helped: 2 });
    expect(p).toContain("several traps from one helped run");
    expect(p).toContain("plan every proposed fix in it together as the ONE milestone of this round");
  });

  it("without helped (absent or 0) neither prompt carries the helped text", () => {
    for (const h of [undefined, 0]) {
      const d = sessionPrompt("diagnose", { ...DIAG, ...(h === undefined ? {} : { helped: h }) });
      const f = sessionPrompt("plan-fix", { ...PLAN, ...(h === undefined ? {} : { helped: h }) });
      expect(d).not.toContain("helped");
      expect(f).not.toContain("helped");
    }
    expect(sessionPrompt("diagnose", { ...DIAG, helped: 0 })).toBe(sessionPrompt("diagnose", DIAG));
  });
});
