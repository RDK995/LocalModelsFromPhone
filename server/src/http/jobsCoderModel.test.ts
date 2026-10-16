import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { readJobModelConfig } from "../jobs/jobModel";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";

/**
 * M51r-AC3 / FR81 / FR3: with the job model configured as qwen3-coder-next:latest at num_ctx 32768 (through the
 * same job-model file the server reads), starting a job unloads the resident chat model and loads the job model
 * at that num_ctx. When the job leaves running, the job model stays loaded and nothing is loaded or unloaded again.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-coder-model-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const JOB = "qwen3-coder-next:latest";
const JOB_CTX = 32768;
const OTHER = "other:7b";

// The job-model config the server reads at startup (index.ts: readJobModelConfig over the job-model file).
const jobModelFile = join(base, "job-model.json");
writeFileSync(jobModelFile, JSON.stringify({ model: JOB, num_ctx: JOB_CTX }));
const jobModel = readJobModelConfig(jobModelFile);
// M51y: a job needs a review model too (Mac config "review_model"); this test supplies one the fake Ollama reports installed.
const REVIEW = "review:test";

type Call =
  | { op: "load"; name: string; num_ctx: number | undefined }
  | { op: "unload"; name: string }
  | { op: "job_chat"; model: string }
  | { op: "reply"; model: string };

/** A scripted Ollama: tags/ps/load/unload/show/chat, every load, unload and chat recorded in order. */
const calls: Call[] = [];
let resident: string[] = [];
/** Job calls (they carry a `format`) take the next scripted reply; reply streams (no format) stream until stopped. */
const replies: string[] = [];
const fakeOllama = {
  chat: (request: { model: string; format?: unknown }, signal?: AbortSignal) => {
    if (!request.format) {
      calls.push({ op: "reply", model: request.model });
      return (async function* () {
        yield { message: { role: "assistant", content: "Once upon" }, done: false };
        await new Promise<void>((resolve) => {
          if (signal?.aborted) return resolve();
          signal?.addEventListener("abort", () => resolve());
        });
      })();
    }
    calls.push({ op: "job_chat", model: request.model });
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true };
    })();
  },
  tags: async () => ({ models: [{ name: OTHER, size: 1, details: {} }, { name: JOB, size: 2, details: {} }, { name: REVIEW, size: 3, details: {} }] }),
  ps: async () => ({ models: resident.map((name) => ({ name })) }),
  load: async (name: string, options?: { num_ctx?: number }) => {
    calls.push({ op: "load", name, num_ctx: options?.num_ctx });
    if (!resident.includes(name)) resident.push(name);
  },
  unload: async (name: string) => {
    calls.push({ op: "unload", name });
    resident = resident.filter((n) => n !== name);
  },
  show: async () => ({ capabilities: ["completion"] }),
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

/** When set, the job's package install waits until `release` is called: a stopped job's step stays held inside it. */
type InstallHold = { arrived: boolean; promise: Promise<void>; release: () => void };
let installHold: InstallHold | null = null;
const holdInstalls = (): InstallHold => {
  let release!: () => void;
  const promise = new Promise<void>((r) => (release = r));
  const hold: InstallHold = { arrived: false, promise, release };
  installHold = hold;
  return hold;
};
afterAll(() => installHold?.release());

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const generations = new GenerationManager(fakeOllama);
const server = createServer({
  ollama: fakeOllama,
  manager: generations,
  models: new ModelManager(fakeOllama, generations, { pollIntervalMs: 10, maxWaitMs: 5000 }),
  port: 0,
  projects: { configFile },
  jobs: {
    scenarioReview: false, stepDefinitionReview: false,
    jobsDir,
    worktreesDir: join(base, "wt"),
    loadJobModel: true,
    jobModel: jobModel.ok ? { ...jobModel, reviewModel: REVIEW } : jobModel,
    taskLimits: {
      taskAttemptCap: 1,
      taskTurnCap: 2,
      installRunner: async () => {
        const hold = installHold;
        if (hold) {
          hold.arrived = true;
          await hold.promise;
        }
        return { exit_status: 0, output: "installed", timed_out: false };
      },
    },
  },
});
afterAll(() => server.stop(true));
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 120000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify(job.events.slice(-3))}`);
    await Bun.sleep(50);
  }
}
const notRunning = (id: string) => waitUntil(id, (j) => j.state !== "running", "not running");

/** The owner loads a model through the API and waits for the background load to end. */
async function ownerLoads(name: string): Promise<void> {
  const res = await post("/v1/models/load", { name, confirm: true });
  expect(res.status).toBe(202);
  const deadline = Date.now() + 10000;
  for (;;) {
    const state = (await (await get("/v1/state")).json()) as any;
    if (state.operation.kind === "idle") break;
    if (Date.now() > deadline) throw new Error("the owner's load did not finish");
    await Bun.sleep(20);
  }
  expect(resident).toEqual([name]);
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
const goodPlan = JSON.stringify({ tasks: [{ goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] }] });
const addPackage = JSON.stringify({ action: "add_package", registry: "npm", package: "left-pad", version: "1.3.0", reason: "it pads strings" });

/** A job waiting for approval of its proposal (the clarifying calls are scripted here). */
async function awaitingApproval(): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  return job.id;
}
const since = (mark: number) => calls.slice(mark);
const jobChats = (list: Call[]) => list.filter((c) => c.op === "job_chat");
const loadOfJob: Call = { op: "load", name: JOB, num_ctx: JOB_CTX };
const unloadOther: Call = { op: "unload", name: OTHER };

describe("a job on qwen3-coder-next:latest at num_ctx 32768 (M51r-AC3, FR81, FR3)", () => {
  it("setup: the job-model config is usable and a ready TypeScript project exists", async () => {
    expect(jobModel).toEqual({ ok: true, model: JOB, numCtx: JOB_CTX });
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("starting a job unloads the other model and loads qwen3-coder-next:latest at num_ctx 32768; leaving running (stuck) reloads nothing", async () => {
    await ownerLoads(OTHER);
    const id = await awaitingApproval();
    const mark = calls.length;
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await notRunning(id);
    expect(job.state).toBe("stuck");

    const after = since(mark);
    expect(after.slice(0, 3)).toEqual([unloadOther, loadOfJob, { op: "job_chat", model: JOB }]);
    expect(after.filter((c) => c.op === "load" || c.op === "unload")).toEqual([unloadOther, loadOfJob]);
    expect(jobChats(after).every((c) => c.model === JOB)).toBe(true);

    const leftRunning = calls.length;
    await Bun.sleep(300);
    expect(since(leftRunning)).toEqual([]);
    expect(resident).toEqual([JOB]);
  }, 120000);

  it("a job stopped while running leaves the job model loaded and reloads nothing", async () => {
    await ownerLoads(OTHER);
    const id = await awaitingApproval();
    replies.push(goodSteps, goodPlan, addPackage);
    const mark = calls.length;
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    await waitUntil(id, (j) => j.state === "waiting_for_you" && j.waiting_for === "package", "waiting for a package answer");

    const hold = holdInstalls();
    expect((await post(`/v1/jobs/${id}/package/allow`)).status).toBe(200);
    const deadline = Date.now() + 10000;
    while (!hold.arrived) {
      if (Date.now() > deadline) throw new Error("the install never started");
      await Bun.sleep(20);
    }
    const before = since(mark);
    expect(before.slice(0, 3)).toEqual([unloadOther, loadOfJob, { op: "job_chat", model: JOB }]);
    expect(before.filter((c) => c.op === "load" || c.op === "unload")).toEqual([unloadOther, loadOfJob]);

    expect((await post(`/v1/jobs/${id}/stop`)).status).toBe(200);
    const stopped = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    expect(stopped.state).toBe("stopped");

    const leftRunning = calls.length;
    hold.release();
    installHold = null;
    await Bun.sleep(300);
    expect(since(leftRunning).filter((c) => c.op === "load" || c.op === "unload")).toEqual([]);
    expect(since(leftRunning)).toEqual([]);
    expect(resident).toEqual([JOB]);
  }, 240000);
});
