import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51g-AC1/AC2: every job model call records the reply text (clipped, marked), its full length and the thinking
 * length on model_calls[]; scenario-proposal and step-definition calls each write one FR41 log line.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-replies-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

type Scripted = string | { content: string; done_reason?: string; evalCountIsCap?: boolean; eval_count?: number };
const replies: Scripted[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: any) => {
    requests.push(request);
    const next = replies.shift() ?? "{}";
    const r = typeof next === "string" ? { content: next } : next;
    return (async function* () {
      yield {
        message: { role: "assistant", content: r.content },
        done: true,
        ...(r.done_reason === undefined ? {} : { done_reason: r.done_reason }),
        ...(r.evalCountIsCap ? { eval_count: request.options?.num_predict } : r.eval_count === undefined ? {} : { eval_count: r.eval_count }),
      };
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
const workerRequests = () => requests.filter((r) => r.format?.properties?.action !== undefined || JSON.stringify(r.format ?? "").includes('"action"'));
const lastMessage = (request: any) => request.messages[request.messages.length - 1].content as string;
const truncated = '{"action":"ed';

describe("a worker reply cut off at its length limit (M51h)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M51h-AC1: thinking-on worker turns are sent num_predict 8192, thinking-off ones 4096", async () => {
    const api = serverWith("cap", { taskTurnCap: 1, taskAttemptCap: 3, taskWallMs: 600_000 });
    const id = await startJob(api, [noQuestions, shout], [goodSteps, planOf(task("shout the greeting")), finish, finish, finish]);
    await waitUntil(api, id, (j) => j.state === "stuck" || (j.state === "waiting_for_you" && j.waiting_for === "task_question"), "stuck");
    const workers = workerRequests();
    const on = workers.filter((r) => r.think === true);
    const off = workers.filter((r) => !r.think);
    expect(on.length).toBeGreaterThan(0);
    expect(off.length).toBeGreaterThan(0);
    expect(on.every((r) => r.options.num_predict === 8192)).toBe(true);
    expect(off.every((r) => r.options.num_predict === 4096)).toBe(true);
  }, 240000);

  async function runTwoTurns(name: string, first: Scripted) {
    const api = serverWith(name, { taskTurnCap: 2, taskAttemptCap: 1 });
    requests.length = 0;
    const id = await startJob(api, [noQuestions, shout], [goodSteps, planOf(task("shout the greeting")), first, fix, finish]);
    const job = await waitUntil(api, id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "done");
    const workers = workerRequests();
    return { job, second: workers[1] };
  }

  for (const [label, first] of [
    ["done_reason length", { content: truncated, done_reason: "length" }],
    ["eval_count equal to the cap", { content: truncated, evalCountIsCap: true }],
  ] as Array<[string, Scripted]>) {
    it(`M51h-AC2: ${label} with no usable action is reported as cut off and recorded`, async () => {
      const { job, second } = await runTwoTurns(`cut-${label.split(" ")[0]}`, first);
      const feedback = lastMessage(second);
      expect(feedback).toContain("cut off at the length limit");
      expect(feedback).toContain("one JSON action");
      expect(feedback).not.toContain("Your reply was not JSON");
      expect(job.events.some((e: any) => e.kind === "worker_reply_cut_off")).toBe(true);
      const [w1] = calls(job, "worker");
      expect(w1.cut_off).toBe(true);
      expect(w1.outcome).toBe("invalid");
    }, 240000);
  }

  it("M51h control: a non-JSON reply that stopped normally keeps the old message and no cut-off record", async () => {
    const { job, second } = await runTwoTurns("control", { content: truncated, done_reason: "stop", eval_count: 10 });
    expect(lastMessage(second)).toContain("Your reply was not JSON. Reply with one JSON action.");
    expect(job.events.some((e: any) => e.kind === "worker_reply_cut_off")).toBe(false);
    const [w1] = calls(job, "worker");
    expect("cut_off" in w1).toBe(false);
    expect(w1.outcome).toBe("invalid");
  }, 240000);
});
