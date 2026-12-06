import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * FR73 / M46-AC1: while a job is "running", chat (plain, web, deep research) and model load/unload are
 * refused with 409 job_running; while a job only waits for the owner, they behave as without a job.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-chat-waits-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const MESSAGE = "A coding job is running — wait for it or stop it";
const MODEL = "m";

/** Job-planning calls (they carry a `format`) take the next scripted reply; reply streams (no format) answer "ok". */
let resident = true;
const replies: Array<string | (() => Promise<string>)> = [];
const fakeOllama = {
  chat: (request: { format?: unknown }) => {
    const next = request.format ? replies.shift() : "ok";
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
const server = createServer({
  ollama: fakeOllama,
  researchModel: MODEL,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir: join(base, "wt") },
});
afterAll(() => server.stop(true));
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 60000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${what}`);
    await Bun.sleep(50);
  }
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
/** Drains a reply stream so the generation finishes and the next request is not "in flight". */
async function expectStreams(res: Response) {
  expect(res.status).toBe(200);
  await res.text();
}

let release: () => void = () => {};
const held = new Promise<void>((resolve) => (release = resolve));

describe("chat and model load/unload while a job runs (M46-AC1)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("without a job the same requests get past the job check", async () => {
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
  });

  let jobId = "";
  it("a job waiting for approval does not block them", async () => {
    replies.push(JSON.stringify({ questions: [] }), shout);
    const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    jobId = job.id;
    await waitUntil(jobId, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    await expectStreams(await post("/v1/chat", chatBodies.plain));
    expect((await post("/v1/models/load", { name: MODEL, confirm: true })).status).toBe(202);
    await Bun.sleep(100);
  });

  it("a running job refuses chat, web, deep research, load and unload with job_running", async () => {
    replies.push(async () => {
      await held;
      return "{}";
    });
    expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
    await waitUntil(jobId, (j) => j.state === "running", "running");

    await expectRefused(await post("/v1/chat", chatBodies.plain));
    await expectRefused(await post("/v1/chat", chatBodies.web));
    await expectRefused(await post("/v1/chat", chatBodies.deep));
    await expectRefused(await post("/v1/models/load", { name: MODEL }));
    await expectRefused(await post("/v1/models/unload", { confirm: true }));
  }, 60000);

  it("release the held job", async () => {
    release();
    await waitUntil(jobId, (j) => j.state !== "running", "not running");
    await expectStreams(await post("/v1/chat", chatBodies.plain));
  }, 60000);
});
