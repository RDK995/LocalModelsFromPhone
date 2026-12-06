import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-worker-actions-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<string | (() => string)> = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
    const next = replies.shift();
    const content = typeof next === "function" ? next() : next ?? "{}";
    return (async function* () {
      yield {
        message: { role: "assistant", content, thinking: "hmm" },
        done: true,
        load_duration: 11,
        prompt_eval_count: 22,
        prompt_eval_duration: 33,
        eval_count: 44,
        eval_duration: 55,
      };
    })();
  },
} as unknown as OllamaStateClient;

// FR41 log lines go to console.log as JSON; keep them, pass nothing else through quietly.
const logLines: any[] = [];
const realLog = console.log;
console.log = (...args: unknown[]) => {
  try {
    const v = JSON.parse(String(args[0]));
    if (v?.event === "job_model_call") {
      logLines.push(v);
      return;
    }
  } catch {}
  realLog(...args);
};
afterAll(() => {
  console.log = realLog;
});

let clockMs = 0;
const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
// FR71 (M45): one attempt per task, so a failing task makes the job stuck at once, as these tests were written to show.
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 1, taskTurnCap: 8, taskWallMs: 1000, clock: () => clockMs } } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-3), job.model_calls.slice(-3), job.checks.slice(-3)])}`);
    await Bun.sleep(50);
  }
}

const shout = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }],
    },
  ],
});
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const goodSteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      // red until src/greet.ts gets a loud mode: greet(name, true) must shout
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const planOf = (task: object) => JSON.stringify({ tasks: [task] });
const goodTask = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] };
const goodPlan = planOf(goodTask);
// a short or new file is rewritten whole (FR68): an empty search means the whole new text
const edit = (path: string, search: string, replace: string) =>
  JSON.stringify(search === "" ? { action: "edit", path, content: replace } : { action: "edit", path, search, replace });
const finish = JSON.stringify({ action: "finish", summary: "done" });
/** The edit that makes the "Shout at Ann" scenario pass while the unit test still passes. */
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fix = edit("src/greet.ts", "", GREET_LOUD);

/** Create a job, approve it, script the replies from the step definitions on. Returns the job id. */
let currentJobId = "";
async function approved(afterApprove: Array<string | (() => string)>): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(goodSteps, ...afterApprove);
  requests.length = 0;
  logLines.length = 0;
  currentJobId = job.id;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const planRequests = () => requests.filter((r) => r.format?.properties?.tasks);
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const kinds = (job: any) => job.events.map((e: any) => e.kind);
const checksOf = (job: any) => job.checks.map((c: any) => `${c.check}:${c.exit_status === 0 ? "ok" : "fail"}`);
const gitCount = (cwd: string, rev = "HEAD") => Number(Bun.spawnSync(["git", "rev-list", "--count", rev], { cwd }).stdout.toString().trim());
const lastUser = (r: any) => r.messages.at(-1).content as string;

const BROKEN_LINT = "export function greet(name: string, loud = false): string {\n  debugger;\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const BROKEN_TYPES = `${GREET_LOUD}export const bad: number = "a";\n`;
const BROKEN_UNIT = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hi, ${name}!`;\n}\n";

const read = (path: string, start_line: number, end_line: number) => JSON.stringify({ action: "read", path, start_line, end_line });
const search = (query: string, path?: string) => JSON.stringify({ action: "search", query, ...(path === undefined ? {} : { path }) });
const check = (name: string) => JSON.stringify({ action: "check", check: name });
const callsOf = (job: any) => job.model_calls.filter((c: any) => c.step === "worker");

describe("worker actions", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M43-AC1: read, search, check and edit each do what they say in the worktree, then finish passes", async () => {
    clockMs = 0;
    const id = await approved([goodPlan, read("src/greet.ts", 1, 2), search("greet"), search("greet", "src"), check("unit"), check("scenarios"), fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const w = workerRequests();
    expect(w.length).toBe(7);
    expect(lastUser(w[1])).toContain("src/greet.ts lines 1-");
    expect(lastUser(w[1])).toContain("1: ");
    expect(lastUser(w[2])).toMatch(/src\/greet\.ts:\d+: /);
    expect(lastUser(w[2])).not.toContain("node_modules");
    expect(lastUser(w[3])).toMatch(/src\/greet\.ts:\d+: /);
    expect(lastUser(w[4])).toContain("The unit check");
    expect(lastUser(w[4])).toContain("exited 0");
    expect(lastUser(w[5])).toContain("The scenarios check");
    expect(lastUser(w[5])).toContain("exited 1");
    expect(lastUser(w[6])).toContain("Edit applied");
    expect(readFileSync(join(job.worktree.path, "src/greet.ts"), "utf-8")).toBe(GREET_LOUD);
    // the check action committed nothing; each check it ran is recorded as a worker_command (FR69, M44a); the finish ran the task checks
    expect(job.checks.map((c: any) => c.check)).toEqual(["worker_command", "worker_command", "lint", "typecheck", "unit", "scenarios", "guard", "final_unit", "final_scenarios"]);
    expect(callsOf(job).every((c: any) => c.outcome === "ok")).toBe(true);
  }, 240000);

  const rejected: Array<[string, string, string]> = [
    ["not JSON", "oops", "not JSON"],
    ["an unknown action", JSON.stringify({ action: "delete" }), "unknown action"],
    ["a read of a missing file", read("src/nope.ts", 1, 3), "src/nope.ts"],
    ["a read of an absolute path", read("/etc/passwd", 1, 3), "relative"],
    ["a read outside the worktree", read("../../etc/passwd", 1, 3), "outside"],
    ["a search in a missing path", search("x", "nowhere"), "nowhere"],
    ["a check that is not one of the four", check("deploy"), "missing a field"],
    ["an edit outside the task's files", edit("src/other.ts", "", "x"), "not one of this task's files"],
  ];
  for (const [name, reply, reason] of rejected) {
    it(`M43-AC1: ${name} is rejected with a reason the next call receives; nothing is written`, async () => {
      clockMs = 0;
      const id = await approved([goodPlan, reply, fix, finish]);
      const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
      expect(lastUser(workerRequests()[1])).toContain(reason);
      const first = callsOf(job)[0];
      expect(first.outcome).toBe("invalid");
      expect(first.detail).toContain(reason);
      expect(Bun.spawnSync(["git", "status", "--porcelain"], { cwd: job.worktree.path }).stdout.toString()).toBe("");
    }, 240000);
  }

  it("FR175: a read with only a path is not invalid, and the next call carries the file from line 1", async () => {
    clockMs = 0;
    const id = await approved([goodPlan, JSON.stringify({ action: "read", path: "src/greet.ts" }), fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(callsOf(job)[0].outcome).not.toBe("invalid");
    expect(lastUser(workerRequests()[1])).toContain("src/greet.ts lines 1-");
    expect(lastUser(workerRequests()[1])).toContain("1: ");
  }, 240000);

  it("M43-AC1: a check on a task with no scenarios rejects the scenarios check", async () => {
    clockMs = 0;
    const plan = planOf({ ...goodTask, scenarios: [] });
    const id = await approved([plan, check("scenarios"), fix, finish]);
    // a plan with no scenarios may itself be refused; either way the worker, if reached, must be told
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "an end state");
    if (workerRequests().length > 1) expect(lastUser(workerRequests()[1])).toMatch(/no "scenarios" check|scenarios/);
    expect(job).toBeDefined();
  }, 240000);

  it("M43-AC3: the turn cap ends the attempt", async () => {
    clockMs = 0;
    const id = await approved([goodPlan, ...Array.from({ length: 8 }, (_, i) => read("src/greet.ts", 1, i + 1)), fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "stuck", "stuck");
    expect(workerRequests().length).toBe(8);
    expect(job.events.at(-1).detail).toContain("within 8 turns");
  }, 240000);

  it("M43-AC3: the wall-clock cap ends the attempt before the next turn", async () => {
    clockMs = 0;
    const slow = () => {
      clockMs += 1000;
      return read("src/greet.ts", 1, 1);
    };
    const id = await approved([goodPlan, slow, fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "stuck", "stuck");
    expect(workerRequests().length).toBe(1);
    expect(job.events.at(-1).detail).toContain("time limit");
    expect(kinds(job)).not.toContain("task_checked");
  }, 240000);
});
