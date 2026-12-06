import { afterAll, describe, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runFeature, type FeatureDefinition, type RunResult } from "./e2e-runner";

/**
 * M63zzzq / FR187 (4) / AC186 (c): a job question carries its wording in `text`, not `question`. The runner must log and report
 * that wording, never the string "undefined". Same stub-server pattern as e2e-runner-job-questions.test.ts (nothing real is contacted).
 */

const base = mkdtempSync(join(tmpdir(), "e2e-runner-job-question-text-"));
execFileSync("git", ["init", "-q", base]);
afterAll(() => rmSync(base, { recursive: true, force: true }));

/** Questions as the server sends them for a job: the wording is in `text`, and there is no `question` field. */
const QUESTIONS = [
  { text: "Which colour?", options: [{ label: "Red", suggested: false }, { label: "Blue", suggested: true }] },
];

/** A stub for one feature with one job (j1) that asks QUESTIONS once, then approves. */
function startStub() {
  const seen: string[] = [];
  let answered = false;
  let state: "asking" | "approval" | "ready" | "approved" = "asking";
  const waiting = (waitingFor: string, extra: object) => ({ id: "j1", state: "waiting_for_you", waiting_for: waitingFor, proposals: [], package_requests: [], ...extra });
  const jobRecord = () => {
    if (state === "asking") {
      if (answered) state = "approval";
      else return waiting("answers", { questions: QUESTIONS });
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
        await req.json();
        answered = true;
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
  return { url: `http://127.0.0.1:${server.port}`, seen, close: () => server.stop(true) };
}

const FEATURE: FeatureDefinition = { name: "jqt", language: "typescript", request: "Show a screen" };

async function runOn(stub: ReturnType<typeof startStub>, name: string): Promise<{ result: RunResult; dir: string }> {
  const dir = join(base, `run-${name}`);
  try {
    const result = await runFeature({ baseUrl: stub.url, token: "stub-token", feature: { ...FEATURE, name }, pollMs: 5, maxMs: 20000, outDir: dir });
    return { result, dir };
  } finally {
    stub.close();
  }
}

describe("the runner logs a job question's wording from its text field (M63zzzq, FR187)", () => {
  it("M63zzzq-AC3: a question with only a text field is logged and reported by that wording, never as undefined", async () => {
    const stub = startStub();
    const { result, dir } = await runOn(stub, "text");
    expect(result.pass).toBe(true);
    expect(stub.seen).toContain("POST /v1/jobs/j1/answers");

    const log = readFileSync(join(dir, "runner.log"), "utf8");
    expect(log).toContain('job j1 asked question 0 "Which colour?"; the runner picked option 1 "Blue"');
    expect(log).not.toContain("undefined");
    const report = readFileSync(join(dir, "report.md"), "utf8");
    expect(report).toContain("## Job questions");
    expect(report).toContain('- job j1, question 0 "Which colour?": option 1 "Blue"');
    expect(report).not.toContain("undefined");
  });
});
