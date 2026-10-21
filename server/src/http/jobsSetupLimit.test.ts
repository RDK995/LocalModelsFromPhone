import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import type { TaskLimits } from "../jobs/jobs";
import * as jobModel from "../jobs/jobModel";
import { parseSetupMinutes } from "../index";
import { FAKE_REVIEW_MODEL, startFakeOllama, type FakeRequest } from "../../scripts/fake-ollama";

/**
 * M51zzk / FR87: a job's setup (from the job being created until planning starts) has a time limit, 30 minutes by default
 * (server setting). Time waiting for the owner is not counted; FR82 model-swap time is. Once the limit is passed, at the latest
 * when the model call in flight returns, the job makes no further model call and becomes stuck with the setup reason and the
 * stage it was in.
 *
 * Through the server API, over the scripted HTTP fake Ollama with the real Ollama client and model manager and the job-model
 * port on (as production runs). The server's clock is a fake one; scripted replies (and the review-model load) advance it to
 * stand for long calls.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-setup-limit-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const REVIEW = FAKE_REVIEW_MODEL;
const CTX = 8192;
const MIN = 60 * 1000;

type Kind = "questions" | "proposal" | "scenario_review" | "step_definitions" | "step_definition_review" | "plan" | "worker" | "other";
/** Tells the server's job calls apart by the reply schema they ask for. */
function kindOf(body: any): Kind {
  const props = body?.format?.properties ?? {};
  if (props.questions) return "questions";
  if (props.scenarios) return "proposal";
  if (props.files) return "step_definitions";
  if (props.verdict) return props.reasons?.items?.properties?.scenario ? "scenario_review" : "step_definition_review";
  if (props.tasks) return "plan";
  if (props.action || JSON.stringify(body?.format ?? "").includes('"action"')) return "worker";
  return "other";
}

const PASS = JSON.stringify({ verdict: "pass", reasons: [] });
const shout = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      label: "new",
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
const plan = JSON.stringify({ tasks: [{ goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] }] });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const oneQuestion = JSON.stringify({
  questions: [{ text: "How loud?", options: [{ label: "Very", suggested: true }, { label: "A bit", suggested: false }] }],
});

/** Scripted replies per kind of call; an empty queue gives the default. */
const queues: Partial<Record<Kind, string[]>> = {};
const defaults: Record<Kind, string> = {
  questions: JSON.stringify({ questions: [] }),
  proposal: shout,
  scenario_review: PASS,
  step_definitions: goodSteps,
  step_definition_review: PASS,
  plan,
  worker: finish,
  other: "{}",
};
/** The fake clock (ms), read by the server through `taskLimits.clock`. */
let clockMs = 0;
/** How far each reply of a kind moves the fake clock: a call that long. */
let advance: Partial<Record<Kind, number>> = {};
/** How far a load of the review model moves the fake clock (FR82 swap time). */
let reviewLoadAdvanceMs = 0;

const fake = startFakeOllama({
  installed: [JOB],
  chatReply: (req) => {
    const kind = kindOf(req);
    clockMs += advance[kind] ?? 0;
    const content = queues[kind]?.shift() ?? defaults[kind];
    return { message: { role: "assistant", content } };
  },
  loadDelayMs: (model) => {
    if (model === REVIEW) clockMs += reviewLoadAdvanceMs;
    return 0;
  },
});
afterAll(() => fake.stop());

const client = new OllamaClient(fake.url);
const ollama: OllamaStateClient = {
  chat: (r, s, t) => client.chat(r, s, t),
  tags: () => client.tags(),
  ps: () => client.ps(),
  load: (n, o) => client.load(n, o),
  unload: (n) => client.unload(n),
  show: (n) => client.show(n),
};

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
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => servers.forEach((s) => s.stop(true)));

function serverWith(name: string, limits: TaskLimits) {
  const generations = new GenerationManager(ollama);
  const server = createServer({
    ollama,
    manager: generations,
    models: new ModelManager(ollama, generations, { pollIntervalMs: 10, maxWaitMs: 5000 }),
    port: 0,
    projects: { configFile },
    jobs: {
      jobsDir: join(base, `jobs-${name}`),
      worktreesDir: join(base, `wt-${name}`),
      loadJobModel: true,
      jobModel: { ok: true, model: JOB, numCtx: CTX, reviewModel: REVIEW },
      taskLimits: { taskTurnCap: 2, taskAttemptCap: 1, clock: () => clockMs, ...limits },
    },
  });
  servers.push(server);
  const post = (path: string, body?: unknown) =>
    fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
  const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });
  return { post, get };
}
type Api = ReturnType<typeof serverWith>;

async function waitUntil(api: Api, id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 60000;
  for (;;) {
    const job = (await (await api.get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-4), job.model_calls.slice(-3)])}`);
    await Bun.sleep(25);
  }
}
const settled = (api: Api, id: string, what: string) =>
  waitUntil(api, id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off" || (j.state === "waiting_for_you" && j.waiting_for !== "library_step"), what);
const awaitingApproval = (api: Api, id: string) => waitUntil(api, id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
const notRunning = (api: Api, id: string) => waitUntil(api, id, (j) => j.state !== "running" && j.state !== "queued" && j.state !== "clarifying", "not running");

const chatsSince = (mark: number): Kind[] => fake.requests.slice(mark).filter((r: FakeRequest) => r.path === "/api/chat").map((r) => kindOf(r.body));
/** No further model call is made: the chat count stays put for a while after the job became stuck. */
async function noFurtherCalls(mark: number, seen: number): Promise<void> {
  await Bun.sleep(500);
  expect(chatsSince(mark).length).toBe(seen);
}

function reset(): void {
  for (const k of Object.keys(queues)) delete queues[k as Kind];
  advance = {};
  reviewLoadAdvanceMs = 0;
}

async function newJob(api: Api): Promise<string> {
  const job = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  return job.id;
}

const defaultApi = serverWith("default", {});
const tenApi = serverWith("ten", { setupLimitMs: 10 * MIN });

describe("a time limit on setup (M51zzk, FR87)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 120000);

  it("M51zzk-AC1: the default limit is 30 minutes, and the server setting PHONE_MODELS_JOB_SETUP_MINUTES is a positive number of minutes", () => {
    expect((jobModel as Record<string, unknown>).MAX_SETUP_MS).toBe(30 * 60 * 1000);
    expect(parseSetupMinutes("10")).toBe(10 * MIN);
    expect(parseSetupMinutes(" 45 ")).toBe(45 * MIN);
    for (const bad of [undefined, "", "0", "-5", "soon"]) expect(parseSetupMinutes(bad)).toBeUndefined();
  });

  it("M51zzk-AC1: a job whose scenario reviews pass 30 minutes before approval becomes stuck with the setup reason and stage, and makes no further model call", async () => {
    reset();
    // Every scenario-review call takes 16 minutes and gives no valid verdict, so it is re-asked: the second call returns at 32 minutes.
    advance = { scenario_review: 16 * MIN };
    queues.scenario_review = ["not a verdict", "not a verdict", "not a verdict"];
    const mark = fake.requests.length;
    const id = await newJob(defaultApi);
    const job = await settled(defaultApi, id, "stuck");
    expect(job.state).toBe("stuck");
    expect(job.stuck.reason).toBe("Setup took longer than 30 minutes");
    expect(job.stuck.output).toBe("Setup took longer than 30 minutes, during the scenario review.");
    expect(job.stuck.failing_check).toBeNull();
    expect(job.waiting_for).toBeNull();
    expect(job.stage).toBeNull();
    expect(job.events[job.events.length - 1]).toMatchObject({ kind: "stuck", detail: "Setup took longer than 30 minutes" });
    const calls = chatsSince(mark);
    expect(calls).toEqual(["questions", "proposal", "scenario_review", "scenario_review"]);
    await noFurtherCalls(mark, calls.length);
  }, 120000);

  it("M51zzk-AC1: a job whose step definitions pass 30 minutes after approval becomes stuck in that stage, its worktree and branch kept", async () => {
    reset();
    const id = await newJob(defaultApi);
    await awaitingApproval(defaultApi, id);
    // Each step-definition reply takes 11 minutes and is unusable: the third returns at 33 minutes of setup work.
    advance = { step_definitions: 11 * MIN };
    queues.step_definitions = ["{}", "{}", "{}", "{}"];
    const mark = fake.requests.length;
    expect((await defaultApi.post(`/v1/jobs/${id}/approve`, {})).status).toBe(200);
    const job = await settled(defaultApi, id, "stuck");
    expect(job.state).toBe("stuck");
    expect(job.stuck.reason).toBe("Setup took longer than 30 minutes");
    expect(job.stuck.output).toBe("Setup took longer than 30 minutes, during the step definitions.");
    expect(job.stage).toBe("checking");
    const calls = chatsSince(mark);
    expect(calls).toEqual(["step_definitions", "step_definitions", "step_definitions"]);
    await noFurtherCalls(mark, calls.length);
    // The branch and worktree are kept.
    expect(job.worktree).not.toBeNull();
    expect(existsSync(job.worktree.path)).toBe(true);
    const branch = Bun.spawnSync(["git", "-C", job.worktree.path, "branch", "--show-current"]).stdout.toString().trim();
    expect(branch).toBe(job.worktree.branch);
  }, 120000);

  it("M51zzk-AC1: the server setting is honoured: with a 10-minute limit the job stops earlier and the reason says 10 minutes", async () => {
    reset();
    advance = { scenario_review: 6 * MIN };
    queues.scenario_review = ["not a verdict", "not a verdict", "not a verdict"];
    const mark = fake.requests.length;
    const id = await newJob(tenApi);
    const job = await settled(tenApi, id, "stuck");
    expect(job.state).toBe("stuck");
    expect(job.stuck.reason).toBe("Setup took longer than 10 minutes");
    expect(job.stuck.output).toBe("Setup took longer than 10 minutes, during the scenario review.");
    const calls = chatsSince(mark);
    expect(calls).toEqual(["questions", "proposal", "scenario_review", "scenario_review"]);
    await noFurtherCalls(mark, calls.length);
  }, 120000);

  it("M51zzk-AC3: time waiting for you is not counted: 2 hours waiting for an answer (and for approval) with 10 minutes of setup work, and the job reaches planning", async () => {
    reset();
    advance = { questions: 3 * MIN, proposal: 3 * MIN, step_definitions: 4 * MIN };
    queues.questions = [oneQuestion];
    const id = await newJob(defaultApi);
    await waitUntil(defaultApi, id, (j) => j.state === "waiting_for_you" && j.waiting_for === "answers", "waiting for answers");
    clockMs += 2 * 60 * MIN;
    expect((await defaultApi.post(`/v1/jobs/${id}/answers`, { answers: [{ question: 0, option: 0 }] })).status).toBe(200);
    await awaitingApproval(defaultApi, id);
    clockMs += 2 * 60 * MIN;
    expect((await defaultApi.post(`/v1/jobs/${id}/approve`, {})).status).toBe(200);
    const job = await notRunning(defaultApi, id);
    expect(job.model_calls.some((c: any) => c.step === "plan")).toBe(true);
    expect(job.events.some((e: any) => String(e.detail ?? "").startsWith("Setup took longer"))).toBe(false);
    expect(job.stuck?.reason ?? "").not.toStartWith("Setup took longer");
  }, 120000);

  it("M51zzk-AC3: FR82 model-swap time is counted: a review-model load that passes the limit makes the job stuck before the step-definition review call", async () => {
    reset();
    const id = await newJob(defaultApi);
    await awaitingApproval(defaultApi, id);
    reviewLoadAdvanceMs = 31 * MIN;
    const mark = fake.requests.length;
    expect((await defaultApi.post(`/v1/jobs/${id}/approve`, {})).status).toBe(200);
    const job = await settled(defaultApi, id, "stuck");
    expect(job.state).toBe("stuck");
    expect(job.stuck.reason).toBe("Setup took longer than 30 minutes");
    expect(job.stuck.output).toBe("Setup took longer than 30 minutes, during the step-definition review.");
    const calls = chatsSince(mark);
    expect(calls).toEqual(["step_definitions"]);
    await noFurtherCalls(mark, calls.length);
    // The job model is loaded back after the swap.
    expect(((await client.ps()).models ?? []).map((m) => m.name)).toEqual([JOB]);
  }, 120000);
});
