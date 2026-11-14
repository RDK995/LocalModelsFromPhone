import { afterAll, describe, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runFeature, type FeatureDefinition, type RunResult, type StandInInput } from "./e2e-runner";

/**
 * M63zzzzzg / FR225 / AC224: when a job waits on a task question, the runner asks a fresh stand-in session for the owner to pick an
 * option, sends it through the answer route, and goes on; at most 3 per run; any helped answer makes the run a FAIL. The server is a
 * stub on a free loopback port; the stand-in is a stub function; nothing real is contacted.
 */

const base = mkdtempSync(join(tmpdir(), "e2e-runner-stand-in-"));
execFileSync("git", ["init", "-q", base]);
afterAll(() => rmSync(base, { recursive: true, force: true }));

/** A stub for one feature with one job (j1) that asks `questions` task questions, one after another, before it reaches approval. */
function startStub(questions: number) {
  const seen: string[] = [];
  const bodies: unknown[] = [];
  let asked = 1;
  let pending = questions > 0;
  let state: "question" | "approval" | "ready" | "approved" = questions > 0 ? "question" : "approval";
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const jobRecord = () => {
    if (state === "question") {
      return {
        id: "j1",
        state: "waiting_for_you",
        waiting_for: "task_question",
        proposals: [],
        package_requests: [],
        checks: [
          { at: "t0", task: 1, check: "unit_tests", command: "bun test", exit_status: 0, output: "" },
          { at: "t1", task: 1, check: "scenarios", command: "bun test s", exit_status: 1, output: `scenario broke ${asked}` },
        ],
        task_question: { at: `at-${asked}`, task: 1, question: `Question ${asked}?`, options: ["Split it", "Keep going", "Give up"], decision: pending ? null : { kind: "chosen" } },
      };
    }
    if (state === "approval") return { id: "j1", state: "waiting_for_you", waiting_for: "approval", proposals: [{}], package_requests: [] };
    return { id: "j1", state: state === "approved" ? "approved" : "ready_for_sign_off", waiting_for: null, proposals: [], package_requests: [] };
  };
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(req) {
      const path = new URL(req.url).pathname;
      seen.push(`${req.method} ${path}`);
      if (req.method === "POST" && path === "/v1/projects") return json({ project: { name: "stub", folder: base } });
      if (req.method === "POST" && path === "/v1/features") return json({ id: "f1" });
      if (req.method === "GET" && path === "/v1/features/f1") {
        if (state === "approved") return json({ id: "f1", state: "done", plan: { jobs: [{}], check_jobs: [1] }, jobs: [{ id: "j1", outcome: "approved" }], skipped_jobs: [] });
        return json({ id: "f1", state: "running", plan: { jobs: [{}], check_jobs: [1] }, jobs: [{ id: "j1" }] });
      }
      if (req.method === "GET" && path === "/v1/jobs/j1") return json(jobRecord());
      if (req.method === "POST" && path === "/v1/jobs/j1/task-question") {
        bodies.push(await req.json());
        if (asked >= questions) state = "approval";
        else asked++;
        return json({ id: "j1", state: "running" });
      }
      if (req.method === "POST" && path === "/v1/jobs/j1/approve") {
        state = "ready";
        return json({ id: "j1", state: "running" });
      }
      if (req.method === "GET" && path === "/v1/jobs/j1/sign-off") return json({ job_id: "j1" });
      if (req.method === "POST" && path === "/v1/jobs/j1/sign-off/approve") {
        state = "approved";
        return json({ id: "j1", state: "approved" });
      }
      return json({ error: { code: "not_found", message: `the stub has no ${req.method} ${path}` } }, 404);
    },
  });
  return { url: `http://127.0.0.1:${server.port}`, seen, bodies, close: () => server.stop(true) };
}

const FEATURE: FeatureDefinition = { name: "si", language: "typescript", request: "Show a screen" };

async function runOn(questions: number, name: string, standIn: (input: StandInInput) => Promise<{ choice: number; reason: string }>) {
  const stub = startStub(questions);
  const dir = join(base, `run-${name}`);
  try {
    const result: RunResult = await runFeature({ baseUrl: stub.url, token: "t", feature: { ...FEATURE, name }, pollMs: 5, maxMs: 20000, outDir: dir, standIn });
    return { result, dir, stub };
  } finally {
    stub.close();
  }
}

describe("the runner's stand-in for task questions (M63zzzzzg, FR225)", () => {
  it("AC1: gives the stand-in the question, options and recent failure, sends its choice, and the run goes on", async () => {
    const calls: StandInInput[] = [];
    const { result, stub } = await runOn(1, "one", async (input) => {
      calls.push(input);
      return { choice: 1, reason: "keep trying\nit is close" };
    });
    expect(calls.length).toBe(1);
    expect(calls[0].jobId).toBe("j1");
    expect(calls[0].task).toBe(2);
    expect(calls[0].question).toBe("Question 1?");
    expect(calls[0].options).toEqual(["Split it", "Keep going", "Give up"]);
    expect(calls[0].recentFailure).toContain("scenario broke 1");
    expect(stub.bodies).toEqual([{ choice: 1 }]);
    expect(stub.seen).toContain("POST /v1/jobs/j1/sign-off/approve");
    expect(result.helped?.length).toBe(1);
  });

  it("AC2: gives up to 3 helped answers; a 4th task question ends the run with the stated reason and no 4th stand-in call", async () => {
    let calls = 0;
    const three = await runOn(3, "three", async () => ({ choice: 0, reason: "r" + ++calls }));
    expect(calls).toBe(3);
    expect(three.stub.bodies.length).toBe(3);
    expect(three.result.helped?.length).toBe(3);
    expect(three.result.pass).toBe(false);

    let more = 0;
    const four = await runOn(4, "four", async () => ({ choice: 0, reason: "r" + ++more }));
    expect(more).toBe(3);
    expect(four.stub.bodies.length).toBe(3);
    expect(four.result.pass).toBe(false);
    expect(four.result.reason).toContain("job j1 is waiting for task_question, which the runner does not answer (the run already had 3 helped answers)");
    expect(four.result.helped?.length).toBe(3);
  });

  it("AC3: a helped run is never a pass even when every job is approved; the report lists the helped answer", async () => {
    const { result, dir } = await runOn(1, "report", async () => ({ choice: 2, reason: "nothing else works" }));
    expect(result.pass).toBe(false);
    expect(result.reason).toContain("the feature reached done with all jobs approved but 1 task question was answered by the stand-in");
    expect(result.helped).toEqual([{ job: "j1", task: 2, question: "Question 1?", options: ["Split it", "Keep going", "Give up"], choice: 2, option: "Give up", reason: "nothing else works" }]);
    const report = readFileSync(join(dir, "report.md"), "utf8");
    expect(report).toContain("- Result: FAIL (helped 1)");
    expect(report).toContain("## Helped answers");
    expect(report).toContain('- job j1, task 2, question "Question 1?", options [Split it | Keep going | Give up]: chose 2 "Give up" — nothing else works');
    expect(readFileSync(join(dir, "runner.log"), "utf8")).toContain("Question 1?");
  });

  it("a run with no task question reports a plain PASS and no helped answers", async () => {
    let calls = 0;
    const { result, dir } = await runOn(0, "none", async () => ({ choice: 0, reason: "x" + ++calls }));
    expect(calls).toBe(0);
    expect(result.pass).toBe(true);
    const report = readFileSync(join(dir, "report.md"), "utf8");
    expect(report).toContain("- Result: PASS\n");
    expect(report).toContain("## Helped answers\n\n- none");
  });

  it("AC: an unusable stand-in reply ends the run as a failure naming the job", async () => {
    const { result, stub } = await runOn(1, "bad", async () => {
      throw new Error("the stand-in gave no usable choice");
    });
    expect(result.pass).toBe(false);
    expect(result.reason).toContain("job j1");
    expect(result.reason).toContain("stand-in");
    expect(stub.bodies.length).toBe(0);
  });
});
