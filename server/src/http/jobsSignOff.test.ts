import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-signoff-"));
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

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir } });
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
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}`);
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

const gitOut = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString().trim();
const twoTaskPlan = JSON.stringify({ tasks: [goodTask, { ...goodTask, goal: "comment the greeting" }] });
const comment = edit("src/greet.ts", "export function greet", "// shouts when asked\nexport function greet");
const taskSequence = ["lint", "typecheck", "unit", "scenarios", "guard"];

describe("final run and ready for sign-off", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M40b-AC2: after the last task the full unit suite and every scenario run once more, the job is ready for sign-off, and the record holds every command", async () => {
    const id = await approved([twoTaskPlan, fix, finish, comment, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(job.state).toBe("ready_for_sign_off");
    expect(job.stage).toBe("ready_for_sign_off");
    expect(job.waiting_for).toBeNull();
    expect(job.checks.map((c: any) => c.check)).toEqual([...taskSequence, ...taskSequence, "final_unit", "final_scenarios"]);
    expect(job.checks.every((c: any) => c.exit_status === 0 && typeof c.at === "string" && typeof c.command === "string" && typeof c.output === "string")).toBe(true);
    const [finalUnit, finalScenarios] = job.checks.slice(-2);
    expect(finalUnit.command).toBe("bun test");
    expect(finalUnit.task).toBeNull();
    expect(finalScenarios.command).toBe("bun run scenarios");
    expect(finalScenarios.command).not.toContain("--name");
    expect(finalScenarios.task).toBeNull();
    const k = kinds(job);
    expect(k.indexOf("tasks_checked")).toBeGreaterThan(-1);
    expect(k.indexOf("ready_for_sign_off")).toBeGreaterThan(k.indexOf("tasks_checked"));
    expect(k).not.toContain("stuck");
    // one commit per task on top of the frozen-checks commit
    const path = job.worktree.path;
    expect(gitCount(path)).toBe(gitCount(path, job.frozen_checks.commit) + 2);
    expect(gitOut(path, "status", "--porcelain")).toBe("");
  }, 240000);

  it("M40b-AC2: GET /v1/jobs/<id> returns the new state unchanged", async () => {
    const list = (await (await get("/v1/jobs")).json()) as any;
    const jobs = Array.isArray(list) ? list : list.jobs;
    expect(jobs.some((j: any) => j.state === "ready_for_sign_off")).toBe(true);
  }, 240000);

  it("M40b-AC2: a failing final run makes the job stuck, not ready, and keeps the failing command, exit status and trimmed output", async () => {
    // The project's unit command is the whole suite, but the task only runs src/greet.test.ts. A failing test file
    // committed in the project before the job starts is therefore seen only by the final run.
    const repo = join(base, "root", "demo");
    writeFileSync(join(repo, "src", "extra.test.ts"), 'import { expect, test } from "bun:test";\ntest("never passes", () => {\n  expect(1 + 1).toBe(3);\n});\n');
    gitOut(repo, "add", "-A");
    gitOut(repo, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-m", "add a failing test");
    const narrow = planOf({ ...goodTask, unit_test_command: "bun test src/greet.test.ts" });
    const id = await approved([narrow, fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "stuck");
    expect(job.state).toBe("stuck");
    expect(job.checks.map((c: any) => c.check)).toEqual([...taskSequence, "final_unit"]);
    const failed = job.checks.at(-1);
    expect(failed.exit_status).not.toBe(0);
    expect(failed.command).toBe("bun test");
    expect(failed.output).toContain("never passes");
    expect(kinds(job)).toContain("tasks_checked");
    expect(kinds(job)).not.toContain("ready_for_sign_off");
    expect(job.events.at(-1).kind).toBe("stuck");
    expect(job.events.at(-1).detail).toContain("final_unit check failed");
  }, 240000);
});
