import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_MODEL, JOB_NUM_CTX } from "../jobs/jobModel";
import { OllamaError } from "../ollama/client";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { JobService } from "../jobs/jobs";
import { removeJobWorktree } from "../jobs/worktree";

/**
 * FR73 / FR3 / FR6 / M46-AC3: before a running job's model call the job model is made the resident model
 * through the model manager (every other resident model unloaded, then the job model loaded at
 * JOB_NUM_CTX), never by letting a chat call load it. Starting or resuming a job while a chat reply is
 * being written needs { "confirm": true }; with it the reply is stopped first.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-job-model-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const OTHER = "other:7b";

type Call =
  | { op: "load"; name: string; num_ctx: number | undefined }
  | { op: "unload"; name: string }
  | { op: "job_chat"; model: string }
  | { op: "reply"; model: string };

/** A scripted Ollama: tags/ps/load/unload/show/chat, every load, unload and chat recorded in order. */
const calls: Call[] = [];
let resident: string[] = [];
/** When set, loading this model fails with this error (and nothing becomes resident). */
let loadFailure: { name: string; error: Error } | null = null;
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
  tags: async () => ({ models: [{ name: OTHER, size: 1, details: {} }, { name: JOB_MODEL, size: 2, details: {} }] }),
  ps: async () => ({ models: resident.map((name) => ({ name })) }),
  load: async (name: string, options?: { num_ctx?: number }) => {
    calls.push({ op: "load", name, num_ctx: options?.num_ctx });
    if (loadFailure && loadFailure.name === name) throw loadFailure.error;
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

/**
 * When set, the job's package install (a command its step runs, which Stop does not end) waits until
 * `release` is called: a stopped job's step stays held inside it.
 */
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
/** When set, a throw-away's worktree removal (real git, run after the step has settled) waits until `release` is called. */
let removalHold: InstallHold | null = null;
const holdRemovals = (): InstallHold => {
  let release!: () => void;
  const promise = new Promise<void>((r) => (release = r));
  const hold: InstallHold = { arrived: false, promise, release };
  removalHold = hold;
  return hold;
};
afterAll(() => removalHold?.release());

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const generations = new GenerationManager(fakeOllama);
const models = new ModelManager(fakeOllama, generations, { pollIntervalMs: 10, maxWaitMs: 5000 });
/**
 * The test server. `pausePackageRequestsForTests` (FR255 test-only seam) is set only on the second server,
 * which test (c) uses: its subject is answering a package request, reachable only through the old pause.
 * Both share the scripted Ollama and the model manager, so the owner's loads and replies are seen by both.
 */
const makeServer = (dir: string, pausePackageRequestsForTests: boolean) => createServer({
  ollama: fakeOllama,
  manager: generations,
  models,
  port: 0,
  projects: { configFile },
  jobs: {
    scenarioReview: false, stepDefinitionReview: false, pausePackageRequestsForTests,
    jobsDir: dir,
    worktreesDir: join(base, pausePackageRequestsForTests ? "wt-paused" : "wt"),
    loadJobModel: true,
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
      worktreeRemover: async (projectFolder: string, worktreePath: string) => {
        const hold = removalHold;
        if (hold) {
          hold.arrived = true;
          await hold.promise;
        }
        await removeJobWorktree(projectFolder, worktreePath);
      },
    },
  },
});
const server = makeServer(jobsDir, false);
const pausedJobsDir = join(base, "jobs-paused");
const pausedServer = makeServer(pausedJobsDir, true);
afterAll(() => server.stop(true));
afterAll(() => pausedServer.stop(true));
/** The server (and its jobs folder) the helpers below talk to: the default one, except inside test (c). */
let active = { server, jobsDir };
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${active.server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${active.server.port}${path}`, { headers: auth });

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

/**
 * Starts a chat reply on `model` that keeps streaming until it is stopped. Returns `{ ended }`, a promise
 * of the body text once the stream ends (wrapped: an async function returning the promise itself would
 * make the caller wait for the end of the reply).
 */
async function replyInProgress(model: string): Promise<{ ended: Promise<string> }> {
  const res = await post("/v1/chat", { model, messages: [{ role: "user", content: "tell me a story" }] });
  expect(res.status).toBe(200);
  const ended = res.text();
  const deadline = Date.now() + 5000;
  for (;;) {
    const state = (await (await get("/v1/state")).json()) as any;
    if (state.generation) break;
    if (Date.now() > deadline) throw new Error("the reply never started");
    await Bun.sleep(20);
  }
  return { ended };
}

async function expectConfirmationRequired(res: Response) {
  expect(res.status).toBe(409);
  const body = (await res.json()) as any;
  expect(body.error).toBe("confirmation_required");
  expect(body.reasons).toEqual(["reply_in_progress"]);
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
  // FR131: recorded as already sent back once for untestable checks, so a first exhaustion of the 4 attempts makes it stuck.
  editRecord(job.id, (r) => {
    r.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  });
  return job.id;
}
/** Everything recorded since `mark`, with the owner's own loads and replies left in. */
const since = (mark: number) => calls.slice(mark);
const jobChats = (list: Call[]) => list.filter((c) => c.op === "job_chat");
const loadOfJobModel: Call = { op: "load", name: JOB_MODEL, num_ctx: JOB_NUM_CTX };

describe("a job loads its model through the model manager (FR73, FR3, FR6, M46-AC3)", () => {
  it("setup: a ready TypeScript project; the owner has another model loaded", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    await ownerLoads(OTHER);
  }, 240000);

  it("(a) starting a job unloads the other model, then loads the job model at JOB_NUM_CTX, before its first model call", async () => {
    const id = await awaitingApproval();
    const mark = calls.length;
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await notRunning(id);
    expect(job.state).toBe("stuck");
    const after = since(mark);
    expect(after.slice(0, 3)).toEqual([{ op: "unload", name: OTHER }, loadOfJobModel, { op: "job_chat", model: JOB_MODEL }]);
    // One load for the whole run: the later model calls find the job model already resident.
    expect(after.filter((c) => c.op === "load" || c.op === "unload").length).toBe(2);
    expect(jobChats(after).length).toBe(4);
    expect(resident).toEqual([JOB_MODEL]);
  }, 120000);

  it("(d) when the job model is already resident and loaded by this server, no load is sent", async () => {
    const id = await awaitingApproval();
    const mark = calls.length;
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    await notRunning(id);
    const after = since(mark);
    expect(after.filter((c) => c.op === "load" || c.op === "unload")).toEqual([]);
    expect(jobChats(after).length).toBe(4);
  }, 120000);

  it("(b) approving while a reply is being written needs confirm; with it the reply stops and the job loads its model and runs", async () => {
    await ownerLoads(OTHER);
    const id = await awaitingApproval();
    const reply = await replyInProgress(OTHER);
    const mark = calls.length;

    await expectConfirmationRequired(await post(`/v1/jobs/${id}/approve`));
    await expectConfirmationRequired(await post(`/v1/jobs/${id}/approve`, { confirm: false }));
    const unchanged = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    expect(unchanged.state).toBe("waiting_for_you");
    expect(unchanged.waiting_for).toBe("approval");
    expect(since(mark)).toEqual([]);
    expect(((await (await get("/v1/state")).json()) as any).generation).not.toBeNull();

    expect((await post(`/v1/jobs/${id}/approve`, { confirm: true })).status).toBe(200);
    await reply.ended; // the reply stream ends: it was stopped
    await notRunning(id);
    const after = since(mark);
    expect(after.slice(0, 3)).toEqual([{ op: "unload", name: OTHER }, loadOfJobModel, { op: "job_chat", model: JOB_MODEL }]);
    expect(((await (await get("/v1/state")).json()) as any).generation).toBeNull();
  }, 120000);

  it("(c) the owner loads another model while a job waits for a package answer; answering loads the job model again first", async () => {
    active = { server: pausedServer, jobsDir: pausedJobsDir };
    try {
    const id = await awaitingApproval();
    replies.push(goodSteps, goodPlan, addPackage);
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    await waitUntil(id, (j) => j.state === "waiting_for_you" && j.waiting_for === "package", "waiting for a package answer");

    await ownerLoads(OTHER); // allowed while the job only waits
    const reply = await replyInProgress(OTHER);
    const mark = calls.length;
    await expectConfirmationRequired(await post(`/v1/jobs/${id}/package/allow`));
    const unchanged = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    expect(unchanged.state).toBe("waiting_for_you");
    expect(unchanged.package_requests.at(-1).decision).toBeNull();
    expect(since(mark)).toEqual([]);

    expect((await post(`/v1/jobs/${id}/package/allow`, { confirm: true })).status).toBe(200);
    await reply.ended;
    await notRunning(id);
    const after = since(mark);
    expect(after.slice(0, 3)).toEqual([{ op: "unload", name: OTHER }, loadOfJobModel, { op: "job_chat", model: JOB_MODEL }]);
    } finally {
      active = { server, jobsDir };
    }
  }, 240000);

  let failedId = "";
  it("(e) a failing job-model load leaves the job stuck with the FR3 failure text and makes no model call", async () => {
    await ownerLoads(OTHER);
    const id = await awaitingApproval();
    failedId = id;
    loadFailure = { name: JOB_MODEL, error: new OllamaError(500, "the runner fell over") };
    const mark = calls.length;
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await notRunning(id);
    loadFailure = null;
    expect(job.state).toBe("stuck");
    expect(job.events.at(-1).kind).toBe("stuck");
    expect(job.events.at(-1).detail).toContain("Load failed: the runner fell over");
    // Only the clarifying calls made before approval; none once the job was running.
    expect(job.model_calls.map((c: any) => c.step)).toEqual(["questions", "proposal"]);
    // M51m: a stuck job's record says why, matching the stuck event.
    expect(job.stuck?.reason).toBe(job.events.at(-1).detail);
    const after = since(mark);
    expect(jobChats(after)).toEqual([]);
    expect(after.slice(0, 2)).toEqual([{ op: "unload", name: OTHER }, loadOfJobModel]);
  }, 120000);

  it("(b) resuming an interrupted job while a reply is being written needs confirm; with it the job model is loaded first", async () => {
    await ownerLoads(OTHER);
    // The job from (e) stopped before any model call; mark it interrupted as a restart would.
    const file = join(jobsDir, `${failedId}.json`);
    const record = JSON.parse(readFileSync(file, "utf-8"));
    record.state = "interrupted";
    writeFileSync(file, JSON.stringify(record));
    const reply = await replyInProgress(OTHER);
    const mark = calls.length;

    await expectConfirmationRequired(await post(`/v1/jobs/${failedId}/resume`));
    expect(((await (await get(`/v1/jobs/${failedId}`)).json()) as any).state).toBe("interrupted");
    expect(since(mark)).toEqual([]);

    replies.length = 0;
    expect((await post(`/v1/jobs/${failedId}/resume`, { confirm: true })).status).toBe(200);
    await reply.ended;
    const job = await notRunning(failedId);
    expect(job.state).toBe("stuck");
    const after = since(mark);
    expect(after.slice(0, 3)).toEqual([{ op: "unload", name: OTHER }, loadOfJobModel, { op: "job_chat", model: JOB_MODEL }]);
  }, 120000);
});

/** A job that ran to "stuck" through the API (it has a worktree and holds no queue slot). */
async function stuckJob(): Promise<string> {
  const id = await awaitingApproval();
  expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
  const job = await notRunning(id);
  expect(job.state).toBe("stuck");
  return id;
}
/** Rewrites a saved job record, as the other tests here do to make a job look interrupted by a restart. */
function editRecord(id: string, change: (record: any) => void): void {
  const file = join(active.jobsDir, `${id}.json`);
  const record = JSON.parse(readFileSync(file, "utf-8"));
  change(record);
  writeFileSync(file, JSON.stringify(record));
}

describe("send-back and throw-away start the next job only with FR6 confirmation (M46 cycle 1)", () => {
  it("(f) sending back a job while a reply is being written needs confirm; with it the reply stops and the job model is loaded first", async () => {
    const id = await stuckJob();
    editRecord(id, (r) => {
      r.frozen_checks ??= { files: [] };
      r.state = "ready_for_sign_off";
    });
    await ownerLoads(OTHER);
    const reply = await replyInProgress(OTHER);
    const mark = calls.length;
    const sendBack = { note: "make it louder" };

    await expectConfirmationRequired(await post(`/v1/jobs/${id}/send-back`, sendBack));
    await expectConfirmationRequired(await post(`/v1/jobs/${id}/send-back`, { ...sendBack, confirm: false }));
    const unchanged = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    expect(unchanged.state).toBe("ready_for_sign_off");
    expect(unchanged.decisions.filter((d: any) => d.kind === "send_back")).toEqual([]);
    expect(since(mark)).toEqual([]);
    expect(((await (await get("/v1/state")).json()) as any).generation).not.toBeNull();

    replies.length = 0;
    expect((await post(`/v1/jobs/${id}/send-back`, { ...sendBack, confirm: true })).status).toBe(200);
    await reply.ended;
    await notRunning(id);
    const after = since(mark);
    expect(after.filter((c) => c.op !== "reply").slice(0, 3)).toEqual([{ op: "unload", name: OTHER }, loadOfJobModel, { op: "job_chat", model: JOB_MODEL }]);
    expect(((await (await get("/v1/state")).json()) as any).generation).toBeNull();
  }, 240000);

  it("(g) throwing away a held job that lets a queued job start needs confirm_reply; with it the reply stops and the queued job loads its model", async () => {
    const queuedId = await awaitingApproval();
    const heldId = await stuckJob();
    editRecord(heldId, (r) => (r.state = "interrupted"));
    expect((await post(`/v1/jobs/${queuedId}/approve`)).status).toBe(200); // the held job holds the queue: this one waits
    expect(((await (await get(`/v1/jobs/${queuedId}`)).json()) as any).state).toBe("queued");
    const held = (await (await get(`/v1/jobs/${heldId}`)).json()) as any;
    expect(held.worktree).not.toBeNull();
    await ownerLoads(OTHER);
    const reply = await replyInProgress(OTHER);
    const mark = calls.length;

    await expectConfirmationRequired(await post(`/v1/jobs/${heldId}/throw-away`, { confirm: true }));
    await expectConfirmationRequired(await post(`/v1/jobs/${heldId}/throw-away`, { confirm: true, confirm_reply: false }));
    const still = (await (await get(`/v1/jobs/${heldId}`)).json()) as any;
    expect(still.state).toBe("interrupted");
    expect(existsSync(held.worktree.path)).toBe(true);
    expect(((await (await get(`/v1/jobs/${queuedId}`)).json()) as any).state).toBe("queued");
    expect(since(mark)).toEqual([]);
    expect(((await (await get("/v1/state")).json()) as any).generation).not.toBeNull();

    replies.length = 0;
    const res = await post(`/v1/jobs/${heldId}/throw-away`, { confirm: true, confirm_reply: true });
    expect(res.status).toBe(200);
    expect(((await res.json()) as any).state).toBe("thrown_away");
    expect(existsSync(held.worktree.path)).toBe(false);
    await reply.ended;
    await notRunning(queuedId);
    const after = since(mark);
    expect(after.filter((c) => c.op !== "reply").slice(0, 3)).toEqual([{ op: "unload", name: OTHER }, loadOfJobModel, { op: "job_chat", model: JOB_MODEL }]);
  }, 240000);

  it("(h) throwing away a held job with nothing queued while a reply is being written needs only confirm", async () => {
    const heldId = await stuckJob();
    editRecord(heldId, (r) => (r.state = "interrupted"));
    await ownerLoads(OTHER);
    const reply = await replyInProgress(OTHER);
    const res = await post(`/v1/jobs/${heldId}/throw-away`, { confirm: true });
    expect(res.status).toBe(200);
    expect(((await res.json()) as any).state).toBe("thrown_away");
    const state = (await (await get("/v1/state")).json()) as any;
    expect(state.generation).not.toBeNull(); // the reply goes on
    // The test ends its own reply: a stream left open would be cut when the server stops after the file.
    expect((await post(`/v1/generations/${state.generation.id}/cancel`)).status).toBe(200);
    await reply.ended;
  }, 240000);
});

describe("a stopped job never loads the job model (M46 cycle 1)", () => {
  it("ensureJobModel does not call the port once the job's run was stopped (JobService-level, fake port)", async () => {
    const loads: string[] = [];
    const service = new JobService(join(base, "unit-jobs"), fakeOllama as never, () => null, join(base, "unit-wt"), () => {}, "start_at_once", {}, {
      jobModel: { ensureLoaded: async (name: string) => void loads.push(name) },
    });
    const run = new AbortController();
    (service as any).runs.set("job-1", run);
    await (service as any).ensureJobModel("job-1");
    expect(loads).toEqual([JOB_MODEL]);
    run.abort();
    await expect((service as any).ensureJobModel("job-1")).rejects.toThrow("The job was stopped.");
    expect(loads).toEqual([JOB_MODEL]);
  });
});

/**
 * A job stopped while its step is held inside its package install (Stop does not end a command the step
 * runs), so a resume or throw-away waits for that step. Returns the job id and the hold.
 */
async function stoppedInInstall(): Promise<{ id: string; hold: InstallHold }> {
  const id = await awaitingApproval();
  replies.push(goodSteps, goodPlan, addPackage);
  // FR255: the package request is allowed at once, so the hold is in place before the job runs.
  const hold = holdInstalls();
  expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
  const deadline = Date.now() + 10000;
  while (!hold.arrived) {
    if (Date.now() > deadline) throw new Error("the install never started");
    await Bun.sleep(20);
  }
  expect((await post(`/v1/jobs/${id}/stop`)).status).toBe(200);
  expect(((await (await get(`/v1/jobs/${id}`)).json()) as any).state).toBe("stopped");
  return { id, hold };
}
/**
 * A second `action` on the job is refused as already in hand: the first (sent just before) has claimed it and
 * is waiting. The pause lets the first request reach the server; if it had not, this probe would act instead and the test fails loudly.
 */
async function claimed(id: string, action: "resume" | "throw-away"): Promise<void> {
  await Bun.sleep(200);
  const res = await post(`/v1/jobs/${id}/${action}`, { confirm: true });
  expect(res.status).toBe(409);
  const body = (await res.json()) as any;
  expect(body.error).toBe("wrong_state");
  expect(body.message).toContain("already being resumed or thrown away");
}
const JOB_RUNNING = "A coding job is running — wait for it or stop it";
async function expectJobRunning(res: Response) {
  expect(res.status).toBe(409);
  const body = (await res.json()) as any;
  expect(body.error).toBe("job_running");
  expect(body.message).toBe(JOB_RUNNING);
}
const modelOps = (list: Call[]) => list.filter((c) => c.op !== "reply");
/** Runs git in `cwd`, returning its trimmed output. */
const git = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe" }).stdout.toString().trim();

describe("no reply is cut without FR6 while a resume or throw-away waits for a stopped step (M46 cycle 2)", () => {
  it("(i) resume waiting for a stopped step held in a check: chat and model load/unload are refused until the job runs; it loads the job model first", async () => {
    const { id, hold } = await stoppedInInstall();
    // The job is stopped, not running: the owner may load a model and chat.
    await ownerLoads(OTHER);
    const before = await replyInProgress(OTHER);
    before.ended.catch(() => {});
    const state = (await (await get("/v1/state")).json()) as any;
    expect((await post(`/v1/generations/${state.generation.id}/cancel`)).status).toBe(200);
    await before.ended;

    const mark = calls.length;
    replies.length = 0;
    const resuming = post(`/v1/jobs/${id}/resume`);
    resuming.catch(() => {});
    await claimed(id, "resume");
    expect(((await (await get(`/v1/jobs/${id}`)).json()) as any).state).toBe("stopped");
    await expectJobRunning(await post("/v1/chat", { model: OTHER, messages: [{ role: "user", content: "hi" }] }));
    await expectJobRunning(await post("/v1/models/unload", { confirm: true }));
    await expectJobRunning(await post("/v1/models/load", { name: JOB_MODEL, confirm: true }));
    expect(since(mark)).toEqual([]);

    hold.release();
    installHold = null;
    const res = await resuming;
    expect(res.status).toBe(200);
    expect(((await res.json()) as any).state).toBe("running");
    const job = await notRunning(id);
    expect(job.decisions.map((d: any) => d.kind)).toContain("resume");
    const after = since(mark);
    expect(after.filter((c) => c.op === "reply")).toEqual([]);
    expect(modelOps(after).slice(0, 3)).toEqual([{ op: "unload", name: OTHER }, loadOfJobModel, { op: "job_chat", model: JOB_MODEL }]);
  }, 240000);

  it("(j) throw-away waiting for a stopped step, nothing queued at first: a reply and an approval meanwhile make it need confirm_reply after the wait", async () => {
    const { id, hold } = await stoppedInInstall();
    const held = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    expect(held.worktree).not.toBeNull();
    const branchKept = () => git(held.worktree.path, "branch", "--list", held.worktree.branch) !== "";
    const queuedId = await awaitingApproval();
    await ownerLoads(OTHER);

    const throwing = post(`/v1/jobs/${id}/throw-away`, { confirm: true });
    throwing.catch(() => {});
    await claimed(id, "throw-away");
    // Nothing was queued when it was claimed, so chat is allowed; then a job is approved behind the held one.
    const reply = await replyInProgress(OTHER);
    reply.ended.catch(() => {});
    expect((await post(`/v1/jobs/${queuedId}/approve`)).status).toBe(200);
    expect(((await (await get(`/v1/jobs/${queuedId}`)).json()) as any).state).toBe("queued");
    const mark = calls.length;

    hold.release();
    installHold = null;
    await expectConfirmationRequired(await throwing);
    const still = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    expect(still.state).toBe("stopped");
    expect(existsSync(held.worktree.path)).toBe(true);
    expect(branchKept()).toBe(true);
    expect(((await (await get(`/v1/jobs/${queuedId}`)).json()) as any).state).toBe("queued");
    expect(((await (await get("/v1/state")).json()) as any).generation).not.toBeNull();
    expect(modelOps(since(mark))).toEqual([]);

    replies.length = 0;
    const res = await post(`/v1/jobs/${id}/throw-away`, { confirm: true, confirm_reply: true });
    expect(res.status).toBe(200);
    expect(((await res.json()) as any).state).toBe("thrown_away");
    expect(existsSync(held.worktree.path)).toBe(false);
    await reply.ended;
    await notRunning(queuedId);
    expect(modelOps(since(mark)).slice(0, 3)).toEqual([{ op: "unload", name: OTHER }, loadOfJobModel, { op: "job_chat", model: JOB_MODEL }]);
    expect(((await (await get("/v1/state")).json()) as any).generation).toBeNull();
  }, 240000);

  it("(k) a job approved while a throw-away deletes the worktree, during a reply begun before it, needs confirm: the reply is never cut unconfirmed", async () => {
    const { id, hold } = await stoppedInInstall();
    const held = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    const queuedId = await awaitingApproval();
    await ownerLoads(OTHER);
    // The reply begins before the throw-away; nothing is queued, so the throw-away needs no confirm_reply.
    const reply = await replyInProgress(OTHER);
    reply.ended.catch(() => {});
    const removal = holdRemovals();
    const throwing = post(`/v1/jobs/${id}/throw-away`, { confirm: true });
    throwing.catch(() => {});
    hold.release();
    installHold = null;
    const deadline = Date.now() + 120000;
    while (!removal.arrived) {
      if (Date.now() > deadline) throw new Error("the throw-away never reached the worktree removal");
      await Bun.sleep(20);
    }
    const mark = calls.length;

    // Past the throw-away's last FR6 decision, the approved job would start the moment the worktree is gone.
    await expectConfirmationRequired(await post(`/v1/jobs/${queuedId}/approve`));
    const waiting = (await (await get(`/v1/jobs/${queuedId}`)).json()) as any;
    expect(waiting.state).toBe("waiting_for_you");
    expect(waiting.waiting_for).toBe("approval");

    removal.release();
    removalHold = null;
    const res = await throwing;
    expect(res.status).toBe(200);
    expect(((await res.json()) as any).state).toBe("thrown_away");
    expect(existsSync(held.worktree.path)).toBe(false);
    expect(((await (await get("/v1/state")).json()) as any).generation).not.toBeNull();
    expect(modelOps(since(mark))).toEqual([]);

    replies.length = 0;
    expect((await post(`/v1/jobs/${queuedId}/approve`, { confirm: true })).status).toBe(200);
    await reply.ended;
    await notRunning(queuedId);
    expect(modelOps(since(mark)).slice(0, 3)).toEqual([{ op: "unload", name: OTHER }, loadOfJobModel, { op: "job_chat", model: JOB_MODEL }]);
    expect(((await (await get("/v1/state")).json()) as any).generation).toBeNull();
  }, 240000);
});
