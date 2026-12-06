import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_MODEL, MODEL_REPLY_CLIP_CHARS } from "../jobs/jobModel";

/**
 * M51g-AC1/AC2: every job model call records the reply text (clipped, marked), its full length and the thinking
 * length on model_calls[]; scenario-proposal and step-definition calls each write one FR41 log line.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-replies-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

type Scripted = string | (() => string) | { content: string; thinking?: string; throwAfter?: boolean };
const replies: Scripted[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
    const shifted = replies.shift() ?? "{}";
    const next = typeof shifted === "function" ? shifted() : shifted;
    const { content, thinking, throwAfter } = typeof next === "string" ? { content: next, thinking: undefined, throwAfter: false } : { throwAfter: false, thinking: undefined, ...next };
    return (async function* () {
      yield { message: { role: "assistant", content, ...(thinking === undefined ? {} : { thinking }) }, done: !throwAfter };
      if (throwAfter) throw new Error("connection lost");
    })();
  },
} as unknown as OllamaStateClient;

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
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => servers.forEach((s) => s.stop(true)));
function serverWith(name: string, taskLimits: object) {
  const server = createServer({
    ollama: fakeOllama,
    port: 0,
    projects: { configFile },
    jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, `jobs-${name}`), worktreesDir: join(base, `wt-${name}`), taskLimits },
  });
  servers.push(server);
  return {
    post: (path: string, body?: unknown) =>
      fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
    get: (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth }),
  };
}
type Api = ReturnType<typeof serverWith>;

async function waitUntil(api: Api, id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await api.get(`/v1/jobs/${id}`)).json()) as any;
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
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const task = (goal: string, scenarios = ["Shout at Ann"]) => ({ goal, files: ["src/greet.ts"], unit_test_command: "bun test", scenarios });
const planOf = (...tasks: ReturnType<typeof task>[]) => JSON.stringify({ tasks });
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fix = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const noQuestions = JSON.stringify({ questions: [] });

async function startJob(api: Api, first: Scripted[], afterApprove: Scripted[]): Promise<string> {
  replies.length = 0;
  replies.push(...first);
  const job = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(api, job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(...afterApprove);
  logLines.length = 0;
  expect((await api.post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const calls = (job: any, step: string) => job.model_calls.filter((c: any) => c.step === step);

describe("model replies are kept on model_calls[] (M51g)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M51g-AC1: questions, proposal (a not-JSON reply then an accepted one), step definitions, plan and worker turns all record their replies", async () => {
    const api = serverWith("main", { taskAttemptCap: 1 });
    const thought = "hmm, thinking";
    const id = await startJob(
      api,
      [{ content: noQuestions, thinking: thought }, "not json at all", shout],
      [goodSteps, { content: planOf(task("shout the greeting")), thinking: "plan thought" }, fix, finish]
    );
    const job = await waitUntil(api, id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "done");
    expect(job.state).toBe("ready_for_sign_off");

    const [questions] = calls(job, "questions");
    expect(questions).toMatchObject({ reply: noQuestions, reply_chars: noQuestions.length, reply_clipped: false, thinking_chars: thought.length });

    const proposals = calls(job, "proposal");
    expect(proposals.map((c: any) => c.outcome)).toEqual(["invalid", "ok"]);
    expect(proposals[0]).toMatchObject({ reply: "not json at all", reply_chars: 15, reply_clipped: false, thinking_chars: 0 });
    expect(proposals[1]).toMatchObject({ reply: shout, reply_chars: shout.length, reply_clipped: false, thinking_chars: 0 });

    const [stepDefs] = calls(job, "step_definitions");
    expect(stepDefs).toMatchObject({ reply: goodSteps, reply_chars: goodSteps.length, reply_clipped: false, thinking_chars: 0 });

    const [plan] = calls(job, "plan");
    expect(plan).toMatchObject({ reply: planOf(task("shout the greeting")), reply_clipped: false, thinking_chars: "plan thought".length });

    const workers = calls(job, "worker");
    expect(workers.map((c: any) => c.reply)).toEqual([fix, finish]);
    expect(workers.map((c: any) => c.reply_chars)).toEqual([fix.length, finish.length]);

    // AC2: one FR41 line per proposal call and per step-definition call, with the plan/worker fields
    const stepLogs = logLines.filter((l) => l.step === "step_definitions");
    expect(stepLogs.length).toBe(1);
    expect(stepLogs[0]).toMatchObject({ attempt: 1, thinking_chars: 0, outcome: "ok" });
    expect(Object.keys(stepLogs[0]).sort()).toEqual(Object.keys(logLines.find((l) => l.step === "worker")).sort());
  }, 240000);

  it("M51g-AC2: each scenario-proposal call writes exactly one FR41 line, with its attempt number", async () => {
    const api = serverWith("log", { taskAttemptCap: 1 });
    replies.length = 0;
    logLines.length = 0;
    replies.push(noQuestions, "not json at all", shout);
    const job = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    await waitUntil(api, job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    const proposalLogs = logLines.filter((l) => l.step === "proposal");
    expect(proposalLogs.map((l) => [l.attempt, l.outcome])).toEqual([[1, "ok"], [2, "ok"]]);
    expect(proposalLogs.every((l) => l.model === JOB_MODEL)).toBe(true);
    expect(Object.keys(proposalLogs[0]).sort()).toEqual(
      // FR82: the line also names the model that answered.
      ["event", "step", "model", "think", "attempt", "wall_ms", "load_duration", "prompt_eval_count", "prompt_eval_duration", "eval_count", "eval_duration", "thinking_chars", "outcome"].sort()
    );
  }, 240000);

  it("M51g-AC1: a reply over the limit is recorded clipped and marked; a call that throws keeps the text that arrived", async () => {
    const api = serverWith("clip", { taskAttemptCap: 1 });
    const long = "x".repeat(MODEL_REPLY_CLIP_CHARS + 123);
    const id = await startJob(
      api,
      [noQuestions, shout],
      [goodSteps, long, { content: '{"tasks": [', throwAfter: true }]
    );
    const job = await waitUntil(api, id, (j) => j.state === "stuck", "stuck");
    const [first, second] = calls(job, "plan");
    expect(first.outcome).toBe("invalid");
    expect(first.reply.startsWith("x".repeat(MODEL_REPLY_CLIP_CHARS))).toBe(true);
    expect(first.reply).toContain("clipped");
    expect(first.reply).toContain("123 more characters");
    expect(first.reply_clipped).toBe(true);
    expect(first.reply_chars).toBe(long.length);
    expect(second.outcome).toBe("error");
    expect(second).toMatchObject({ reply: '{"tasks": [', reply_chars: 11, reply_clipped: false, thinking_chars: 0 });
  }, 240000);

  it("M51g-AC1: split and task_question calls also record their replies", async () => {
    const api = serverWith("ladder", { taskTurnCap: 1, taskWallMs: 600_000 });
    const split = planOf(task("make greet take a loud flag"), task("tidy greet", []));
    const question = JSON.stringify({ question: "The greeting task keeps failing. How should I go on?", options: ["Rewrite greet from scratch", "Stop the job"] });
    const id = await startJob(api, [noQuestions, shout], [goodSteps, planOf(task("shout the greeting")), finish, () => { const [only] = [...new Bun.Glob("*").scanSync({ cwd: join(base, "wt-ladder"), onlyFiles: false })]; writeFileSync(join(base, "wt-ladder", only, "src/greet.ts"), "export function greet(name: string): string {\n  const n: number = name;\n  return `${n}`;\n}\n"); return finish; }, finish, split, finish, question]);
    const job = await waitUntil(api, id, (j) => (j.state === "waiting_for_you" && j.waiting_for === "task_question") || j.state === "stuck", "task question");
    expect(job.waiting_for).toBe("task_question");
    const [s] = calls(job, "split");
    expect(s).toMatchObject({ reply: split, reply_chars: split.length, reply_clipped: false, thinking_chars: 0 });
    const [q] = calls(job, "task_question");
    expect(q).toMatchObject({ reply: question, reply_chars: question.length, reply_clipped: false, thinking_chars: 0 });
  }, 240000);
});
