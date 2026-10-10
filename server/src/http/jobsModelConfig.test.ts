import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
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
    expect(failure(readJobModelConfig(file))).toContain("not valid JSON object");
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
  tags: async () => ({ models: [{ name: CONFIGURED, size: 1, details: {} }, { name: JOB_MODEL, size: 2, details: {} }] }),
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
  const api = start({ ok: true, model: CONFIGURED, numCtx: CONFIGURED_CTX }, "ok");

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
