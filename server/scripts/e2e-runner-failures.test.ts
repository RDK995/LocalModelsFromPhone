import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FAKE_REVIEW_MODEL, startFakeOllama, type FakeOllama } from "./fake-ollama";
import { start, stop, testServerPaths, type TestServerOptions } from "./test-server";
import { failureFor, runFeature, type FeatureDefinition, type RunResult } from "./e2e-runner";

/**
 * M63zk-T1 / FR135 / FR136: the runner ends a run as FAIL, and stops, at every failure FR135 names, against the real test server
 * with a stubbed model: feature paused or stopped, job stuck or stopped, a route that refuses, nothing changing for a while. A plan
 * with a job with no checks cannot be reached through the real server (it refuses such a plan itself), so that one is driven against
 * a small stand-in for the phone's routes. On every failing run the request log holds nothing but the phone's routes (no try again,
 * re-plan, skip or stop), the project is untouched by the runner, and the run folder holds its files.
 */

const base = mkdtempSync(join(tmpdir(), "e2e-runner-failures-"));
const realHome = join(base, "real-phone-models");
const testHome = join(base, "test-home");
const fixture = JSON.parse(readFileSync(join(import.meta.dir, "fixtures", "e2e", "shout-feature.json"), "utf8")) as FeatureDefinition;
const JOB = "job-model:test";

/** A check made only of check menu phrases (FR163): the real server runs with the menu on, so a new_step check is refused. */
const checkFor = (name: string) => ({
  name,
  label: "new" as const,
  given: [{ phrase: "the project folder has a package.json", args: [] }],
  when: [{ phrase: "I look at the project files", args: [] }],
  then: [{ phrase: "the file {string} contains {string}", args: ["src/greet.ts", "toUpperCase"] }],
});
const ANN = checkFor("Shout at Ann");
const proposalOf = (...scenarios: unknown[]) => JSON.stringify({ feature: "Greeting", scenarios });
const question = (text: string) => ({ question: text, options: [{ label: "First choice", suggested: false }, { label: "Second choice", suggested: true }] });

/** How the stubbed model behaves in the test running now. */
type Mode = "plain" | "bad-plan" | "bad-proposal" | "hold-questions" | "hold-planning" | "hold-job";
let mode: Mode = "plain";
/** A gate the proxy holds a model call at, and the signal that a call is being held. */
let gate: { open: () => void; held: Promise<void>; reached: () => void } | null = null;
const newGate = () => {
  let open!: () => void;
  let reached!: () => void;
  const opened = new Promise<void>((r) => (open = r));
  const held = new Promise<void>((r) => (reached = r));
  return { open, held, reached, opened };
};
let gateOpened: Promise<void> = Promise.resolve();
const calls: Record<string, number> = {};
const seen = (kind: string) => (calls[kind] = (calls[kind] ?? 0) + 1);

function kindOf(req: any): string {
  return Object.keys(req.format?.properties ?? {}).join(",");
}
function reply(req: any): string {
  const kind = kindOf(req);
  if (kind.includes("verdict")) return JSON.stringify({ verdict: "pass", reasons: [] });
  const n = seen(kind);
  if (kind === "enough,questions") return JSON.stringify({ enough: false, questions: [question(n === 1 ? "Which style?" : "Anything else?")] });
  if (kind.includes("too_big")) {
    if (mode === "bad-plan") return "{}";
    return JSON.stringify({ too_big: false, title: "Shout option", jobs: [{ title: "Job 1", request: "Do the change number 1", builds_on: [] }], checks: { feature: "Shout option", scenarios: [ANN] } });
  }
  if (kind === "feature,scenarios" && req.format.properties.scenarios?.items?.properties?.job) return JSON.stringify({ feature: "Shout option", scenarios: [{ ...ANN, job: 1 }] });
  if (kind === "request") return JSON.stringify({ request: "Make greet() able to shout" });
  if (kind === "questions") return JSON.stringify({ questions: [] });
  if (kind === "feature,scenarios,not_checked") return mode === "bad-proposal" ? "{}" : proposalOf(ANN);
  if (kind === "tasks") return JSON.stringify({ tasks: [{ goal: "shout the greeting", files: ["src/greet.ts"], test_file: "src/loud.test.ts", unit_test_command: "bun test src/loud.test.ts", scenarios: ["Shout at Ann"] }] });
  if (kind.includes("action")) return JSON.stringify({ action: "finish", summary: "done" });
  return "{}";
}

const tokenOf = () => readFileSync(testServerPaths(testHome).token, "utf8").trim();
let fake: FakeOllama;
let front: ReturnType<typeof Bun.serve>;
let opts: TestServerOptions;
let port = 0;
const url = () => `http://127.0.0.1:${port}`;

/** A request by the test itself to the test server (never in the runner's log). */
async function ask(method: "GET" | "POST", path: string): Promise<any> {
  const res = await fetch(`${url()}${path}`, { method, headers: { authorization: `Bearer ${tokenOf()}`, "content-type": "application/json" }, body: method === "POST" ? "{}" : undefined });
  return res.json();
}
/** The feature the runner made for a project of this name. */
async function featureOf(project: string): Promise<any> {
  for (let i = 0; i < 400; i++) {
    const found = ((await ask("GET", `/v1/features?project=${project}`)).features ?? [])[0];
    if (found) return found;
    await Bun.sleep(25);
  }
  throw new Error(`no feature appeared for ${project}`);
}
async function waitFor<T>(what: string, get: () => Promise<T | undefined>): Promise<T> {
  for (let i = 0; i < 1200; i++) {
    const got = await get();
    if (got) return got;
    await Bun.sleep(25);
  }
  throw new Error(`timed out waiting for ${what}`);
}

beforeAll(async () => {
  mkdirSync(realHome, { recursive: true });
  writeFileSync(join(realHome, "job-model.json"), JSON.stringify({ model: JOB, num_ctx: 32768, review_model: FAKE_REVIEW_MODEL }));
  writeFileSync(join(realHome, "coding-models.json"), JSON.stringify({ models: [JOB], suggested: JOB }));
  fake = startFakeOllama({ installed: [JOB], chatReply: (req) => ({ message: { role: "assistant", content: reply(req) } }) });
  front = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: async (req) => {
      const u = new URL(req.url);
      if (u.pathname === "/api/version") return Response.json({ version: "0.32.14" });
      if (u.pathname === "/api/chat" && gate) {
        const body: any = await req.clone().json().catch(() => ({}));
        const kind = kindOf(body);
        const holdHere = (mode === "hold-questions" && kind === "enough,questions") || (mode === "hold-planning" && kind.includes("too_big")) || (mode === "hold-job" && kind === "tasks");
        if (holdHere) {
          gate.reached();
          await gateOpened;
        }
      }
      return fetch(fake.url + u.pathname, { method: req.method, headers: req.headers, body: req.method === "POST" ? req.body : undefined });
    },
  });
  const probe = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response("x") });
  port = probe.port;
  probe.stop(true);
  opts = { home: testHome, port, realHome, ollamaUrl: `http://127.0.0.1:${front.port}` };
  await start(opts);
}, 60000);

afterAll(async () => {
  try {
    await stop(opts);
  } catch {
    // nothing to stop
  }
  front?.stop(true);
  fake?.stop();
  rmSync(base, { recursive: true, force: true });
}, 60000);

let current: ReturnType<typeof newGate>;
beforeEach(() => {
  mode = "plain";
  for (const k of Object.keys(calls)) delete calls[k];
  current = newGate();
  gate = current;
  gateOpened = current.opened;
});
afterEach(async () => {
  // Let any held model call go, and end any feature a test left alive, so the next test starts with a free server.
  current.open();
  gate = null;
  for (const f of (await ask("GET", "/v1/features")).features ?? []) {
    if (!["done", "stopped", "not_agreed"].includes(f.state)) await ask("POST", `/v1/features/${f.id}/stop`);
  }
});

/** The phone's routes, copied from the M63zj runner test; the runner may use these and no others. */
const PHONE_ROUTES: RegExp[] = [
  /^(GET|POST) \/v1\/projects$/,
  /^POST \/v1\/features$/,
  /^GET \/v1\/features\/[^/]+(\/live)?$/,
  /^POST \/v1\/features\/[^/]+\/(answers|enough|plan\/approve)$/,
  /^GET \/v1\/jobs\/[^/]+(\/sign-off)?$/,
  /^POST \/v1\/jobs\/[^/]+\/(answers|approve|sign-off\/approve)$/,
  /^POST \/v1\/jobs\/[^/]+\/package\/(allow|refuse)$/,
];
/** The routes the runner must never use (featureRoutes.ts, jobRoutes.ts): try again, re-plan, skip, stop and their kin. */
const NEVER_ROUTES: RegExp[] = [
  /^POST \/v1\/features\/[^/]+\/(try-again|replan|skip|stop|carry-on|plan\/reject)$/,
  /^POST \/v1\/jobs\/[^/]+\/(stop|cancel|delete|throw-away|resume|reject|send-back|library-step\/(allow|refuse)|task-question)$/,
  /^POST \/v1\/jobs\/delete-dead$/,
];

const NAME = (s: string) => `${fixture.name}-${s}`;
function failedRun(name: string, extra: Partial<Parameters<typeof runFeature>[0]> = {}): { dir: string; run: Promise<RunResult> } {
  const dir = join(base, `run-${name}`);
  return { dir, run: runFeature({ baseUrl: url(), token: tokenOf(), feature: { ...fixture, name }, pollMs: 40, maxMs: 120000, outDir: dir, ...extra }) };
}

/** M63zk-AC3, shared by every failing run: the log, the project and the run folder. */
function expectFailedRunFolder(dir: string, result: RunResult, reason: RegExp, projectMade: boolean): any[] {
  expect(result.pass).toBe(false);
  expect(result.reason).toMatch(reason);
  const log = readFileSync(join(dir, "requests.jsonl"), "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
  expect(log.length).toBeGreaterThan(0);
  for (const r of log) {
    const route = `${r.method} ${r.path}`;
    expect(NEVER_ROUTES.some((re) => re.test(route))).toBe(false);
    expect(PHONE_ROUTES.some((re) => re.test(route))).toBe(true);
  }
  const report = readFileSync(join(dir, "report.md"), "utf8").split("\n");
  expect(report).toContain("- Result: FAIL");
  expect(report.find((l) => l.startsWith("- Where it stopped:"))).toBeTruthy();
  expect(report.find((l) => l.startsWith("- The server's reason:"))).toMatch(reason);
  // Every record the runner got is kept in the folder.
  const okGet = (re: RegExp) => log.filter((r) => r.method === "GET" && r.status < 400 && re.test(r.path));
  expect(existsSync(join(dir, "feature.json"))).toBe(okGet(/^\/v1\/features\/[^/]+$/).length > 0);
  for (const r of okGet(/^\/v1\/jobs\/[^/]+$/)) expect(existsSync(join(dir, "jobs", `${r.path.split("/")[3]}.json`))).toBe(true);
  const gitLog = readFileSync(join(dir, "git-log.txt"), "utf8");
  const made = log.find((r) => r.method === "POST" && r.path === "/v1/projects" && r.status < 400);
  expect(!!made).toBe(projectMade);
  if (made) {
    const folder: string = JSON.parse(made.response).project.folder;
    // The runner did not touch the project: nothing changed in its folder, and the log it saved is the project's own.
    expect(execFileSync("git", ["-C", folder, "status", "--porcelain"], { encoding: "utf8" })).toBe("");
    expect(gitLog).toBe(execFileSync("git", ["-C", folder, "log"], { encoding: "utf8" }));
  } else {
    expect(gitLog).toContain("not made");
  }
  return log;
}

describe("e2e runner failure stops (FR135)", () => {
  // M63zk-AC1: the feature or the job becomes paused, stuck or stopped. The server never says "feature stuck" nor "job paused", so those two
  // are covered here only; the other four are driven end to end below.
  it("M63zk-AC1: paused, stuck and stopped are a failure for both the feature and the job, and a state in progress is not", () => {
    for (const state of ["paused", "stuck", "stopped"]) {
      expect(failureFor("feature", { id: "f1", state, pause_reason: "because" })).toContain(state);
      expect(failureFor("feature", { id: "f1", state, pause_reason: "because" })).toContain("because");
      expect(failureFor("job", { id: "j1", state, stuck: { reason: "so there" } })).toContain(state);
      expect(failureFor("job", { id: "j1", state, stuck: { reason: "so there" } })).toContain("j1");
    }
    expect(failureFor("job", { id: "j1", state: "stuck", stuck: { reason: "so there" } })).toContain("so there");
    for (const state of ["running", "waiting_for_you", "done"]) {
      expect(failureFor("feature", { id: "f1", state })).toBeUndefined();
      expect(failureFor("job", { id: "j1", state })).toBeUndefined();
    }
  });

  it("M63zk-AC1: the feature becomes paused (its plan never usable): FAIL with the server's pause reason", async () => {
    mode = "bad-plan";
    const { dir, run } = failedRun(NAME("paused"));
    const result = await run;
    const feature = await featureOf(NAME("paused"));
    expect(feature.state).toBe("paused");
    expect(feature.pause_reason).toBeTruthy();
    expectFailedRunFolder(dir, result, /the feature became paused/, true);
    expect(result.reason).toContain(feature.pause_reason);
    expect(readFileSync(join(dir, "report.md"), "utf8")).toContain(feature.pause_reason);
  }, 120000);

  it("M63zk-AC1: the feature becomes stopped: FAIL", async () => {
    mode = "hold-planning";
    const { dir, run } = failedRun(NAME("fstopped"));
    await current.held;
    const feature = await featureOf(NAME("fstopped"));
    await ask("POST", `/v1/features/${feature.id}/stop`);
    const result = await run;
    const log = expectFailedRunFolder(dir, result, /the feature became stopped/, true);
    expect(log.filter((r) => /stop/.test(r.path))).toEqual([]); // the test stopped it, not the runner
  }, 120000);

  it("M63zk-AC1: the current job becomes stuck: FAIL naming the job and the server's reason", async () => {
    mode = "bad-proposal";
    const { dir, run } = failedRun(NAME("jstuck"));
    const result = await run;
    const feature = await featureOf(NAME("jstuck"));
    const job = await ask("GET", `/v1/jobs/${feature.jobs[0].id}`);
    expect(job.state).toBe("stuck");
    expect(job.stuck.reason).toBeTruthy();
    expectFailedRunFolder(dir, result, new RegExp(`job ${job.id} became stuck`), true);
    expect(result.reason).toContain(job.stuck.reason);
    expect(readFileSync(join(dir, "report.md"), "utf8").split("\n").find((l) => l.startsWith("- Where it stopped:"))).toContain(job.id);
  }, 120000);

  it("M63zk-AC1: the current job becomes stopped: FAIL naming the job", async () => {
    mode = "hold-job";
    const { dir, run } = failedRun(NAME("jstopped"));
    await current.held;
    const feature = await featureOf(NAME("jstopped"));
    const jobId: string = feature.jobs[0].id;
    await waitFor("the job running", async () => ((await ask("GET", `/v1/jobs/${jobId}`)).state === "running" ? true : undefined));
    await ask("POST", `/v1/jobs/${jobId}/stop`);
    const result = await run;
    const log = expectFailedRunFolder(dir, result, /job \S+ became stopped/, true);
    expect(result.reason).toContain("stopped");
    expect(log.filter((r) => /stop/.test(r.path))).toEqual([]);
  }, 120000);

  it("M63zk-AC2: nothing in the feature's or job's record changes for the stall time: FAIL saying so", async () => {
    mode = "hold-questions";
    const { dir, run } = failedRun(NAME("stall"), { stallMs: 1500 });
    const started = Date.now();
    const result = await run;
    expect(Date.now() - started).toBeLessThan(60000);
    expectFailedRunFolder(dir, result, /nothing in the feature's or current job's record changed for/, true);
  }, 120000);

  it("M63zk-AC2: a route that refuses ends the run as FAIL", async () => {
    const { dir, run } = failedRun(NAME("refused"), { token: "not-the-token" });
    const result = await run;
    expectFailedRunFolder(dir, result, /POST \/v1\/projects was refused with 401/, false);
  }, 60000);
});

describe("e2e runner plan guard (FR135)", () => {
  it("M63zk-AC2: a plan with a job with no checks ends the run as FAIL and the plan is not approved", async () => {
    // The real server refuses such a plan itself, so the phone's routes are stood in for here.
    const folder = join(base, "stand-in-project");
    mkdirSync(folder, { recursive: true });
    for (const args of [["init", "-q"], ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "first"]]) execFileSync("git", ["-C", folder, ...args]);
    const stand = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch: async (req) => {
        const path = new URL(req.url).pathname;
        if (req.method === "POST" && path === "/v1/projects") return Response.json({ project: { name: "p", folder } }, { status: 201 });
        if (req.method === "POST" && path === "/v1/features") return Response.json({ id: "stand-in" }, { status: 201 });
        if (req.method === "GET" && path === "/v1/features/stand-in") return Response.json({ id: "stand-in", state: "waiting_for_plan_approval", plan: { jobs: [{}, {}], check_jobs: [1] } });
        return Response.json({ error: { message: "not expected" } }, { status: 404 });
      },
    });
    try {
      const dir = join(base, "run-noplan");
      const result = await runFeature({ baseUrl: `http://127.0.0.1:${stand.port}`, token: "t", feature: { ...fixture, name: NAME("noplan") }, pollMs: 20, outDir: dir });
      const log = expectFailedRunFolder(dir, result, /plan has a job with no checks/, true);
      expect(log.some((r) => /plan\/approve/.test(r.path))).toBe(false);
    } finally {
      stand.stop(true);
    }
  }, 60000);
});
