import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M56 / FR101 / FR73: a feature-model call takes the same one-at-a-time slot as a running job.
 * M56-AC1: while a feature call is in flight, chat, web, deep research and model load/unload get FR73's job_running.
 * M56-AC2: a feature call waits while a job runs (the feature says waiting_for_mac), a queued job waits for a feature
 * call, and resuming a stopped job while a feature call holds the slot is refused with feature_call_running.
 */

const base = mkdtempSync(join(tmpdir(), "feature-slot-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const MESSAGE = "A coding job is running — wait for it or stop it";
const MODEL = "m";

type Reply = string | (() => Promise<string>);
/** Feature-model calls (their system message plans a feature) take the next feature reply; other calls with a `format` the next job reply; reply streams "ok". */
let resident = true;
const featureReplies: Reply[] = [];
const jobReplies: Reply[] = [];
let featureCalls = 0;
const isFeatureCall = (request: { messages?: Array<{ role: string; content: string }> }) =>
  (request.messages?.[0]?.content ?? "").startsWith("You are planning a feature");
const fakeOllama = {
  chat: (request: { format?: unknown; messages?: Array<{ role: string; content: string }> }) => {
    let next: Reply | undefined = "ok";
    if (isFeatureCall(request)) {
      featureCalls++;
      next = featureReplies.shift();
    } else if (request.format) {
      next = jobReplies.shift();
    }
    return (async function* () {
      const content = typeof next === "function" ? await next() : next ?? "{}";
      yield { message: { role: "assistant", content }, done: true };
    })();
  },
  tags: async () => ({ models: [{ name: MODEL, size: 1, details: {} }] }),
  ps: async () => ({ models: resident ? [{ name: MODEL }] : [] }),
  load: async () => {
    resident = true;
  },
  unload: async () => {
    resident = false;
  },
  show: async () => ({ capabilities: ["completion", "tools"] }),
} as unknown as OllamaStateClient;

const realLog = console.log;
console.log = (...args: unknown[]) => {
  try {
    if (/^(job_model_call|deep_research_)/.test(String(JSON.parse(String(args[0]))?.event))) return;
  } catch {}
  realLog(...args);
};
afterAll(() => {
  console.log = realLog;
});

const configFile = join(base, "projects.json");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const server = createServer({
  ollama: fakeOllama,
  researchModel: MODEL,
  port: 0,
  projects: { configFile },
  jobs: {
    scenarioReview: false,
    stepDefinitionReview: false,
    jobsDir: join(base, "jobs"),
    worktreesDir: join(base, "wt"),
    featuresDir: join(base, "features"),
    featureQuestions: true,
    featurePlanning: true,
    taskLimits: { featureWaitPollMs: 20 },
  },
});
afterAll(() => server.stop(true));
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });

async function until<T>(read: () => Promise<T>, ok: (v: T) => boolean, what: string): Promise<T> {
  const deadline = Date.now() + 30000;
  for (;;) {
    const v = await read();
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}: ${JSON.stringify(v).slice(0, 300)}`);
    await Bun.sleep(20);
  }
}
const readJob = (id: string) => async () => (await (await get(`/v1/jobs/${id}`)).json()) as any;
const readFeature = (id: string) => async () => (await (await get(`/v1/features/${id}`)).json()) as any;

/** A reply that waits until its gate is opened. */
function gate(content: string): { reply: () => Promise<string>; open: () => void } {
  let open: () => void = () => {};
  const opened = new Promise<void>((resolve) => (open = resolve));
  return {
    reply: async () => {
      await opened;
      return content;
    },
    open,
  };
}

const question = (n: number) => JSON.stringify({ enough: false, questions: [{ question: `Question ${n}?`, options: [{ label: "Yes", suggested: true }, { label: "No", suggested: false }] }] });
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

const chatBodies = {
  plain: { model: MODEL, messages: [{ role: "user", content: "hi" }] },
  web: { model: MODEL, messages: [{ role: "user", content: "hi" }], web: true },
  deep: { model: MODEL, messages: [{ role: "user", content: "hi" }], web: true, deep_research: true },
};
async function expectRefused(res: Response) {
  expect(res.status).toBe(409);
  const body = (await res.json()) as any;
  expect(body.error).toBe("job_running");
  expect(body.message).toBe(MESSAGE);
}
async function expectStreams(res: Response) {
  expect(res.status).toBe(200);
  await res.text();
}

describe("feature-model calls share the one-at-a-time slot with a running job (M56)", () => {
  it("setup: two ready TypeScript projects (one for jobs, one for the feature)", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    await createProject(configFile, { name: "feat", language: "typescript" });
  }, 480000);

  let jobId = "";
  it("setup: a job waiting for approval", async () => {
    jobReplies.push(JSON.stringify({ questions: [] }), shout);
    const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    jobId = job.id;
    await until(readJob(jobId), (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  }, 60000);

  let featureId = "";
  it("M56-AC1: while a feature call is in flight chat, web, deep research, load and unload get job_running; after it, they get past the job check", async () => {
    const held = gate(question(1));
    featureReplies.push(held.reply);
    const created = await post("/v1/features", { project: "feat", description: "Add a shout option" });
    expect(created.status).toBe(201);
    featureId = ((await created.json()) as any).id;
    await until(async () => featureCalls, (n) => n === 1, "the feature question call");

    await expectRefused(await post("/v1/chat", chatBodies.plain));
    await expectRefused(await post("/v1/chat", chatBodies.web));
    await expectRefused(await post("/v1/chat", chatBodies.deep));
    await expectRefused(await post("/v1/models/load", { name: MODEL }));
    await expectRefused(await post("/v1/models/unload", { confirm: true }));

    held.open();
    await until(readFeature(featureId), (f) => f.state === "waiting_for_you", "the feature waiting for an answer");
    await expectStreams(await post("/v1/chat", chatBodies.plain));
    await expectStreams(await post("/v1/chat", chatBodies.web));
    await expectStreams(await post("/v1/chat", chatBodies.deep));
    expect((await post("/v1/models/load", { name: MODEL, confirm: true })).status).toBe(202);
    await Bun.sleep(100);
    expect((await post("/v1/models/unload", { confirm: true })).status).toBe(202);
    await Bun.sleep(100);
    await post("/v1/models/load", { name: MODEL, confirm: true });
    await Bun.sleep(100);
    expect(resident).toBe(true);
  }, 60000);

  let jobHeld = gate("{}");
  it("M56-AC2 (b): a queued job stays queued while a feature call holds the slot, then starts", async () => {
    const featureHeld = gate(question(2));
    featureReplies.push(featureHeld.reply);
    expect((await post(`/v1/features/${featureId}/answers`, { answer: "Yes" })).status).toBe(200);
    await until(async () => featureCalls, (n) => n === 2, "the second feature question call");

    jobReplies.push(jobHeld.reply);
    const approved = await post(`/v1/jobs/${jobId}/approve`);
    expect(approved.status).toBe(200);
    expect(((await approved.json()) as any).state).toBe("queued");
    for (let i = 0; i < 10; i++) {
      await Bun.sleep(50);
      expect((await readJob(jobId)()).state).toBe("queued");
    }

    featureHeld.open();
    await until(readFeature(featureId), (f) => f.state === "waiting_for_you", "the feature waiting for its second answer");
    await until(readJob(jobId), (j) => j.state === "running", "the queued job running");
  }, 60000);

  it("M56-AC2 (a): a feature call waits while a job runs (waiting_for_mac), and is made once the job has stopped", async () => {
    const before = featureCalls;
    const planHeld = gate("not a plan");
    featureReplies.push(planHeld.reply);
    expect((await post(`/v1/features/${featureId}/enough`)).status).toBe(200);
    await until(readFeature(featureId), (f) => f.waiting_for_mac === true, "waiting_for_mac true");
    for (let i = 0; i < 10; i++) {
      await Bun.sleep(50);
      expect(featureCalls).toBe(before);
      expect((await readFeature(featureId)()).waiting_for_mac).toBe(true);
    }
    expect((await readJob(jobId)()).state).toBe("running");

    expect((await post(`/v1/jobs/${jobId}/stop`)).status).toBe(200);
    await until(async () => featureCalls, (n) => n === before + 1, "the planning call after the job stopped");
    const f = await readFeature(featureId)();
    expect(f.waiting_for_mac === false || f.waiting_for_mac === undefined).toBe(true);

    // M56-AC2 (b): resuming the stopped job while the planning call holds the slot is refused.
    const resumed = await post(`/v1/jobs/${jobId}/resume`, { confirm: true });
    expect(resumed.status).toBe(409);
    const body = (await resumed.json()) as any;
    expect(body.error).toBe("feature_call_running");
    expect((await readJob(jobId)()).state).toBe("stopped");

    // The planning call ends (three replies that do not fit pause the feature); the slot is free again.
    featureReplies.push("not a plan", "not a plan");
    planHeld.open();
    await until(readFeature(featureId), (x) => x.state === "paused", "the feature paused");
    jobHeld.open();
    await expectStreams(await post("/v1/chat", chatBodies.plain));
  }, 60000);
});
