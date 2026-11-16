import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JobService, type TaskLimits } from "../jobs/jobs";

/**
 * M63zzzzzzh-AC2 / FR245 (2), (3): the stored options of a task question never contain a model-written stop option, "Stop the job" is
 * always last, and an answer that means stop (also from a question saved before this change) makes the job stuck at once.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-ladder-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<string | (() => string)> = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
    const next = replies.shift();
    const content = typeof next === "function" ? next() : next ?? "{}";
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

let clockMs = 0;
const configFile = join(base, "projects.json");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => servers.forEach((s) => s.stop(true)));

function serverWith(name: string, limits: TaskLimits) {
  const server = createServer({
    ollama: fakeOllama,
    port: 0,
    projects: { configFile },
    jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, `jobs-${name}`), worktreesDir: join(base, `wt-${name}`), taskLimits: { clock: () => clockMs, ...limits } },
  });
  servers.push(server);
  return { server, jobsDir: join(base, `jobs-${name}`), ...apiOf(() => server.port) };
}
const apiOf = (port: () => number | undefined) => ({
  post: (path: string, body?: unknown) =>
    fetch(`http://127.0.0.1:${port()}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
  get: (path: string) => fetch(`http://127.0.0.1:${port()}${path}`, { headers: auth }),
});
type Api = ReturnType<typeof apiOf>;

async function waitUntil(api: Api, id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await api.get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-4), job.model_calls.slice(-3)])}`);
    await Bun.sleep(50);
  }
}
const waitingForQuestion = (api: Api, id: string) =>
  waitUntil(api, id, (j) => (j.state === "waiting_for_you" && j.waiting_for === "task_question") || j.state === "stuck" || j.state === "ready_for_sign_off", "waiting for a task question");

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
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const task = (goal: string, scenarios = ["Shout at Ann"]) => ({ goal, files: ["src/greet.ts"], unit_test_command: "bun test", scenarios });
const planOf = (...tasks: ReturnType<typeof task>[]) => JSON.stringify({ tasks });
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
/** Loud, but forgets the upper case: the scenario fails ("HELLO, Ann!"), the kit's unit test still passes. */
const GREET_BROKEN = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name}!` : `Hello, ${name}!`;\n}\n";
const fix = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const brk = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_BROKEN });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const read = JSON.stringify({ action: "read", path: "src/greet.ts", start_line: 1, end_line: 2 });

async function approved(api: Api, afterApprove: Array<string | (() => string)>): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(api, job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(goodSteps, ...afterApprove);
  requests.length = 0;
  expect((await api.post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const planRequests = () => requests.filter((r) => r.format?.properties?.tasks);
const questionRequests = () => requests.filter((r) => r.format?.properties?.question);
const firstUser = (r: any) => r.messages.find((m: any) => m.role === "user").content as string;
const kinds = (job: any) => job.events.map((e: any) => e.kind);
const LADDER = new Set(["task_retry", "task_retry_fresh", "task_split", "task_question", "task_question_answered"]);
const ladderKinds = (job: any) => kinds(job).filter((k: string) => LADDER.has(k));
const gitOut = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString();
function expectKept(job: any) {
  expect(existsSync(job.worktree.path)).toBe(true);
  expect(gitOut(job.worktree.path, "branch", "--list", job.worktree.branch)).toContain(job.worktree.branch);
  expect(gitOut(job.worktree.path, "log", "--format=%s")).toContain("ken-code: checks frozen");
}

const MODEL_OPTIONS = ["Restart with simpler test expectations", "Skip the test file and only modify App.tsx", "Manually review the current code first", "Cancel the task for now"];
const questionReply = JSON.stringify({ question: "The greeting task keeps failing. How should I go on?", options: MODEL_OPTIONS });

/** A job that fails three attempts, skips its split and waits on the model's question. */
async function waitingJob(L: ReturnType<typeof serverWith>) {
  const id = await approved(L, [planOf(task("shout the greeting")), "{}", "{}", "{}", planOf(task("one only")), "not json", questionReply]);
  const waiting = await waitingForQuestion(L, id);
  expect(waiting.waiting_for).toBe("task_question");
  return { id, waiting };
}

describe("a task-question answer that means stop always stops the job (FR245)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("(a) the stored options are the model's first three plus 'Stop the job' last, with the model's stop option removed", async () => {
    const L = serverWith("stored", { taskTurnCap: 1, taskWallMs: 600_000 });
    const { waiting } = await waitingJob(L);
    expect(waiting.task_question.options).toEqual([...MODEL_OPTIONS.slice(0, 3), "Stop the job"]);
  }, 240000);

  it("(b) answering 'Stop the job' makes the job stuck at once with no further worker request", async () => {
    const L = serverWith("stop", { taskTurnCap: 1, taskWallMs: 600_000 });
    const { id, waiting } = await waitingJob(L);
    const workerBefore = workerRequests().length;
    expect((await L.post(`/v1/jobs/${id}/task-question`, { choice: waiting.task_question.options.length - 1 })).status).toBe(200);
    const job = await waitUntil(L, id, (j) => j.state === "stuck", "stuck");
    expect(workerRequests().length).toBe(workerBefore);
    expect(job.stuck.reason).toContain("Stop the job");
  }, 240000);

  it("(c) a question saved before this change whose chosen option is 'Cancel the task for now' also makes the job stuck at once", async () => {
    const L = serverWith("legacy", { taskTurnCap: 1, taskWallMs: 600_000 });
    const { id } = await waitingJob(L);
    const workerBefore = workerRequests().length;
    // seed the old kind of stored question: swap the pending question's options just before the answer is taken
    const proto = JobService.prototype as any;
    const original = proto.answerTaskQuestion;
    proto.answerTaskQuestion = function (this: any, jobId: string, choice: unknown, confirm?: unknown) {
      this.questionWaiters.get(jobId).job.task_question.options = [...MODEL_OPTIONS.slice(0, 3), "Cancel the task for now"];
      return original.call(this, jobId, choice, confirm);
    };
    try {
      expect((await L.post(`/v1/jobs/${id}/task-question`, { choice: 3 })).status).toBe(200);
    } finally {
      proto.answerTaskQuestion = original;
    }
    const job = await waitUntil(L, id, (j) => j.state === "stuck", "stuck");
    expect(job.task_question.decision.option).toBe("Cancel the task for now");
    expect(workerRequests().length).toBe(workerBefore);
  }, 240000);

  it("(d) choosing another option still reaches the next attempt as 'The owner chose: ...'", async () => {
    const L = serverWith("other", { taskTurnCap: 1, taskWallMs: 600_000 });
    const { id } = await waitingJob(L);
    const workerBefore = workerRequests().length;
    replies.push(finish);
    expect((await L.post(`/v1/jobs/${id}/task-question`, { choice: 2 })).status).toBe(200);
    await waitUntil(L, id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off", "next attempt done");
    const w = workerRequests();
    expect(w.length).toBeGreaterThan(workerBefore);
    expect(firstUser(w[workerBefore])).toContain("The owner chose: Manually review the current code first");
  }, 240000);
});
