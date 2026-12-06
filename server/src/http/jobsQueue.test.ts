import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { DEFAULT_QUEUE_MODE, parseQueueMode } from "../jobs/jobQueue";

const base = mkdtempSync(join(tmpdir(), "jobs-queue-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

/** FR65: the only states a job may ever report. */
const FR65_STATES = [
  "clarifying",
  "waiting_for_you",
  "queued",
  "running",
  "stuck",
  "ready_for_sign_off",
  "approved",
  "stopped",
  "interrupted",
  "not_agreed",
  "thrown_away",
];

function deferred(): { promise: Promise<string>; resolve: (v: string) => void } {
  let resolve!: (v: string) => void;
  const promise = new Promise<string>((r) => (resolve = r));
  return { promise, resolve };
}

const proposal = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Greet Ann",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ phrase: "the greeting is {string}", args: ["Hello, Ann!"] }, { new_step: "a log line is written" }],
    },
  ],
});
const oneQuestion = JSON.stringify({
  questions: [{ text: "Which greeting?", options: [{ label: "Hi", suggested: true }, { label: "Hello", suggested: false }] }],
});

/**
 * Scripted fake Ollama. Questions and proposals answer at once unless a gate is set; a step-definition
 * request (the first model call of a started job) waits on that job's gate, then replies with an
 * unusable answer so the job becomes stuck after its attempts without running anything else.
 */
const stepGates = new Map<string, ReturnType<typeof deferred>>();
let questionGate: ReturnType<typeof deferred> | null = null;
let questionReply = JSON.stringify({ questions: [] });
const stepCalls: string[] = [];
const proposalCalls: string[] = [];
let finishedCalls = 0;
const jobIdIn = (request: any) => /features\/job-([A-Za-z0-9-]+)\.feature/.exec(JSON.stringify(request.messages))?.[1] ?? "";
const fakeOllama = {
  chat: (request: any) => {
    const keys = Object.keys(request.format?.properties ?? {});
    let content: Promise<string>;
    if (keys.includes("questions")) {
      content = questionGate ? questionGate.promise.then(() => questionReply) : Promise.resolve(questionReply);
    } else if (keys.includes("scenarios")) {
      proposalCalls.push(JSON.stringify(request.messages));
      content = Promise.resolve(proposal);
    } else {
      const id = jobIdIn(request);
      stepCalls.push(id);
      if (!stepGates.has(id)) stepGates.set(id, deferred());
      content = stepGates.get(id)!.promise.then(() => "{}");
    }
    return (async function* () {
      try {
        yield { message: { role: "assistant", content: await content }, done: true };
      } finally {
        finishedCalls++;
      }
    })();
  },
} as unknown as OllamaStateClient;
const release = (id: string) => {
  if (!stepGates.has(id)) stepGates.set(id, deferred());
  stepGates.get(id)!.resolve("go");
};

const configFile = join(base, "projects.json");
setValidToken("t");
const atOnce = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs-a"), worktreesDir: join(base, "wt-a") },
});
const onWord = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs-b"), worktreesDir: join(base, "wt-b"), queueMode: "run_on_my_word" },
});
afterAll(() => {
  atOnce.stop(true);
  onWord.stop(true);
});

type Server = typeof atOnce;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
/** FR131: the job is recorded as already sent back once for untestable checks, so its first exhaustion of the 4 attempts makes it stuck. */
function alreadySentBackOnce(jobsDir: string, id: string): void {
  const file = join(jobsDir, `${id}.json`);
  const stored = JSON.parse(readFileSync(file, "utf-8"));
  stored.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  writeFileSync(file, JSON.stringify(stored));
}
const api = (server: Server, jobsDir: string) => {
  const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
  const post = (path: string, body?: unknown) =>
    fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
  const get = async (path: string) => (await (await fetch(url(path), { headers: auth })).json()) as any;
  /** Every job on the server, checked each time: one FR65 state each, running carries a stage, at most one running. */
  const all = async (): Promise<any[]> => {
    const { jobs } = await get("/v1/jobs");
    for (const job of jobs) {
      expect(FR65_STATES).toContain(job.state);
      if (job.state === "running") expect(typeof job.stage).toBe("string");
    }
    expect(jobs.filter((j: any) => j.state === "running").length).toBeLessThanOrEqual(1);
    return jobs;
  };
  const stateOf = async (id: string) => (await all()).find((j) => j.id === id)?.state;
  const waitUntil = async (id: string, ok: (job: any) => boolean, what: string): Promise<any> => {
    const deadline = Date.now() + 90000;
    for (;;) {
      await all();
      const job = await get(`/v1/jobs/${id}`);
      expect(FR65_STATES).toContain(job.state);
      if (ok(job)) return job;
      if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}`);
      await Bun.sleep(20);
    }
  };
  /** A job whose scenarios are waiting for approval. */
  const proposed = async (): Promise<string> => {
    const job = (await (await post("/v1/jobs", { project: "demo", request: "greet people" })).json()) as any;
    await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    alreadySentBackOnce(jobsDir, job.id);
    return job.id;
  };
  return { post, get, all, stateOf, waitUntil, proposed };
};
const a = api(atOnce, join(base, "jobs-a"));
const b = api(onWord, join(base, "jobs-b"));

describe("one job at a time, in approval order (FR65, FR62)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M42-AC1: the configured queue mode is the owner's decision, start at once", () => {
    expect(DEFAULT_QUEUE_MODE).toBe("start_at_once");
    expect(parseQueueMode(undefined)).toBe("start_at_once");
    expect(parseQueueMode("")).toBe("start_at_once");
    expect(parseQueueMode("nonsense")).toBe("start_at_once");
    expect(parseQueueMode("run_on_my_word")).toBe("run_on_my_word");
    expect(parseQueueMode("start_at_once")).toBe("start_at_once");
  });

  it("M42-AC1/AC2: start at once: three approved jobs run one at a time in approval order; a running job cannot be cancelled", async () => {
    const [x, y, z] = [await a.proposed(), await a.proposed(), await a.proposed()];
    stepCalls.length = 0;

    const rx = (await (await a.post(`/v1/jobs/${x}/approve`)).json()) as any;
    expect(rx.state).toBe("running");
    expect(rx.stage).toBe("checking");
    const ry = (await (await a.post(`/v1/jobs/${y}/approve`)).json()) as any;
    expect(ry.state).toBe("queued");
    expect(typeof ry.queued_at).toBe("string");
    expect(ry.events.at(-1)).toMatchObject({ kind: "approved", detail: "proposal 1; queued" });
    expect(((await (await a.post(`/v1/jobs/${z}/approve`)).json()) as any).state).toBe("queued");

    // x is held inside its first model call; y and z wait untouched
    await a.waitUntil(x, () => stepCalls.includes(x), "x asking for step definitions");
    expect(await a.stateOf(x)).toBe("running");
    expect(await a.stateOf(y)).toBe("queued");
    expect(await a.stateOf(z)).toBe("queued");
    expect((await a.get(`/v1/jobs/${y}`)).worktree).toBeNull();

    const refused = await a.post(`/v1/jobs/${x}/cancel`);
    expect(refused.status).toBe(409);
    expect(((await refused.json()) as any).error).toBe("wrong_state");
    expect(await a.stateOf(x)).toBe("running");
    expect((await a.post("/v1/jobs/no-such-job/cancel")).status).toBe(404);

    release(x);
    await a.waitUntil(x, (j) => j.state === "stuck", "x stuck");
    await a.waitUntil(y, () => stepCalls.includes(y), "y asking for step definitions");
    expect(await a.stateOf(y)).toBe("running");
    expect(await a.stateOf(z)).toBe("queued");
    const stuck = await a.post(`/v1/jobs/${x}/cancel`);
    expect(stuck.status).toBe(409);

    release(y);
    await a.waitUntil(y, (j) => j.state === "stuck", "y stuck");
    await a.waitUntil(z, () => stepCalls.includes(z), "z asking for step definitions");
    release(z);
    await a.waitUntil(z, (j) => j.state === "stuck", "z stuck");

    const firstCall = (id: string) => stepCalls.indexOf(id);
    const lastCall = (id: string) => stepCalls.lastIndexOf(id);
    expect(lastCall(x)).toBeLessThan(firstCall(y));
    expect(lastCall(y)).toBeLessThan(firstCall(z));
  }, 240000);

  it("M42-AC1: run on my word: nothing starts until Run queue, then the queue runs to its end", async () => {
    const [x, y, z] = [await b.proposed(), await b.proposed(), await b.proposed()];
    stepCalls.length = 0;
    for (const id of [x, y, z]) {
      const res = (await (await b.post(`/v1/jobs/${id}/approve`)).json()) as any;
      expect(res.state).toBe("queued");
    }
    for (const id of [x, y, z]) expect(await b.stateOf(id)).toBe("queued");
    expect(stepCalls).toEqual([]);

    for (const id of [x, y, z]) release(id);
    const run = await b.post("/v1/jobs/run-queue");
    expect(run.status).toBe(200);
    const body = (await run.json()) as any;
    expect(body.queue_mode).toBe("run_on_my_word");
    expect(body.started).toBe(x);
    expect(body.queued).toEqual([y, z]);

    await b.waitUntil(z, (j) => j.state === "stuck", "z stuck");
    for (const id of [x, y]) expect(await b.stateOf(id)).toBe("stuck");
    const firstCall = (id: string) => stepCalls.indexOf(id);
    const lastCall = (id: string) => stepCalls.lastIndexOf(id);
    expect(lastCall(x)).toBeLessThan(firstCall(y));
    expect(lastCall(y)).toBeLessThan(firstCall(z));

    // the queue ran to its end, so a job approved afterwards waits for the next Run queue
    const w = await b.proposed();
    expect(((await (await b.post(`/v1/jobs/${w}/approve`)).json()) as any).state).toBe("queued");
    expect(await b.stateOf(w)).toBe("queued");
    release(w);
    const again = (await (await b.post("/v1/jobs/run-queue")).json()) as any;
    expect(again.started).toBe(w);
    await b.waitUntil(w, (j) => j.state === "stuck", "w stuck");

    // harmless in start-at-once mode
    const harmless = await a.post("/v1/jobs/run-queue");
    expect(harmless.status).toBe(200);
    expect(((await harmless.json()) as any).queue_mode).toBe("start_at_once");
  }, 240000);

  it("M42-AC2: a queued job can be cancelled and never runs", async () => {
    const x = await b.proposed();
    expect(((await (await b.post(`/v1/jobs/${x}/approve`)).json()) as any).state).toBe("queued");
    const res = await b.post(`/v1/jobs/${x}/cancel`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.state).toBe("thrown_away");
    expect(body.events.at(-1).kind).toBe("cancelled");
    stepCalls.length = 0;
    const run = (await (await b.post("/v1/jobs/run-queue")).json()) as any;
    expect(run.started).toBeNull();
    expect(run.queued).toEqual([]);
    const after = await b.get(`/v1/jobs/${x}`);
    expect(after.state).toBe("thrown_away");
    expect(after.worktree).toBeNull();
    expect(stepCalls).toEqual([]);
    expect((await b.post(`/v1/jobs/${x}/cancel`)).status).toBe(409);
  }, 120000);

  it("M42-AC2: a job waiting for answers or approval can be cancelled", async () => {
    const approval = await b.proposed();
    const r1 = (await (await b.post(`/v1/jobs/${approval}/cancel`)).json()) as any;
    expect(r1.state).toBe("thrown_away");
    expect((await b.post(`/v1/jobs/${approval}/approve`)).status).toBe(409);

    questionReply = oneQuestion;
    try {
      const job = (await (await b.post("/v1/jobs", { project: "demo", request: "greet people" })).json()) as any;
      await b.waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "answers", "waiting for answers");
      const r2 = (await (await b.post(`/v1/jobs/${job.id}/cancel`)).json()) as any;
      expect(r2.state).toBe("thrown_away");
      expect((await b.post(`/v1/jobs/${job.id}/answers`, { answers: [{ question: 0, option: 0 }] })).status).toBe(409);
    } finally {
      questionReply = JSON.stringify({ questions: [] });
    }
  }, 120000);

  it("M42-AC2: a clarifying job cancelled while its model call is in flight stays thrown away", async () => {
    questionGate = deferred();
    try {
      const job = (await (await b.post("/v1/jobs", { project: "demo", request: "greet people" })).json()) as any;
      expect(job.state).toBe("clarifying");
      const res = (await (await b.post(`/v1/jobs/${job.id}/cancel`)).json()) as any;
      expect(res.state).toBe("thrown_away");
      proposalCalls.length = 0;
      const done = finishedCalls;
      questionGate.resolve("go");
      await b.waitUntil(job.id, () => finishedCalls > done, "the questions call to finish");
      for (let i = 0; i < 3; i++) expect(await b.stateOf(job.id)).toBe("thrown_away");
      expect(proposalCalls).toEqual([]);
    } finally {
      questionGate = null;
    }
  }, 120000);
});
