import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { MAX_REVIEW_CALLS, MAX_STEP_DEFINITION_ATTEMPTS } from "../jobs/jobs";
import { FAKE_REVIEW_MODEL, startFakeOllama, type FakeRequest } from "../../scripts/fake-ollama";

/**
 * M51y / FR82 (amending FR78, FR81): both FR78 reviews run on the review model (config "review_model"), every other job call on
 * the job model. Each review is a swap: the review model is loaded before it and the job model loaded back (with its num_ctx)
 * before the writer's next call, and the job model is the one left loaded when the job leaves running. A review-model load
 * failure is a failed review call under FR78's re-ask rule; the job model is never asked to review.
 *
 * Through the server API, over the scripted HTTP fake Ollama (single-slot: a load evicts the others) with the real Ollama
 * client and model manager, and the job-model port on (as production runs).
 */

const base = mkdtempSync(join(tmpdir(), "jobs-review-model-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const REVIEW = FAKE_REVIEW_MODEL;
const CTX = 8192;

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
const REVIEWS: Kind[] = ["scenario_review", "step_definition_review"];

const PASS = JSON.stringify({ verdict: "pass", reasons: [] });
const SCENARIO_FAIL = JSON.stringify({ verdict: "fail", reasons: [{ scenario: "Shout at Ann", reason: "needs work" }] });
const STEP_FAIL = JSON.stringify({ verdict: "fail", reasons: [{ step: 'the greeting shouts "HELLO, ANN!"', reason: "asserts nothing" }] });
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
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fix = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const finish = JSON.stringify({ action: "finish", summary: "done" });

/** Scripted replies per kind of call; an empty queue gives the default (a passing review, the good proposal and steps, the plan, "finish"). */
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
/** M51y: which loads fail (asked once per load of a model the fake does not hold). */
let loadFails: (model: string) => boolean = () => false;
/** M51y-AC5: how long a load of the named model takes (ms); the fake sleeps for it on a load that happens. */
let loadDelayMs: (model: string) => number = () => 0;
/** When set, a step-definition review reply streams slowly (so the test can stop the job while it is being written). */
let slowStepReview = false;

const fake = startFakeOllama({
  installed: [JOB],
  chatReply: (req) => {
    const kind = kindOf(req);
    const content = queues[kind]?.shift() ?? defaults[kind];
    return { message: { role: "assistant", content } };
  },
  chatChunks: (req) => (slowStepReview && kindOf(req) === "step_definition_review" ? { chunks: Array.from({ length: 40 }, () => ({ content: "" })), delayMs: 100 } : undefined),
  loadFails: (model) => loadFails(model),
  loadDelayMs: (model) => loadDelayMs(model),
});
afterAll(() => fake.stop());

const client = new OllamaClient(fake.url);
// No `version`: the pinned-version gate is not under test here.
const ollama: OllamaStateClient = {
  chat: (r, s, t) => client.chat(r, s, t),
  tags: () => client.tags(),
  ps: () => client.ps(),
  load: (n, o) => client.load(n, o),
  unload: (n) => client.unload(n),
  show: (n) => client.show(n),
};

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
const generations = new GenerationManager(ollama);
const server = createServer({
  ollama,
  manager: generations,
  models: new ModelManager(ollama, generations, { pollIntervalMs: 10, maxWaitMs: 5000 }),
  port: 0,
  projects: { configFile },
  jobs: {
    jobsDir: join(base, "jobs"),
    worktreesDir: join(base, "wt"),
    loadJobModel: true,
    jobModel: { ok: true, model: JOB, numCtx: CTX, reviewModel: REVIEW },
    taskLimits: { taskTurnCap: 2, taskAttemptCap: 1 },
  },
});
afterAll(() => server.stop(true));
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify(job.events.slice(-3))}`);
    await Bun.sleep(25);
  }
}
const awaitingApproval = (id: string) => waitUntil(id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
/** Approved jobs pass through "queued" (the start verdict) before "running"; this waits until the run has ended. */
const notRunning = (id: string) => waitUntil(id, (j) => j.state !== "running" && j.state !== "queued", "not running");

/** One job, from its request to the proposal waiting for approval; the queues are reset first. */
/** FR131: these tests are about the stuck record, so the job is recorded as already sent back once for untestable checks; its first exhaustion of the 4 step-definition attempts makes it stuck. */
function alreadySentBackOnce(id: string): void {
  const file = join(base, "jobs", `${id}.json`);
  const stored = JSON.parse(readFileSync(file, "utf-8"));
  stored.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  writeFileSync(file, JSON.stringify(stored));
}

async function newJob(): Promise<string> {
  for (const k of Object.keys(queues)) delete queues[k as Kind];
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await awaitingApproval(job.id);
  return job.id;
}

/** The model traffic since `mark`: loads/unloads (/api/generate) and job calls (/api/chat), in order. */
type Op = { op: "load"; model: string; num_ctx: number } | { op: "unload"; model: string } | { op: "chat"; kind: Kind; model: string; num_ctx: number; think: boolean | undefined };
function opsSince(mark: number): Op[] {
  return fake.requests.slice(mark).flatMap((r: FakeRequest): Op[] => {
    if (r.path === "/api/generate") return r.body.keep_alive === 0 ? [{ op: "unload", model: r.body.model }] : [{ op: "load", model: r.body.model, num_ctx: r.body.options?.num_ctx }];
    if (r.path === "/api/chat") return [{ op: "chat", kind: kindOf(r.body), model: r.body.model, num_ctx: r.body.options?.num_ctx, think: r.body.think }];
    return [];
  });
}
const chats = (ops: Op[]) => ops.filter((o): o is Extract<Op, { op: "chat" }> => o.op === "chat");
const loads = (ops: Op[]): Op[] => ops.filter((o) => o.op === "load");
async function resident(): Promise<string[]> {
  return ((await client.ps()).models ?? []).map((m) => m.name);
}

/**
 * The single-slot fake's resident model just before each job call: replays the traffic (a load or a chat that loads evicts the
 * others; an unload drops one), starting from `before`. A call is only sent to a model the server made resident first when the
 * model before it is that model (a chat to a model not resident loads it itself).
 */
function residentBeforeEachChat(ops: Op[], before: string | null): Array<{ kind: Kind; model: string; resident: string | null }> {
  let cur = before;
  const out: Array<{ kind: Kind; model: string; resident: string | null }> = [];
  for (const o of ops) {
    if (o.op === "load") cur = o.model;
    else if (o.op === "unload") cur = cur === o.model ? null : cur;
    else {
      out.push({ kind: o.kind, model: o.model, resident: cur });
      cur = o.model;
    }
  }
  return out;
}

describe("a separate review model for the check reviews (M51y, FR82)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M51y-AC1 / M51y-AC2: both reviews go to the review model (think off, the job's num_ctx), every other call to the job model; each review is a swap and the job model is left loaded at sign-off", async () => {
    const mark = fake.requests.length;
    const logMark = logLines.length;
    const id = await newJob();
    queues.worker = [fix, finish];
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await notRunning(id);
    expect(job.state).toBe("ready_for_sign_off");

    const ops = opsSince(mark);
    const calls = chats(ops);
    // AC1: every kind of job call was made, the reviews on the review model and the rest on the job model.
    expect(new Set(calls.map((c) => c.kind))).toEqual(new Set<Kind>(["questions", "proposal", "scenario_review", "step_definitions", "step_definition_review", "plan", "worker"]));
    for (const c of calls) {
      if (REVIEWS.includes(c.kind)) expect(c).toMatchObject({ model: REVIEW, think: false, num_ctx: CTX });
      else expect(c.model).toBe(JOB);
    }
    // AC1: the FR41 record of each review call (job record and log line) names the review model; the others the job model.
    const reviewCalls = job.model_calls.filter((c: any) => REVIEWS.includes(c.step));
    expect(reviewCalls.map((c: any) => c.step).sort()).toEqual(["scenario_review", "step_definition_review"]);
    for (const c of job.model_calls) expect([c.step, c.model]).toEqual([c.step, REVIEWS.includes(c.step) ? REVIEW : JOB]);
    const lines = logLines.slice(logMark);
    // (The clarifying-questions call writes no FR41 line; every other call writes one.)
    expect(lines.length).toBe(calls.filter((c) => c.kind !== "questions").length);
    for (const l of lines) expect([l.step, l.model]).toEqual([l.step, REVIEWS.includes(l.step) ? REVIEW : JOB]);

    // AC2: once the job runs, the review model is resident before each review call and the job model before each writer call.
    const seq = residentBeforeEachChat(ops, null);
    const started = seq.findIndex((s) => s.kind === "step_definitions");
    for (const s of seq.slice(started)) expect([s.kind, s.resident]).toEqual([s.kind, s.model]);
    // The step-definition review (the job is running) is an explicit swap through the model manager: review model loaded, then the job model loaded back at its num_ctx.
    const afterApprove = ops.slice(ops.findIndex((o) => o.op === "chat" && o.kind === "step_definitions"));
    const sdr = afterApprove.findIndex((o) => o.op === "chat" && o.kind === "step_definition_review");
    expect(loads(afterApprove.slice(0, sdr))).toEqual([{ op: "load", model: REVIEW, num_ctx: CTX }]);
    const next = afterApprove.findIndex((o) => o.op === "chat" && o.kind === "plan");
    expect(loads(afterApprove.slice(sdr, next))).toEqual([{ op: "load", model: JOB, num_ctx: CTX }]);
    // Left running at sign-off: the job model is the model left loaded.
    expect(await resident()).toEqual([JOB]);
  }, 240000);

  it("M51y-AC1 / M51y-AC2: a scenario review that fails sends the rewrite back to the job model, at its num_ctx, before the review model reviews again", async () => {
    const mark = fake.requests.length;
    const logMark = logLines.length;
    queues.scenario_review = [SCENARIO_FAIL, PASS];
    const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    await awaitingApproval(job.id);
    const calls = chats(opsSince(mark));
    expect(calls.map((c) => `${c.kind}:${c.model}:${c.num_ctx}`)).toEqual([
      `questions:${JOB}:${CTX}`,
      `proposal:${JOB}:${CTX}`,
      `scenario_review:${REVIEW}:${CTX}`,
      `proposal:${JOB}:${CTX}`,
      `scenario_review:${REVIEW}:${CTX}`,
    ]);
    // Before approval the job is not running (FR73): its calls go straight to Ollama, which loads each call's model at the
    // num_ctx the call names, so the swap is the review call itself and the rewrite that follows it. Each review here was the
    // load of the review model and each rewrite the job model's (the fake reports a load time only for a call that had to load its model).
    const swaps = logLines.slice(logMark).filter((l) => l.step === "proposal" || l.step === "scenario_review");
    expect(swaps.map((l) => [l.step, l.model])).toEqual([
      ["proposal", JOB],
      ["scenario_review", REVIEW],
      ["proposal", JOB],
      ["scenario_review", REVIEW],
    ]);
    for (const l of swaps.slice(1)) expect(l.load_duration).toBeGreaterThan(0);
    expect(await resident()).toEqual([REVIEW]);
    const record = (await (await get(`/v1/jobs/${job.id}`)).json()) as any;
    expect(record.model_calls.filter((c: any) => c.step === "scenario_review").map((c: any) => c.model)).toEqual([REVIEW, REVIEW]);
    // Not needed further: thrown away is not allowed before it runs, so cancel it.
    expect((await post(`/v1/jobs/${job.id}/cancel`)).status).toBe(200);
  }, 240000);

  it("M51y-AC2: a job that becomes stuck after its step-definition reviews has the job model loaded back first, and it stays loaded when the job is thrown away", async () => {
    const id = await newJob();
    queues.step_definition_review = Array.from({ length: MAX_STEP_DEFINITION_ATTEMPTS }, () => STEP_FAIL);
    const mark = fake.requests.length;
    alreadySentBackOnce(id);
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await notRunning(id);
    expect(job.state).toBe("stuck");
    expect(job.stuck.failing_check).toBe("step_definition_review");
    // Seen stuck: by then the job model has been loaded back and is the one loaded.
    expect(await resident()).toEqual([JOB]);
    const ops = opsSince(mark);
    expect(loads(ops)[loads(ops).length - 1]).toEqual({ op: "load", model: JOB, num_ctx: CTX });
    const seq = residentBeforeEachChat(ops, null);
    expect(seq.filter((s) => s.kind === "step_definition_review")).toHaveLength(MAX_STEP_DEFINITION_ATTEMPTS);
    for (const s of seq) expect([s.kind, s.resident]).toEqual([s.kind, s.model]);
    // Each review: review model loaded before it, job model loaded back after it (before the writer's next call).
    const loadJob: Op = { op: "load", model: JOB, num_ctx: CTX };
    const loadReview: Op = { op: "load", model: REVIEW, num_ctx: CTX };
    expect(loads(ops)).toEqual([loadJob, ...Array.from({ length: MAX_STEP_DEFINITION_ATTEMPTS }, () => [loadReview, loadJob]).flat()]);

    const thrown = fake.requests.length;
    expect((await post(`/v1/jobs/${id}/throw-away`, { confirm: true })).status).toBe(200);
    expect(((await (await get(`/v1/jobs/${id}`)).json()) as any).state).toBe("thrown_away");
    await Bun.sleep(200);
    expect(opsSince(thrown)).toEqual([]);
    expect(await resident()).toEqual([JOB]);
  }, 240000);

  it("M51y-AC2: a job stopped during its step-definition review has the job model loaded back, and it is left loaded", async () => {
    const id = await newJob();
    slowStepReview = true;
    try {
      const mark = fake.requests.length;
      expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
      const deadline = Date.now() + 120000;
      while (!chats(opsSince(mark)).some((c) => c.kind === "step_definition_review")) {
        if (Date.now() > deadline) throw new Error("the step-definition review never started");
        await Bun.sleep(20);
      }
      expect(await resident()).toEqual([REVIEW]);
      expect((await post(`/v1/jobs/${id}/stop`)).status).toBe(200);
      const afterStop = fake.requests.length;
      await waitUntil(id, (j) => j.state === "stopped", "stopped");
      const settle = Date.now() + 10000;
      while ((await resident()).join() !== JOB && Date.now() < settle) await Bun.sleep(20);
      expect(await resident()).toEqual([JOB]);
      const ops = opsSince(afterStop);
      expect(chats(ops)).toEqual([]);
      expect(loads(ops)).toEqual([{ op: "load", model: JOB, num_ctx: CTX }]);
      expect((await post(`/v1/jobs/${id}/throw-away`, { confirm: true })).status).toBe(200);
      expect(await resident()).toEqual([JOB]);
    } finally {
      slowStepReview = false;
    }
  }, 240000);

  it("M51y-AC4: a review model that fails to load counts as a failed review call; the job goes on and the job model is never asked to review", async () => {
    const id = await newJob();
    let failures = 0;
    loadFails = (model) => model === REVIEW && failures++ < MAX_REVIEW_CALLS;
    try {
      const mark = fake.requests.length;
      queues.worker = [fix, finish];
      expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
      const job = await notRunning(id);
      expect(failures).toBeGreaterThanOrEqual(MAX_REVIEW_CALLS);

      // The first review's three calls each failed on the load: recorded as failed review calls naming the review model, no request sent.
      const reviews = job.model_calls.filter((c: any) => c.step === "step_definition_review");
      expect(reviews.slice(0, MAX_REVIEW_CALLS).map((c: any) => [c.model, c.outcome])).toEqual(Array.from({ length: MAX_REVIEW_CALLS }, () => [REVIEW, "error"]));
      for (const c of reviews.slice(0, MAX_REVIEW_CALLS)) expect(c.detail).toContain("could not be loaded");
      expect(job.events.some((e: any) => e.kind === "step_definition_review" && e.detail.startsWith("attempt 1: review: no valid verdict"))).toBe(true);
      // The job went on from there: the writer's next attempt, a review that passed, frozen checks, and on to sign-off.
      expect(reviews.at(-1)).toMatchObject({ model: REVIEW, outcome: "ok" });
      expect(job.events.some((e: any) => e.kind === "checks_frozen")).toBe(true);
      expect(job.state).toBe("ready_for_sign_off");

      const calls = chats(opsSince(mark));
      // The job model was never sent a review request; only the one successful review call was sent at all.
      expect(calls.filter((c) => REVIEWS.includes(c.kind)).map((c) => c.model)).toEqual([REVIEW]);
      expect(calls.filter((c) => c.kind === "step_definitions")).toHaveLength(2);
      expect(await resident()).toEqual([JOB]);
    } finally {
      loadFails = () => false;
    }
  }, 240000);

  it("M51y-AC4: a scenario review whose review model fails to load is re-asked under FR78's rule and the job model is never asked to review", async () => {
    let failures = 0;
    loadFails = (model) => model === REVIEW && failures++ < 1;
    try {
      const mark = fake.requests.length;
      const id = await newJob();
      const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
      const reviews = job.model_calls.filter((c: any) => c.step === "scenario_review");
      expect(reviews.map((c: any) => [c.model, c.outcome])).toEqual([
        [REVIEW, "error"],
        [REVIEW, "ok"],
      ]);
      expect(chats(opsSince(mark)).filter((c) => REVIEWS.includes(c.kind)).every((c) => c.model === REVIEW)).toBe(true);
      expect((await post(`/v1/jobs/${id}/cancel`)).status).toBe(200);
    } finally {
      loadFails = () => false;
    }
  }, 240000);

  it("M51y-AC5: model swap time spent in the check phase is not counted toward the job time budget, which starts at planning", async () => {
    const DELAY = 400;
    const BUDGET = 1000;
    // Every model load takes DELAY; the step-definition review fails once, so the check phase swaps the review model in and the job model back twice.
    loadDelayMs = () => DELAY;
    for (const k of Object.keys(queues)) delete queues[k as Kind];
    queues.step_definition_review = [STEP_FAIL, PASS];
    queues.worker = [fix, finish];
    // Measured, not counted: every load the budgeted server makes is timed around the real client call (the fake sleeps inside it).
    // Each chat marks where the step-definition stage starts and where planning starts, in swap-index terms.
    const swaps: Array<{ model: string; ms: number }> = [];
    const marks: { stepDefs?: number; plan?: number } = {};
    const timed: OllamaStateClient = {
      ...ollama,
      load: async (n, o) => {
        const t0 = performance.now();
        try {
          return await ollama.load(n, o);
        } finally {
          swaps.push({ model: n, ms: performance.now() - t0 });
        }
      },
      chat: (r, s, t) => {
        const kind = kindOf(r);
        if (kind === "step_definitions" && marks.stepDefs === undefined) marks.stepDefs = swaps.length;
        if (kind === "plan" && marks.plan === undefined) marks.plan = swaps.length;
        return ollama.chat(r, s, t);
      },
    };
    // A second server, the same as the shared one, with a small job time budget.
    const budgeted = createServer({
      ollama: timed,
      manager: generations,
      models: new ModelManager(timed, generations, { pollIntervalMs: 10, maxWaitMs: 5000 }),
      port: 0,
      projects: { configFile },
      jobs: {
        jobsDir: join(base, "jobs-budget"),
        worktreesDir: join(base, "wt-budget"),
        loadJobModel: true,
        jobModel: { ok: true, model: JOB, numCtx: CTX, reviewModel: REVIEW },
        taskLimits: { taskTurnCap: 2, taskAttemptCap: 1, jobBudgetMs: BUDGET },
      },
    });
    const send = (method: string, path: string, body?: unknown) =>
      fetch(`http://127.0.0.1:${budgeted.port}${path}`, { method, headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
    const read = async (id: string): Promise<any> => (await (await send("GET", `/v1/jobs/${id}`)).json()) as any;
    try {
      const created = (await (await send("POST", "/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
      const deadline = Date.now() + 240000;
      while ((await read(created.id)).state !== "waiting_for_you") {
        if (Date.now() > deadline) throw new Error("the proposal never reached approval");
        await Bun.sleep(25);
      }
      const mark = fake.requests.length;
      expect((await send("POST", `/v1/jobs/${created.id}/approve`)).status).toBe(200);
      let job = await read(created.id);
      while (job.state === "queued" || job.state === "running") {
        if (Date.now() > deadline) throw new Error(`the job stayed ${job.state}/${job.stage}`);
        await Bun.sleep(25);
        job = await read(created.id);
      }
      // The job reached sign-off: the swaps did not run its time budget out.
      expect(job.stuck ?? null).toBeNull();
      expect(job.state).toBe("ready_for_sign_off");

      // The check-phase swaps happened before planning: the review model loaded for each step-definition review, the job model loaded back after each.
      const ops = opsSince(mark);
      const planAt = ops.findIndex((o) => o.op === "chat" && o.kind === "plan");
      expect(planAt).toBeGreaterThan(0);
      const before = loads(ops.slice(0, planAt));
      expect(before.filter((o) => o.model === REVIEW)).toHaveLength(2);
      // The swap time was real and above the budget, so the pass shows the swaps are not counted: the wall-clock time of the
      // loads between the start of the step-definition stage and the start of planning (the check phase) exceeds the budget.
      expect(marks.stepDefs).toBeDefined();
      expect(marks.plan).toBeDefined();
      const checkPhaseSwapMs = swaps.slice(marks.stepDefs!, marks.plan!).reduce((sum, s) => sum + s.ms, 0);
      expect(checkPhaseSwapMs).toBeGreaterThan(BUDGET);
      expect(job.model_calls.filter((c: any) => c.step === "step_definition_review").map((c: any) => c.model)).toEqual([REVIEW, REVIEW]);
    } finally {
      loadDelayMs = () => 0;
      budgeted.stop(true);
    }
  }, 300000);
});
