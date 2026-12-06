import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M56-AC2 / FR101: a job that waits for the owner (a package request, FR70; a library-step replacement request, FR84)
 * does not go back to running while a feature-model call holds the slot. The answer is refused with 409
 * feature_call_running, the job stays waiting_for_you with its request undecided and no job model request is sent;
 * once the feature call ends the same answer is accepted.
 */

const base = mkdtempSync(join(tmpdir(), "feature-slot-answers-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const MODEL = "m";
type Reply = string | (() => Promise<string>);
const featureReplies: Reply[] = [];
const jobReplies: string[] = [];
let featureCalls = 0;
let jobCalls = 0;
const isFeatureCall = (request: { messages?: Array<{ role: string; content: string }> }) =>
  (request.messages?.[0]?.content ?? "").startsWith("You are planning a feature");
const fakeOllama = {
  chat: (request: { messages?: Array<{ role: string; content: string }> }) => {
    let next: Reply | undefined;
    if (isFeatureCall(request)) {
      featureCalls++;
      next = featureReplies.shift();
    } else {
      jobCalls++;
      next = jobReplies.shift();
    }
    return (async function* () {
      const content = typeof next === "function" ? await next() : next ?? "{}";
      yield { message: { role: "assistant", content }, done: true };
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

// The fake install runner: nothing touches the network.
const installRunner = async () => ({ exit_status: 0, output: "installed", timed_out: false });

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
    pausePackageRequestsForTests: true,
    jobsDir: join(base, "jobs"),
    worktreesDir: join(base, "wt"),
    featuresDir: join(base, "features"),
    featureQuestions: true,
    featurePlanning: true,
    taskLimits: { taskAttemptCap: 1, installRunner, featureWaitPollMs: 20 },
  },
});
afterAll(() => server.stop(true));
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });

async function until<T>(read: () => Promise<T>, ok: (v: T) => boolean, what: string): Promise<T> {
  const deadline = Date.now() + 60000;
  for (;;) {
    const v = await read();
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}: ${JSON.stringify(v).slice(0, 300)}`);
    await Bun.sleep(20);
  }
}
const readJob = (id: string) => async () => (await (await get(`/v1/jobs/${id}`)).json()) as any;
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
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const goodSteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
const goodPlan = JSON.stringify({ tasks: [{ goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] }] });
const addPackage = JSON.stringify({ action: "add_package", registry: "npm", package: "left-pad", version: "1.3.0", reason: "it pads strings" });
const NEW_CODE = 'When("I greet them", () => {\n  greeting = greet(name).trim();\n});';
const replaceWith = JSON.stringify({ replace_library_step: { step: "When I greet them", reason: "the shouting Then cannot read what this When sets", code: NEW_CODE } });

/** Creates a job on "demo", approves its proposal, scripts the replies after the approval, and waits for the given waiting kind. */
async function jobWaitingFor(kind: string, proposalToSteps: string[]): Promise<string> {
  jobReplies.length = 0;
  jobReplies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await until(readJob(job.id), (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  jobReplies.push(...proposalToSteps);
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  await until(readJob(job.id), (j) => j.state === "waiting_for_you" && j.waiting_for === kind, `waiting for ${kind}`);
  return job.id;
}

describe("answers to a waiting job are refused while a feature-model call holds the slot (M56-AC2, FR101)", () => {
  it("setup: two ready TypeScript projects and a feature waiting for an answer", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    await createProject(configFile, { name: "feat", language: "typescript" });
  }, 480000);

  let featureId = "";
  /** Puts the feature's next question call in flight and returns the gate that ends it. */
  async function holdFeatureCall(n: number) {
    const held = gate(question(n));
    featureReplies.push(held.reply);
    const before = featureCalls;
    if (!featureId) {
      const created = await post("/v1/features", { project: "feat", description: "Add a shout option" });
      expect(created.status).toBe(201);
      featureId = ((await created.json()) as any).id;
    } else {
      expect((await post(`/v1/features/${featureId}/answers`, { answer: "Yes" })).status).toBe(200);
    }
    await until(async () => featureCalls, (c) => c === before + 1, "the feature question call");
    return held;
  }
  async function endFeatureCall(held: { open: () => void }) {
    held.open();
    await until(readFeature(featureId), (f) => f.state === "waiting_for_you", "the feature waiting for an answer");
  }

  it("a package answer (allow and refuse) is refused while a feature call is in flight; accepted after it", async () => {
    const id = await jobWaitingFor("package", [goodSteps, pass, goodPlan, addPackage]);
    const pendingBefore = (await readJob(id)()).package_requests.at(-1);
    expect(pendingBefore.decision).toBeNull();

    const held = await holdFeatureCall(1);
    const calls = jobCalls;
    for (const kind of ["allow", "refuse"]) {
      const res = await post(`/v1/jobs/${id}/package/${kind}`);
      expect(res.status).toBe(409);
      expect(((await res.json()) as any).error).toBe("feature_call_running");
      const job = await readJob(id)();
      expect(job.state).toBe("waiting_for_you");
      expect(job.waiting_for).toBe("package");
      expect(job.package_requests.at(-1).decision).toBeNull();
    }
    await Bun.sleep(100);
    expect(jobCalls).toBe(calls);

    await endFeatureCall(held);
    const allowed = await post(`/v1/jobs/${id}/package/allow`);
    expect(allowed.status).toBe(200);
    const answered = (await allowed.json()) as any;
    expect(answered.state).toBe("running");
    expect(answered.package_requests.at(-1).decision.kind).toBe("allow");
    await post(`/v1/jobs/${id}/stop`);
    await until(readJob(id), (j) => j.state !== "running", "the job leaving running");
  }, 240000);

  it("a library-step answer (allow and refuse) is refused while a feature call is in flight; accepted after it", async () => {
    // The previous job is stopped, so it no longer holds the project or the queue.
    const id = await jobWaitingFor("library_step", [replaceWith]);
    expect((await readJob(id)()).library_step_requests.at(-1).decision).toBeNull();

    const held = await holdFeatureCall(2);
    const calls = jobCalls;
    for (const kind of ["allow", "refuse"]) {
      const res = await post(`/v1/jobs/${id}/library-step/${kind}`);
      expect(res.status).toBe(409);
      expect(((await res.json()) as any).error).toBe("feature_call_running");
      const job = await readJob(id)();
      expect(job.state).toBe("waiting_for_you");
      expect(job.waiting_for).toBe("library_step");
      expect(job.library_step_requests.at(-1).decision).toBeNull();
    }
    await Bun.sleep(100);
    expect(jobCalls).toBe(calls);

    await endFeatureCall(held);
    const refused = await post(`/v1/jobs/${id}/library-step/refuse`);
    expect(refused.status).toBe(200);
    const answered = (await refused.json()) as any;
    expect(answered.state).toBe("running");
    expect(answered.library_step_requests.at(-1).decision.kind).toBe("refuse");
    await post(`/v1/jobs/${id}/stop`);
    await until(readJob(id), (j) => j.state !== "running", "the job leaving running");
  }, 240000);
});
