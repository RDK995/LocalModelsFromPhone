import { afterAll, describe, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runFeature, type FeatureDefinition, type RunResult } from "./e2e-runner";

/**
 * M63zzo / FR161 / AC159: the runner answers a job's own clarifying questions with the option each question marks as suggested
 * (the first option when none is), once per waiting round, logs each answer and lists them in the report. The server here is a
 * small stub on a free loopback port that plays one feature with one job; nothing real is contacted.
 */

const base = mkdtempSync(join(tmpdir(), "e2e-runner-job-questions-"));
execFileSync("git", ["init", "-q", base]);
afterAll(() => rmSync(base, { recursive: true, force: true }));

const QUESTIONS = [
  { question: "Which style?", options: [{ label: "Plain", suggested: false }, { label: "Fancy", suggested: true }] },
  { question: "Which name?", options: [{ label: "Alpha", suggested: false }, { label: "Beta", suggested: false }] },
];

/** A stub for one feature with one job (j1). With `ask`, the job first waits for answers, and repeats that waiting record once after the answers POST (a stale read). */
function startStub(opts: { ask: boolean }) {
  const seen: string[] = [];
  const answerBodies: unknown[] = [];
  let answered = false;
  let stale = 0;
  let state: "asking" | "approval" | "ready" | "approved" = opts.ask ? "asking" : "approval";
  const waiting = (waitingFor: string, extra: object) => ({ id: "j1", state: "waiting_for_you", waiting_for: waitingFor, proposals: [], package_requests: [], ...extra });
  const jobRecord = () => {
    if (state === "asking") {
      if (answered && stale === 0) state = "approval";
      else {
        if (answered) stale--;
        return waiting("answers", { questions: QUESTIONS });
      }
    }
    if (state === "approval") return waiting("approval", { proposals: [{}] });
    return { id: "j1", state: state === "approved" ? "approved" : "ready_for_sign_off", waiting_for: null, proposals: [], package_requests: [] };
  };
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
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
      if (req.method === "POST" && path === "/v1/jobs/j1/answers") {
        answerBodies.push(await req.json());
        answered = true;
        stale = 1;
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
  return { url: `http://127.0.0.1:${server.port}`, seen, answerBodies, close: () => server.stop(true) };
}

const FEATURE: FeatureDefinition = { name: "jq", language: "typescript", request: "Show a screen" };

async function runOn(stub: ReturnType<typeof startStub>, name: string): Promise<{ result: RunResult; dir: string }> {
  const dir = join(base, `run-${name}`);
  try {
    const result = await runFeature({ baseUrl: stub.url, token: "stub-token", feature: { ...FEATURE, name }, pollMs: 5, maxMs: 20000, outDir: dir });
    return { result, dir };
  } finally {
    stub.close();
  }
}

describe("the runner answers a job's own questions (M63zzo, FR161)", () => {
  it("M63zzo-AC1/AC2: answers with the suggested option (else the first), once, logs each, lists them in the report, and the run passes", async () => {
    const stub = startStub({ ask: true });
    const { result, dir } = await runOn(stub, "ask");
    expect(result.pass).toBe(true);
    expect(stub.answerBodies).toEqual([{ answers: [{ question: 0, option: 1 }, { question: 1, option: 0 }] }]);
    expect(stub.seen.filter((s) => s === "POST /v1/jobs/j1/answers").length).toBe(1);
    expect(stub.seen).toContain("POST /v1/jobs/j1/approve");
    expect(stub.seen).toContain("POST /v1/jobs/j1/sign-off/approve");

    const log = readFileSync(join(dir, "runner.log"), "utf8");
    expect(log).toContain('job j1 asked question 0 "Which style?"; the runner picked option 1 "Fancy"');
    expect(log).toContain('job j1 asked question 1 "Which name?"; the runner picked option 0 "Alpha"');
    const report = readFileSync(join(dir, "report.md"), "utf8");
    expect(report).toContain("## Job questions");
    expect(report).toContain('- job j1, question 0 "Which style?": option 1 "Fancy"');
    expect(report).toContain('- job j1, question 1 "Which name?": option 0 "Alpha"');
  });

  it("M63zzo-AC2: a run with no job questions says so in its report", async () => {
    const stub = startStub({ ask: false });
    const { result, dir } = await runOn(stub, "none");
    expect(result.pass).toBe(true);
    expect(stub.seen.filter((s) => s.endsWith("/answers"))).toEqual([]);
    expect(readFileSync(join(dir, "report.md"), "utf8")).toContain("## Job questions\n\n- none");
  });
});
