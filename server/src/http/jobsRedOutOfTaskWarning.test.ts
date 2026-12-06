import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JobService } from "../jobs/jobs";

// M63zzzzb T2 (FR197 (1), (2), (5), AC196 (b), (c)): the job path's red check uses the certain-only out-of-task rule.
const base = mkdtempSync(join(tmpdir(), "jobs-red-oot-warn-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true };
    })();
  },
} as unknown as OllamaStateClient;

const realLog = console.log;
console.log = (...args: unknown[]) => {
  try {
    if (JSON.parse(String(args[0]))?.event === "job_model_call") return;
  } catch {}
  realLog(...args);
};
afterAll(() => {
  console.log = realLog;
});

const configFile = join(base, "projects.json");
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir: join(base, "worktrees"), taskLimits: { taskAttemptCap: 1, taskTurnCap: 8, taskWallMs: 60000, redGreen: true } },
});
afterAll(() => server.stop(true));
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}`);
    await Bun.sleep(50);
  }
}

const shout = JSON.stringify({
  feature: "Greeting",
  scenarios: [{ name: "Shout at Ann", given: [{ phrase: "the name {string}", args: ["Ann"] }], when: [{ phrase: "I greet them", args: [] }], then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }] }],
});
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const goodSteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const finish = JSON.stringify({ action: "finish", summary: "done" });
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const LOUD = "src/loud.test.ts";
const readingTest = (file: string) =>
  `import { expect, test } from "bun:test";\nimport { readFileSync } from "fs";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect(readFileSync("${file}", "utf-8").length + (greet as (n: string, l?: boolean) => string)("Ann", true).length).toBe(5);\n});\n`;
const task = (over: object = {}) => ({ goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"], ...over });
const otherTask = { goal: "settings", files: ["config/owned.json"], test_file: "", unit_test_command: "bun test", scenarios: [] };

async function run(plan: object, afterApprove: string[]): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(goodSteps, JSON.stringify(plan), ...afterApprove);
  requests.length = 0;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}

describe("through the job API: out-of-task reads are certain-only (FR197)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("AC196 (b): a red test reading an unowned missing file is let through with one red_out_of_task_warning event; the worker never sees it", async () => {
    const test = readingTest("config/unowned.json");
    const id = await run({ tasks: [task()] }, [edit(LOUD, test), finish, finish, finish, finish]);
    const job = await waitUntil(id, (j) => j.events.some((e: any) => e.kind === "red_passed") && (j.state === "stuck" || j.state === "ready_for_sign_off"), "red passed and an end state");
    const failed = job.events.filter((e: any) => e.kind === "check_failed").map((e: any) => e.detail as string);
    expect(failed.some((d: string) => d.includes("may not create"))).toBe(false);
    const warnings = job.events.filter((e: any) => e.kind === "red_out_of_task_warning");
    expect(warnings.length).toBe(1);
    expect(warnings[0].detail).toBe(`task 1: ${LOUD} reads config/unowned.json, which no task owns; let through`);
    for (const r of requests) for (const m of r.messages ?? []) {
      expect(String(m.content)).not.toContain("red_out_of_task_warning");
      expect(String(m.content)).not.toContain("which no task owns");
    }
  }, 240000);

  it("AC196 (b), FR224: a red test reading a file another task of the same job lists counts it as its own: not turned down, no warning", async () => {
    const test = readingTest("config/owned.json");
    const id = await run({ tasks: [task(), otherTask] }, [edit(LOUD, test), finish, finish, finish, finish]);
    const job = await waitUntil(id, (j) => j.events.some((e: any) => e.kind === "red_passed") && (j.state === "stuck" || j.state === "ready_for_sign_off"), "red passed and an end state");
    const failed = job.events.filter((e: any) => e.kind === "check_failed").map((e: any) => e.detail as string);
    expect(failed.some((d: string) => d.includes("may not create") || d.includes("(they belong to task 2)"))).toBe(false);
    expect(job.events.some((e: any) => e.kind === "red_out_of_task_warning")).toBe(false);
  }, 240000);
});

describe("JobService.checkRed with a feature plan (FR197 (5), AC196 (c))", () => {
  // The job-API harness has no feature-linked job, so checkRed is called directly on a feature job built by hand.
  async function feature(laterJobRequests?: (id: string, index: number) => string[]) {
    const dir = mkdtempSync(join(base, "svc-"));
    const wt = join(dir, "wt");
    mkdirSync(join(wt, "src"), { recursive: true });
    const git = (...a: string[]) => Bun.spawnSync(["git", ...a], { cwd: wt });
    git("init", "-q");
    git("config", "user.email", "t@t");
    git("config", "user.name", "t");
    writeFileSync(join(wt, "src/greet.ts"), "export const greet = (n: string) => `Hello, ${n}!`;\n");
    git("add", "-A");
    git("commit", "-q", "-m", "base");
    writeFileSync(join(wt, LOUD), readingTest("config/later.json"));
    const calls: Array<[string, number]> = [];
    const service = new JobService(join(dir, "jobs"), fakeOllama as never, () => ({ folder: wt, language: "typescript" }), join(dir, "wts"), undefined, undefined, {}, {
      laterJobRequests: laterJobRequests && ((id, index) => (calls.push([id, index]), laterJobRequests(id, index))),
    });
    const job: any = {
      id: "j1", project: "demo", events: [], checks: [], model_calls: [],
      plan: { tasks: [task()] },
      feature: { id: "feat1", index: 2, total: 4, branch: "b" },
    };
    const result = await (service as any).checkRed(job, 0, wt);
    return { job, result, calls };
  }

  it("turns the test down naming the later job that owns the file", async () => {
    const { job, result, calls } = await feature(() => ["Add the page", "Write config/later.json and use it"]);
    expect(calls).toEqual([["feat1", 2]]);
    expect(result.ok).toBe(false);
    expect(result.reason).toContain(" (they belong to job 4)");
    expect(job.events.some((e: any) => e.kind === "red_out_of_task_warning")).toBe(false);
  }, 120000);

  it("lets it through with a warning when no later job names the file", async () => {
    const { job, result } = await feature(() => ["Add the page"]);
    expect(result.ok).toBe(true);
    expect(job.events.filter((e: any) => e.kind === "red_out_of_task_warning").length).toBe(1);
  }, 120000);
});
