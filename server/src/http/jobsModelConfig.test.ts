import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_MODEL, readJobModelConfig, type JobModelConfigResult } from "../jobs/jobModel";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";

/**
 * FR77 / M47-AC1: the job model and its num_ctx come from Mac config; every job model call and every
 * warm-up load uses exactly them. An unusable config refuses creating and resuming a job (409 job_model_config).
 */

const base = mkdtempSync(join(tmpdir(), "jobs-model-config-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

describe("readJobModelConfig (FR77)", () => {
  const file = join(base, "cfg.json");
  const write = (content: string) => writeFileSync(file, content);
  const failure = (r: JobModelConfigResult) => {
    expect(r.ok).toBe(false);
    return r.ok ? "" : r.reason;
  };

  it("a valid file gives the model and num_ctx", () => {
    write(JSON.stringify({ model: "test-job-model:1b", num_ctx: 8192 }));
    expect(readJobModelConfig(file)).toEqual({ ok: true, model: "test-job-model:1b", numCtx: 8192 });
  });
  it("M51y-AC3: review_model is read when it is a non-blank string, and left out of the result when the file names none", () => {
    write(JSON.stringify({ model: "m", num_ctx: 8192, review_model: " rev:1b " }));
    expect(readJobModelConfig(file)).toEqual({ ok: true, model: "m", numCtx: 8192, reviewModel: "rev:1b" });
    for (const review_model of [undefined, "", "  ", 7]) {
      write(JSON.stringify({ model: "m", num_ctx: 8192, review_model }));
      const result = readJobModelConfig(file);
      expect(result).toEqual({ ok: true, model: "m", numCtx: 8192 });
      expect(result.ok && result.reviewModel).toBeFalsy();
    }
  });
  it("a missing file names the path, model and num_ctx", () => {
    const missing = join(base, "nope.json");
    const reason = failure(readJobModelConfig(missing));
    expect(reason).toContain(missing);
    expect(reason).toContain("does not exist");
    expect(reason).toContain('"model"');
    expect(reason).toContain('"num_ctx"');
  });
  it("invalid JSON or a non-object names the path", () => {
    write("{not json");
    expect(failure(readJobModelConfig(file))).toContain(file);
    write("[1,2]");
    expect(failure(readJobModelConfig(file))).toContain("not a valid JSON object");
  });
  it("a missing, non-string or blank model names model and the path", () => {
    for (const model of [undefined, 5, "", "   "]) {
      write(JSON.stringify({ model, num_ctx: 8192 }));
      const reason = failure(readJobModelConfig(file));
      expect(reason).toContain(file);
      expect(reason).toContain('"model"');
    }
  });
  it("a missing, zero, negative or non-integer num_ctx names num_ctx and the path", () => {
    for (const num_ctx of [undefined, 0, -1, 1.5, "8192"]) {
      write(JSON.stringify({ model: "m", num_ctx }));
      const reason = failure(readJobModelConfig(file));
      expect(reason).toContain(file);
      expect(reason).toContain('"num_ctx"');
    }
  });
});

const CONFIGURED = "test-job-model:1b";
const CONFIGURED_CTX = 8192;
const REVIEW = "fake-review:latest";
const chats: any[] = [];
const loads: { name: string; num_ctx: number | undefined }[] = [];
let resident: string[] = [];
const replies: string[] = [];
const fakeOllama = {
  chat: (request: any) => {
    chats.push(request);
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true };
    })();
  },
  tags: async () => ({ models: [{ name: CONFIGURED, size: 1, details: {} }, { name: JOB_MODEL, size: 2, details: {} }, { name: REVIEW, size: 3, details: {} }] }),
  ps: async () => ({ models: resident.map((name) => ({ name })) }),
  load: async (name: string, options?: { num_ctx?: number }) => {
    loads.push({ name, num_ctx: options?.num_ctx });
    if (!resident.includes(name)) resident.push(name);
  },
  unload: async (name: string) => {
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

const configFile = join(base, "projects.json");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };

function start(jobModel: JobModelConfigResult, name: string) {
  const generations = new GenerationManager(fakeOllama);
  const server = createServer({
    ollama: fakeOllama,
    manager: generations,
    models: new ModelManager(fakeOllama, generations, { pollIntervalMs: 10, maxWaitMs: 5000 }),
    port: 0,
    projects: { configFile },
    jobs: {
      scenarioReview: false, stepDefinitionReview: false,
      jobsDir: join(base, `jobs-${name}`),
      worktreesDir: join(base, `wt-${name}`),
      loadJobModel: true,
      jobModel,
      taskLimits: { taskAttemptCap: 1, taskTurnCap: 2, installRunner: async () => ({ exit_status: 0, output: "installed", timed_out: false }) },
    },
  });
  afterAll(() => server.stop(true));
  const call = (method: string, path: string, body?: unknown) =>
    fetch(`http://127.0.0.1:${server.port}${path}`, { method, headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
  return { post: (p: string, b?: unknown) => call("POST", p, b), get: (p: string) => call("GET", p) };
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

describe("every job model call uses the configured model and num_ctx (FR77, M47-AC1)", () => {
  const api = start({ ok: true, model: CONFIGURED, numCtx: CONFIGURED_CTX, reviewModel: REVIEW }, "ok");

  async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
    const deadline = Date.now() + 120000;
    for (;;) {
      const job = (await (await api.get(`/v1/jobs/${id}`)).json()) as any;
      if (ok(job)) return job;
      if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}`);
      await Bun.sleep(50);
    }
  }

  it("proposal, step definitions, plan and worker calls all carry the configured model and num_ctx", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    replies.length = 0;
    replies.push(JSON.stringify({ questions: [] }), shout, goodSteps, goodPlan);
    const created = await api.post("/v1/jobs", { project: "demo", request: "shout at people" });
    expect(created.status).toBe(201);
    const job = (await created.json()) as any;
    await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    expect((await api.post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
    const done = await waitUntil(job.id, (j) => j.state !== "running" && j.state !== "queued", "not running");

    expect(chats.length).toBeGreaterThanOrEqual(5);
    for (const request of chats) {
      expect(request.model).toBe(CONFIGURED);
      expect(request.options.num_ctx).toBe(CONFIGURED_CTX);
      expect(Object.keys(request.options).filter((k) => k !== "num_ctx" && k !== "num_predict")).toEqual([]);
    }
    expect(chats.some((r) => r.options.num_predict !== undefined)).toBe(true); // a worker turn was made
    expect(loads.length).toBeGreaterThan(0);
    for (const load of loads) expect(load).toEqual({ name: CONFIGURED, num_ctx: CONFIGURED_CTX });
    for (const call of done.model_calls) expect(call.model).toBe(CONFIGURED);
  }, 240000);
});

describe("an unusable job model config refuses creating and resuming a job (FR77)", () => {
  const reason = (r: JobModelConfigResult) => (r.ok ? "" : r.reason);
  const bad = readJobModelConfig(join(base, "missing-job-model.json"));
  const api = start(bad, "bad");

  it("creating a job is 409 job_model_config with the reason; resuming too; GET lists still work", async () => {
    expect(bad.ok).toBe(false);
    const created = await api.post("/v1/jobs", { project: "demo", request: "shout at people" });
    expect(created.status).toBe(409);
    const body = (await created.json()) as any;
    expect(body.error).toBe("job_model_config");
    expect(body.message).toContain(reason(bad));
    const resumed = await api.post("/v1/jobs/whatever/resume");
    expect(resumed.status).toBe(409);
    expect(((await resumed.json()) as any).error).toBe("job_model_config");
    expect((await api.get("/v1/jobs")).status).toBe(200);
    expect((await api.get("/v1/projects")).status).toBe(200);
  });
});

describe("an unusable job model config refuses every job model call, after a restart too (FR77, M47 cycle-1 F1)", () => {
  // Its own fake Ollama: a chat can be held open, so job A stays "running" across the restart.
  const seen: { chats: any[]; loads: string[] } = { chats: [], loads: [] };
  const queue: string[] = [];
  let holdNext = false;
  let heldArrived: () => void = () => {};
  const arrived = new Promise<void>((resolve) => (heldArrived = resolve));
  let present: string[] = [];
  const holdingOllama = {
    chat: (request: any) => {
      seen.chats.push(request);
      const hold = holdNext;
      const content = queue.shift() ?? "{}";
      return (async function* () {
        if (hold) {
          heldArrived();
          await new Promise(() => {}); // never answers: the server is restarted under it
        }
        yield { message: { role: "assistant", content }, done: true };
      })();
    },
    tags: async () => ({ models: [{ name: CONFIGURED, size: 1, details: {} }, { name: JOB_MODEL, size: 2, details: {} }, { name: REVIEW, size: 3, details: {} }] }),
    ps: async () => ({ models: present.map((name) => ({ name })) }),
    load: async (name: string) => {
      seen.loads.push(name);
      if (!present.includes(name)) present.push(name);
    },
    unload: async (name: string) => {
      present = present.filter((n) => n !== name);
    },
    show: async () => ({ capabilities: ["completion"] }),
  } as unknown as OllamaStateClient;

  const jobsDir = join(base, "jobs-restart");
  const worktreesDir = join(base, "wt-restart");
  function boot(jobModel: JobModelConfigResult) {
    const generations = new GenerationManager(holdingOllama);
    const server = createServer({
      ollama: holdingOllama,
      manager: generations,
      models: new ModelManager(holdingOllama, generations, { pollIntervalMs: 10, maxWaitMs: 5000 }),
      port: 0,
      projects: { configFile },
      jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, loadJobModel: true, jobModel },
    });
    const call = (method: string, path: string, body?: unknown) =>
      fetch(`http://127.0.0.1:${server.port}${path}`, { method, headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
    const get = async (id: string) => (await (await call("GET", `/v1/jobs/${id}`)).json()) as any;
    const waitUntil = async (id: string, ok: (job: any) => boolean, what: string) => {
      const deadline = Date.now() + 60000;
      for (;;) {
        const job = await get(id);
        if (ok(job)) return job;
        if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}`);
        await Bun.sleep(25);
      }
    };
    return { server, post: (p: string, b?: unknown) => call("POST", p, b), get, waitUntil };
  }

  const bad = readJobModelConfig(join(base, "missing-job-model-restart.json"));
  const badReason = bad.ok ? "" : bad.reason;
  let after: ReturnType<typeof boot>;
  const ids: { a: string; b: string; c: string } = { a: "", b: "", c: "" };
  let chatsBeforeRestart = 0;
  let loadsBeforeRestart = 0;
  afterAll(() => after?.server.stop(true));

  it("setup under a good config: A running (its model call held), B queued behind it, C waiting for approval; then a restart with an unusable config", async () => {
    expect(bad.ok).toBe(false);
    if (!readProjectsConfigSafe().some((p: any) => p.name === "demo")) {
      writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
      await createProject(configFile, { name: "demo", language: "typescript" });
    }
    const before = boot({ ok: true, model: CONFIGURED, numCtx: CONFIGURED_CTX, reviewModel: REVIEW });
    for (const key of ["a", "b", "c"] as const) {
      queue.push(JSON.stringify({ questions: [] }), shout);
      const created = await before.post("/v1/jobs", { project: "demo", request: `shout at people (${key})` });
      expect(created.status).toBe(201);
      ids[key] = ((await created.json()) as any).id;
      await before.waitUntil(ids[key], (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    }
    holdNext = true;
    expect((await before.post(`/v1/jobs/${ids.a}/approve`)).status).toBe(200);
    await arrived;
    expect((await before.get(ids.a)).state).toBe("running");
    expect(((await (await before.post(`/v1/jobs/${ids.b}/approve`)).json()) as any).state).toBe("queued");
    before.server.stop(true);

    chatsBeforeRestart = seen.chats.length;
    loadsBeforeRestart = seen.loads.length;
    after = boot(bad);
    await Bun.sleep(200);
    // start-up recovery makes no model call and no model load
    expect(seen.chats.length).toBe(chatsBeforeRestart);
    expect(seen.loads.length).toBe(loadsBeforeRestart);
    expect((await after.get(ids.a)).state).toBe("interrupted");
    expect((await after.get(ids.b)).state).toBe("queued");
    expect((await after.get(ids.c)).waiting_for).toBe("approval");
  }, 120000);

  it("each route that would lead to a job model call is 409 job_model_config with the reason, makes no model call and changes nothing", async () => {
    const c = ids.c;
    const before = JSON.stringify(await after.get(c));
    // C waits for approval, so approve and reject reach the guard from their real state; the others are checked on
    // C too (the guard comes before any state check, so this is the cheapest state that reaches it).
    const routes: [string, unknown][] = [
      [`/v1/jobs/${c}/approve`, { confirm: true }],
      [`/v1/jobs/${c}/reject`, { note: "make it louder" }],
      ["/v1/jobs/run-queue", { confirm: true }],
      [`/v1/jobs/${c}/answers`, { answers: [] }],
      [`/v1/jobs/${c}/send-back`, { note: "again", confirm: true }],
      [`/v1/jobs/${c}/task-question`, { choice: 0, confirm: true }],
      [`/v1/jobs/${c}/package/allow`, { confirm: true }],
      [`/v1/jobs/${c}/package/refuse`, { confirm: true }],
    ];
    for (const [path, body] of routes) {
      const res = await after.post(path, body);
      const json = (await res.json()) as any;
      expect({ path, status: res.status, error: json.error }).toEqual({ path, status: 409, error: "job_model_config" });
      expect(json.reason).toBe(badReason);
    }
    await Bun.sleep(100);
    expect(seen.chats.length).toBe(chatsBeforeRestart);
    expect(seen.loads.length).toBe(loadsBeforeRestart);
    expect(JSON.stringify(await after.get(c))).toBe(before);
    expect((await after.get(ids.b)).state).toBe("queued");
  });

  it("throwing the interrupted job away lets the scheduler reach the queued job, which is refused with the reason and makes no model call", async () => {
    const thrown = await after.post(`/v1/jobs/${ids.a}/throw-away`, { confirm: true });
    expect(thrown.status).toBe(200);
    const b = await after.waitUntil(ids.b, (j) => j.state !== "queued", "B refused");
    expect(b.state).toBe("stuck");
    expect(b.stuck.reason).toBe(badReason);
    expect(b.events.filter((e: any) => e.kind === "start_refused").map((e: any) => e.detail)).toEqual([badReason]);
    await Bun.sleep(100);
    expect(seen.chats.length).toBe(chatsBeforeRestart);
    expect(seen.loads.length).toBe(loadsBeforeRestart);
    expect((await after.get(ids.b)).state).toBe("stuck");
    expect((await after.get(ids.c)).waiting_for).toBe("approval");
  });
});

function readProjectsConfigSafe(): any[] {
  try {
    return JSON.parse(readFileSync(configFile, "utf8")).projects ?? [];
  } catch {
    return [];
  }
}

describe("M51y-AC3: a job needs a named, installed review model (FR82)", () => {
  const noReview = start({ ok: true, model: CONFIGURED, numCtx: CONFIGURED_CTX }, "no-review");
  const uninstalled = start({ ok: true, model: CONFIGURED, numCtx: CONFIGURED_CTX, reviewModel: "missing-review:1b" }, "uninstalled-review");
  async function refusedJob(api: ReturnType<typeof start>): Promise<any> {
    replies.length = 0;
    replies.push(JSON.stringify({ questions: [] }), shout);
    const created = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    const get = async () => (await (await api.get(`/v1/jobs/${created.id}`)).json()) as any;
    for (let job = await get(); ; job = await get()) {
      if (job.state === "waiting_for_you" && job.waiting_for === "approval") break;
      await Bun.sleep(25);
    }
    expect((await api.post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);
    for (let job = await get(); ; job = await get()) {
      if (job.state !== "queued" && job.state !== "running") return job;
      await Bun.sleep(25);
    }
  }

  it("M51y-AC3: a config that names no review model: the job is stuck, with the reason in its record", async () => {
    const job = await refusedJob(noReview);
    expect(job.state).toBe("stuck");
    expect(job.stuck.reason).toContain("no review model");
    expect(job.events.at(-1)).toMatchObject({ kind: "start_refused", detail: job.stuck.reason });
  }, 60000);

  it("M51y-AC3: a review model Ollama does not have: the job is stuck, naming it", async () => {
    const job = await refusedJob(uninstalled);
    expect(job.state).toBe("stuck");
    expect(job.stuck.reason).toContain("missing-review:1b");
    expect(job.stuck.reason).toContain("not installed");
  }, 60000);
});
