import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { FeatureStore } from "../jobs/featureStore";

/**
 * M56 / FR108: a feature whose model call was cut off by a restart repeats that call on startup.
 * M56-AC3: asking -> the question call is made again; planning -> the planning call is made again; other states make no call;
 * a stale waiting_for_mac is cleared.
 */

const base = mkdtempSync(join(tmpdir(), "feature-restart-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const MODEL = "m";
type Reply = string | (() => Promise<string>);
type Call = { kind: "question" | "plan" };
const replies: Reply[] = [];

/** M63h / FR112: a plan reply is followed by its checks call; the checks reply is the plan's old `checks`, each check naming its job (round-robin over the jobs). */
const planAndChecks = (plan: string): string[] => {
  const { checks, jobs } = JSON.parse(plan);
  const n = jobs.length;
  const perJob = new Array<number>(n + 1).fill(0);
  const scenarios: any[] = [];
  const put = (s: any, job: number) => {
    if (perJob[job] < 2) {
      perJob[job]++;
      scenarios.push({ ...s, job });
    }
  };
  checks.scenarios.forEach((s: any, i: number) => put(s, (i % n) + 1));
  for (let j = 1; j <= n; j++) if (perJob[j] === 0) put({ ...checks.scenarios[0], name: `${checks.scenarios[0].name} (job ${j})` }, j);
  return [plan, JSON.stringify({ feature: checks.feature, scenarios })];
};
const calls: Call[] = [];
const fakeOllama = {
  chat: (request: { format?: any; messages?: Array<{ role: string; content: string }> }) => {
    const system = request.messages?.[0]?.content ?? "";
    if (system.startsWith("You are planning a feature")) {
      calls.push({ kind: request.format?.properties?.too_big ? "plan" : "question" });
      const next = replies.shift();
      return (async function* () {
        const content = typeof next === "function" ? await next() : next ?? "{}";
        yield { message: { role: "assistant", content }, done: true };
      })();
    }
    if (system.startsWith("You are writing the feature checks")) {
      // M63h / FR112: the checks call (not counted in calls, which records the planning calls) takes the next scripted reply
      const next = replies.shift();
      return (async function* () {
        yield { message: { role: "assistant", content: typeof next === "string" ? next : "{}" }, done: true };
      })();
    }
    return (async function* () {
      yield { message: { role: "assistant", content: "ok" }, done: true };
    })();
  },
  tags: async () => ({ models: [{ name: MODEL, size: 1, details: {} }] }),
  ps: async () => ({ models: [{ name: MODEL }] }),
  load: async () => {},
  unload: async () => {},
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
const featuresDir = join(base, "features");
const featureStore = new FeatureStore(featuresDir);
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const start = () =>
  createServer({
    ollama: fakeOllama,
    researchModel: MODEL,
    port: 0,
    projects: { configFile },
    jobs: {
      scenarioReview: false,
      stepDefinitionReview: false,
      jobsDir: join(base, "jobs"),
      worktreesDir: join(base, "wt"),
      featuresDir,
      featureQuestions: true,
      featurePlanning: true,
    },
  });
let server = start();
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
const readFeature = (id: string) => async () => (await (await get(`/v1/features/${id}`)).json()) as any;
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
const restart = () => {
  server.stop(true);
  server = start();
};

const question = (n: number) => JSON.stringify({ enough: false, questions: [{ question: `Question ${n}?`, options: [{ label: "Yes", suggested: true }, { label: "No", suggested: false }] }] });
const scenario = (name: string) => ({
  name,
  label: "new",
  given: [{ new_step: "the visitor Ann arrives" }],
  when: [{ new_step: "the visitor asks for a shout" }],
  then: [{ new_step: "the greeting is in capital letters" }],
});
const PLAN = JSON.stringify({
  too_big: false,
  title: "Shout option",
  jobs: [
    { title: "Job 1", request: "Do the change number 1", builds_on: [] },
    { title: "Job 2", request: "Do the change number 2", builds_on: [1] },
  ],
  checks: { feature: "Shout option", scenarios: [scenario("Shout at Ann"), scenario("Shout at Bob")] },
});

describe("a restart repeats a cut-off feature-model call (M56-AC3, FR108)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 480000);

  it("question: a held question call is repeated after a restart and the feature waits for you", async () => {
    const old = gate(question(1));
    replies.push(old.reply);
    const created = await post("/v1/features", { project: "demo", description: "Add a shout option" });
    expect(created.status).toBe(201);
    const id = ((await created.json()) as any).id as string;
    await until(async () => calls.length, (n) => n === 1, "the first question call");
    expect((await readFeature(id)()).state).toBe("asking");

    replies.push(question(7));
    restart();
    await until(async () => calls.length, (n) => n === 2, "the repeated question call");
    expect(calls[1].kind).toBe("question");
    const f = await until(readFeature(id), (x) => x.state === "waiting_for_you", "waiting for you");
    expect(f.questions.length).toBe(1);
    expect(f.questions[0].question).toBe("Question 7?");

    // The cut-off call's late reply changes nothing.
    old.open();
    await Bun.sleep(150);
    const after = await readFeature(id)();
    expect(after.state).toBe("waiting_for_you");
    expect(after.questions.length).toBe(1);
    expect(after.questions[0].question).toBe("Question 7?");
    expect(calls.length).toBe(2);
    featureStore.update(id, { state: "stopped" });
  }, 60000);

  it("planning: a held planning call is repeated after a restart and a valid plan waits for approval", async () => {
    const before = calls.length;
    replies.push(JSON.stringify({ enough: true }));
    const old = gate(PLAN);
    replies.push(old.reply);
    const created = await post("/v1/features", { project: "demo", description: "Add a shout option" });
    const id = ((await created.json()) as any).id as string;
    await until(async () => calls.length, (n) => n === before + 2, "the first planning call");
    expect(calls[before + 1].kind).toBe("plan");
    expect((await readFeature(id)()).state).toBe("planning");

    replies.push(...planAndChecks(PLAN));
    restart();
    await until(async () => calls.length, (n) => n === before + 3, "the repeated planning call");
    expect(calls[before + 2].kind).toBe("plan");
    const f = await until(readFeature(id), (x) => x.state === "waiting_for_plan_approval", "waiting for plan approval");
    expect(f.plan.jobs.length).toBe(2);
    old.open();
    await Bun.sleep(150);
    expect((await readFeature(id)()).state).toBe("waiting_for_plan_approval");
    expect(calls.length).toBe(before + 3);
    featureStore.update(id, { state: "stopped" });
  }, 60000);

  it("other states make no call on startup and stay unchanged; a stale waiting_for_mac is cleared", async () => {
    const make = (state: "waiting_for_you" | "waiting_for_plan_approval" | "paused") => {
      const f = featureStore.create({ name: "demo", language: "typescript" }, `A ${state} feature`);
      return featureStore.update(f.id, { state, waiting_for_mac: true, ...(state === "paused" ? { pause_reason: "because" } : {}) })!;
    };
    const made = [make("waiting_for_you"), make("waiting_for_plan_approval"), make("paused")];
    const before = calls.length;
    restart();
    await Bun.sleep(300);
    expect(calls.length).toBe(before);
    for (const m of made) {
      const f = await readFeature(m.id)();
      expect(f.state).toBe(m.state);
      expect(f.waiting_for_mac).toBeFalsy();
      expect(f.pause_reason).toBe(m.pause_reason);
    }
    for (const m of made) featureStore.update(m.id, { state: "stopped" });
  }, 60000);
});
