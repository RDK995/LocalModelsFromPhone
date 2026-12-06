import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { type TaskLimits, FALLBACK_TASK_OPTIONS } from "../jobs/jobs";
import { carriableTaskOptions, isSplitOption, isUndoableLimitOption } from "../jobs/taskQuestionOptions";

/**
 * M63zzzzzzh-AC2 / FR245 (2), (3): the stored options of a task question never contain a model-written stop option, "Stop the job" is
 * always last, and an answer that means stop (also from a question saved before this change) makes the job stuck at once.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-tqopts-"));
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


const questionWith = (options: string[]) => JSON.stringify({ question: "The greeting task keeps failing. How should I go on?", options });

/** A job that fails three attempts, skips its split and waits on the model's question. */
async function waitingJob(L: ReturnType<typeof serverWith>, options: string[]) {
  const id = await approved(L, [planOf(task("shout the greeting")), "{}", "{}", "{}", planOf(task("one only")), "not json", questionWith(options)]);
  const waiting = await waitingForQuestion(L, id);
  expect(waiting.waiting_for).toBe("task_question");
  return { id, waiting };
}
const limits = { taskTurnCap: 1, taskWallMs: 600_000 };

describe("the wording rule for options the server cannot carry out (FR249 (3))", () => {
  it("drops options asking for a raised turn, attempt or time limit", () => {
    for (const o of ["Increase the turn limit to 20 and retry", "Allow more attempts", "Give it more time", "Raise the attempt limit", "Extend the timeout", "Bump the turns to 30", "Allow more retries"]) {
      expect(isUndoableLimitOption(o)).toBe(true);
    }
  });
  it("keeps other options", () => {
    for (const o of ["Try once more", "Try again with a note", "Try a different approach", "Manually review and adjust the test", "Split the task", "Stop the job"]) {
      expect(isUndoableLimitOption(o)).toBe(false);
    }
  });
  it("(c) a split option is dropped only when the task was already split (pure filter, explicit flag)", () => {
    expect(isSplitOption("Split this task into smaller tasks")).toBe(true);
    expect(isSplitOption("Try once more")).toBe(false);
    const options = ["Split this task into smaller tasks", "Try a different approach"];
    expect(carriableTaskOptions(options, true)).toEqual(["Try a different approach"]);
    expect(carriableTaskOptions(options, false)).toEqual(options);
  });
});

describe("a stored task question holds only options the server can carry out (FR249 (3))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("(a) a turn-limit option is not stored, the other one is", async () => {
    const L = serverWith("a", limits);
    const { waiting } = await waitingJob(L, ["Increase the turn limit to 20 and retry", "Try a different approach"]);
    expect(waiting.task_question.options).not.toContain("Increase the turn limit to 20 and retry");
    expect(waiting.task_question.options).toContain("Try a different approach");
  }, 240000);

  it("(b) a reply of only such options stores the fixed options", async () => {
    const L = serverWith("b", limits);
    const { waiting } = await waitingJob(L, ["Increase the turn limit to 20 and retry", "Allow more attempts"]);
    expect(waiting.task_question.options).toEqual(FALLBACK_TASK_OPTIONS);
  }, 240000);

  it("(c) a split option is kept when the task has not been split", async () => {
    const L = serverWith("c", limits);
    const { waiting } = await waitingJob(L, ["Split this task into smaller tasks", "Try a different approach"]);
    expect(waiting.task_question.options).toEqual(["Split this task into smaller tasks", "Try a different approach", "Stop the job"]);
  }, 240000);

  it("(d) other options are stored as written", async () => {
    const L = serverWith("d", limits);
    const { waiting } = await waitingJob(L, ["Try once more with a note", "Manually review the current code first"]);
    expect(waiting.task_question.options).toEqual(["Try once more with a note", "Manually review the current code first", "Stop the job"]);
  }, 240000);
});
