import { afterAll, describe, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { packageAnswerFor, runFeature, type FeatureDefinition, type RunResult } from "./e2e-runner";

/**
 * M63zx / FR144 / AC142: the runner answers a job's package request the way the owner would. A request from the project language's
 * own registry (npm for TypeScript, pypi for Python) is allowed, any other is refused, each request is answered once, and the run
 * carries on. Any other wait the runner does not handle still fails the run at once. The server here is a small stub on a free
 * loopback port that plays one feature with one job; nothing real is contacted.
 */

const base = mkdtempSync(join(tmpdir(), "e2e-runner-package-"));
// The stub's project folder is a git repository, so the run folder's git-log.txt is read without noise.
execFileSync("git", ["init", "-q", base]);
afterAll(() => rmSync(base, { recursive: true, force: true }));

interface StubPackage {
  registry: string;
  package: string;
  version: string;
  reason: string;
}

interface Stub {
  url: string;
  /** Every request the stub received, as "METHOD /path". */
  seen: string[];
  /** The package answers it received, in order: "<n> allow|refuse". */
  answers: string[];
  close: () => void;
}

/**
 * A stub server for one feature with one job (j1). The job asks for each package in turn (waiting_for "package"), then becomes
 * ready for sign-off once every request has a decision. `stale` repeats the waiting record once after each answer, as a slow view of
 * the server would, so a runner that does not remember what it answered would send a second answer (which the stub refuses with 409).
 * `waitFor` other than "package" makes the job wait for that instead, with no package requests.
 */
function startStub(opts: { packages: StubPackage[]; stale?: boolean; waitFor?: string }): Stub {
  const seen: string[] = [];
  const answers: string[] = [];
  const requests: Array<StubPackage & { n: number; decision: { kind: string; at: string } | null }> = [];
  let asked = 0;
  let staleLeft = 0;
  let jobState: "running" | "waiting" | "ready" | "approved" = "running";
  const jobRecord = () => {
    if (opts.waitFor && opts.waitFor !== "package") {
      return { id: "j1", state: "waiting_for_you", waiting_for: opts.waitFor, package_requests: [], proposals: [] };
    }
    if (jobState === "running" || jobState === "waiting") {
      if (staleLeft > 0) {
        staleLeft--;
        const view = requests.map((r, i) => (i === requests.length - 1 ? { ...r, decision: null } : r));
        return { id: "j1", state: "waiting_for_you", waiting_for: "package", package_requests: view, proposals: [] };
      }
      const pending = requests.find((r) => !r.decision);
      if (!pending && asked < opts.packages.length) {
        requests.push({ ...opts.packages[asked], n: asked + 1, decision: null });
        asked++;
      }
      if (requests.some((r) => !r.decision)) {
        jobState = "waiting";
        return { id: "j1", state: "waiting_for_you", waiting_for: "package", package_requests: requests, proposals: [] };
      }
      jobState = "ready";
    }
    return { id: "j1", state: jobState === "approved" ? "approved" : "ready_for_sign_off", waiting_for: null, package_requests: requests, proposals: [] };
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
        if (jobState === "approved") return json({ id: "f1", state: "done", plan: { jobs: [{}], check_jobs: [1] }, jobs: [{ id: "j1", outcome: "approved" }], skipped_jobs: [] });
        return json({ id: "f1", state: "running", plan: { jobs: [{}], check_jobs: [1] }, jobs: [{ id: "j1" }] });
      }
      if (req.method === "GET" && path === "/v1/jobs/j1") return json(jobRecord());
      const answer = /^\/v1\/jobs\/j1\/package\/(allow|refuse)$/.exec(path);
      if (req.method === "POST" && answer) {
        const pending = requests.find((r) => !r.decision);
        if (!pending) return json({ error: { code: "wrong_state", message: "The job is running; it is not waiting for a package answer." } }, 409);
        pending.decision = { kind: answer[1], at: new Date().toISOString() };
        answers.push(`${pending.n} ${answer[1]}`);
        if (opts.stale) staleLeft = 1;
        return json({ id: "j1", state: "running" });
      }
      if (req.method === "GET" && path === "/v1/jobs/j1/sign-off") return json({ job_id: "j1" });
      if (req.method === "POST" && path === "/v1/jobs/j1/sign-off/approve") {
        jobState = "approved";
        return json({ id: "j1", state: "approved" });
      }
      return json({ error: { code: "not_found", message: `the stub has no ${req.method} ${path}` } }, 404);
    },
  });
  return { url: `http://127.0.0.1:${server.port}`, seen, answers, close: () => server.stop(true) };
}

const TS: FeatureDefinition = { name: "pkg-ts", language: "typescript", request: "Show a screen" };
const REACT: StubPackage = { registry: "npm", package: "react", version: "18.2.0", reason: "Required for React components and hooks" };
const REACT_DOM: StubPackage = { registry: "npm", package: "react-dom", version: "18.2.0", reason: "Needed for react-dom/client" };
const REQUESTS: StubPackage = { registry: "pypi", package: "requests", version: "2.32.3", reason: "To fetch a page" };

async function runOn(stub: Stub, name: string, feature: FeatureDefinition = TS): Promise<{ result: RunResult; dir: string }> {
  const dir = join(base, `run-${name}`);
  try {
    const result = await runFeature({ baseUrl: stub.url, token: "stub-token", feature: { ...feature, name }, pollMs: 5, maxMs: 20000, outDir: dir });
    return { result, dir };
  } finally {
    stub.close();
  }
}

const packagePosts = (stub: Stub) => stub.seen.filter((s) => /\/package\/(allow|refuse)$/.test(s));

describe("the runner answers package requests (M63zx, FR144)", () => {
  it("M63zx-AC1: the project language's own registry is allowed, any other refused", () => {
    expect(packageAnswerFor("typescript", "npm")).toBe("allow");
    expect(packageAnswerFor("typescript", "pypi")).toBe("refuse");
    expect(packageAnswerFor("python", "pypi")).toBe("allow");
    expect(packageAnswerFor("python", "npm")).toBe("refuse");
    expect(packageAnswerFor("typescript", "github")).toBe("refuse");
    expect(packageAnswerFor("typescript", undefined)).toBe("refuse");
  });

  it("M63zx-AC1: an npm request in a TypeScript project gets exactly one package/allow and the run carries on to its normal end", async () => {
    const stub = startStub({ packages: [REACT] });
    const { result } = await runOn(stub, "ts-npm");
    expect(result.reason).toBe("the feature is done with all 1 planned jobs approved");
    expect(result.pass).toBe(true);
    expect(packagePosts(stub)).toEqual(["POST /v1/jobs/j1/package/allow"]);
    expect(stub.answers).toEqual(["1 allow"]);
    expect(stub.seen).toContain("POST /v1/jobs/j1/sign-off/approve");
  });

  it("M63zx-AC1: a pypi request in a TypeScript project gets exactly one package/refuse and the run carries on to its normal end", async () => {
    const stub = startStub({ packages: [REQUESTS] });
    const { result } = await runOn(stub, "ts-pypi");
    expect(result.pass).toBe(true);
    expect(packagePosts(stub)).toEqual(["POST /v1/jobs/j1/package/refuse"]);
    expect(stub.answers).toEqual(["1 refuse"]);
  });

  it("M63zx-AC1: in a Python project a pypi request is allowed and an npm request refused", async () => {
    const stub = startStub({ packages: [REQUESTS, REACT] });
    const { result } = await runOn(stub, "py-both", { name: "x", language: "python", request: "Fetch a page" });
    expect(result.pass).toBe(true);
    expect(stub.answers).toEqual(["1 allow", "2 refuse"]);
  });

  it("M63zx-AC2: two package requests on one job get one answer each, none twice, even when the server's view is a poll behind", async () => {
    const stub = startStub({ packages: [REACT, REQUESTS], stale: true });
    const { result, dir } = await runOn(stub, "two-requests");
    expect(result.pass).toBe(true);
    expect(stub.answers).toEqual(["1 allow", "2 refuse"]);
    expect(packagePosts(stub)).toEqual(["POST /v1/jobs/j1/package/allow", "POST /v1/jobs/j1/package/refuse"]);
    // The stale views were seen (more job reads than answers), and still no request was answered twice.
    expect(stub.seen.filter((s) => s === "GET /v1/jobs/j1").length).toBeGreaterThan(4);

    const log = readFileSync(join(dir, "runner.log"), "utf8");
    expect(log).toContain("job j1 asked for package npm react@18.2.0 (Required for React components and hooks); the runner allowed it");
    expect(log).toContain("job j1 asked for package pypi requests@2.32.3 (To fetch a page); the runner refused it");
    const report = readFileSync(join(dir, "report.md"), "utf8");
    expect(report).toContain("## Package requests");
    expect(report).toContain("- job j1, request 1: npm react@18.2.0 (Required for React components and hooks): allowed");
    expect(report).toContain("- job j1, request 2: pypi requests@2.32.3 (To fetch a page): refused");
  });

  it("M63zx-AC2: two npm requests in a row (react, then react-dom) are both allowed, once each", async () => {
    const stub = startStub({ packages: [REACT, REACT_DOM], stale: true });
    const { result, dir } = await runOn(stub, "react-then-dom");
    expect(result.pass).toBe(true);
    expect(stub.answers).toEqual(["1 allow", "2 allow"]);
    expect(readFileSync(join(dir, "report.md"), "utf8")).toContain("- job j1, request 2: npm react-dom@18.2.0 (Needed for react-dom/client): allowed");
  });

  it("M63zx-AC2: a run with no package requests says so in its report", async () => {
    const stub = startStub({ packages: [] });
    const { result, dir } = await runOn(stub, "no-packages");
    expect(result.pass).toBe(true);
    expect(packagePosts(stub)).toEqual([]);
    expect(readFileSync(join(dir, "report.md"), "utf8")).toContain("## Package requests\n\n- none");
  });

  it("M63zx-AC3: a job waiting for library_step still fails the run at once with today's reason", async () => {
    const stub = startStub({ packages: [], waitFor: "library_step" });
    const { result } = await runOn(stub, "library-step");
    expect(result.pass).toBe(false);
    expect(result.reason).toBe("job j1 is waiting for library_step, which the runner does not answer");
    expect(stub.seen.filter((s) => s.startsWith("POST /v1/jobs/"))).toEqual([]);
  });

  it("M63zx-AC3: a job waiting for task_question still fails the run at once with today's reason", async () => {
    const stub = startStub({ packages: [], waitFor: "task_question" });
    const { result } = await runOn(stub, "task-question");
    expect(result.pass).toBe(false);
    expect(result.reason).toBe("job j1 is waiting for task_question, which the runner does not answer");
  });
});
