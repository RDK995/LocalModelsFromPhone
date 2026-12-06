/** FR244 (2) / AC243: the replay command's refusal listing, verdict, result files, missing-folder exit and port choice. */
import { describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { refusalsFrom, replayPort, replayVerdict, writeReplayResult, type ReplayResult } from "./e2e-replay";

const req = (step: string | null, at: string) => ({ step, keys: "k", reply: step ? "r.txt" : null, at });
const requests = [req("plan", "2026-11-16T10:00:00.000Z"), req("red-test", "2026-11-16T10:05:00.000Z")];
const jobs: Array<[string, unknown]> = [
  [
    "job1",
    {
      events: [
        { at: "2026-11-16T09:59:00.000Z", kind: "plan_rejected", detail: "attempt 1: plan has no tasks" },
        { at: "2026-11-16T10:01:00.000Z", kind: "red_gate", detail: "attempt 1: failed\n- test passes already" },
        { at: "2026-11-16T10:02:00.000Z", kind: "red_gate", detail: "attempt 2: passed" },
        { at: "2026-11-16T10:06:00.000Z", kind: "check_failed", detail: "task 2: typecheck failed" },
        { at: "2026-11-16T10:07:00.000Z", kind: "task_committed", detail: "task 2" },
      ],
    },
  ],
];

describe("refusalsFrom", () => {
  test("lists each refusal with gate, verbatim reason, job, task and the step by time; non-refusals give nothing", () => {
    const list = refusalsFrom(jobs, requests);
    expect(list.map((r) => r.gate)).toEqual(["plan_rejected", "red_gate", "check_failed"]);
    expect(list[0]).toEqual({ gate: "plan_rejected", step: "unknown", reason: "attempt 1: plan has no tasks", job: "job1", at: "2026-11-16T09:59:00.000Z" });
    expect(list[1]!.step).toBe("plan");
    expect(list[1]!.reason).toBe("attempt 1: failed\n- test passes already");
    expect(list[2]).toMatchObject({ step: "red-test", job: "job1", task: 2, reason: "task 2: typecheck failed" });
  });
  test("a record with no events gives nothing", () => {
    expect(refusalsFrom([["j", {}], ["f", { state: "done" }]], requests)).toEqual([]);
  });
});

describe("replayVerdict", () => {
  const ok = { runner: { pass: true, reason: "done" }, featureState: "done", refusals: [], modelFailures: [] };
  test("pass only when everything is clean", () => {
    expect(replayVerdict(ok).pass).toBe(true);
  });
  test("runner fail", () => {
    const v = replayVerdict({ ...ok, runner: { pass: false, reason: "stuck at job 1" } });
    expect(v.pass).toBe(false);
    expect(v.reason).toContain("stuck at job 1");
  });
  test("feature not done", () => {
    const v = replayVerdict({ ...ok, featureState: "stuck" });
    expect(v.pass).toBe(false);
    expect(v.reason).toContain("stuck");
  });
  test("a refusal names gate and step", () => {
    const v = replayVerdict({ ...ok, refusals: [{ gate: "red_gate", step: "red-test", reason: "x" }] });
    expect(v.pass).toBe(false);
    expect(v.reason).toContain("red_gate");
    expect(v.reason).toContain("red-test");
  });
  test("a model failure names kind and step or keys", () => {
    const a = replayVerdict({ ...ok, modelFailures: [{ kind: "exhausted", step: "plan", keys: "a,b", detail: "d" }] });
    expect(a.pass).toBe(false);
    expect(a.reason).toContain("exhausted");
    expect(a.reason).toContain("plan");
    const b = replayVerdict({ ...ok, modelFailures: [{ kind: "unexpected", keys: "x,y", detail: "d" }] });
    expect(b.reason).toContain("unexpected");
    expect(b.reason).toContain("x,y");
  });
});

describe("writeReplayResult", () => {
  test("writes replay.json and replay.md", () => {
    const dir = join(mkdtempSync(join(tmpdir(), "replay-test-")), "out");
    const result: ReplayResult = {
      feature: "f",
      pass: false,
      reason: "r",
      durationMs: 1234,
      port: 7811,
      refusals: [{ gate: "red_gate", step: "plan", reason: "bad", job: "j1", at: "t" }],
      modelFailures: [{ kind: "unexpected", keys: "k", detail: "unexpected step: none" }],
      remaining: { plan: 1, other: 0 },
      runner: { pass: false, reason: "rr", featureId: "feat1" },
    };
    writeReplayResult(dir, result);
    const json = JSON.parse(readFileSync(join(dir, "replay.json"), "utf8"));
    expect(json).toEqual(result);
    const md = readFileSync(join(dir, "replay.md"), "utf8");
    expect(md).toContain("FAIL");
    expect(md).toContain("gate red_gate | step plan | reason bad");
    expect(md).toContain("unexpected");
    expect(md).toContain("plan");
  });
});

describe("replayPort", () => {
  test("never picks 7789 or 7799", async () => {
    const offered = [7789, 7799, 7811];
    expect(await replayPort(async () => offered.shift()!)).toBe(7811);
  });
});

describe("CLI", () => {
  test("a missing known-good folder exits 1 naming it and starts nothing", async () => {
    const missing = join(tmpdir(), "no-such-known-good-folder-xyz");
    const out = join(mkdtempSync(join(tmpdir(), "replay-cli-")), "out");
    const p = Bun.spawn([process.execPath, "scripts/e2e-replay.ts", "--feature", "e2e-word-count", "--known-good", missing, "--out-dir", out], { cwd: import.meta.dir + "/..", stdout: "pipe", stderr: "pipe" });
    const code = await p.exited;
    const text = (await new Response(p.stdout).text()) + (await new Response(p.stderr).text());
    expect(code).toBe(1);
    expect(text).toContain(missing);
    expect(existsSync(join(out, "replay.json"))).toBe(false);
  }, 20000);
});

describe("untilFirstFailure (M63zzzzzze T3)", () => {
  const { untilFirstFailure } = require("./e2e-replay") as typeof import("./e2e-replay");
  test("the run's own result when no failure comes", async () => {
    expect(await untilFirstFailure(Promise.resolve(7), new Promise(() => {}))).toEqual({ run: 7 });
  });
  test("stops at once with the first failure while the run is still going", async () => {
    const failure = { kind: "exhausted" as const, step: "plan", keys: "tasks", detail: "exhausted step \"plan\"" };
    expect(await untilFirstFailure(new Promise(() => {}), Promise.resolve(failure))).toEqual({ failure });
  });
});
