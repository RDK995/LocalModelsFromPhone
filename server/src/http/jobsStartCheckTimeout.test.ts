import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { PINNED_OLLAMA_VERSION } from "../jobs/jobModel";

/**
 * M63zzzzzl-AC2 / FR228 (2) / AC227: the start check (the installed-models listing and the Ollama version verdict) has a time
 * limit. A check that never answers refuses the job (stuck, one start_refused event whose detail is the stuck reason) and the
 * queue moves on to the next job. A check that answers under the limit starts the job as before. The limit is shortened here.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-start-check-timeout-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const configFile = join(base, "projects.json");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };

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

const CONFIGURED = { model: "job-model:test", numCtx: 12288 };
const REVIEW = "review-model:test";
const LIMIT_MS = 200;
const REFUSED = "The start check did not answer within 2 minutes; the job was refused.";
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

/** The start check that hangs: only its first call never answers; every later call answers normally. */
type Check = "version" | "tags";
function world(hangFirst?: Check) {
  let hung = false;
  const hangsNow = (check: Check) => {
    if (hangFirst !== check || hung) return false;
    hung = true;
    return true;
  };
  const never = () => new Promise<never>(() => {});
  const names = [CONFIGURED.model, REVIEW];
  const fake = {
    version: () => (hangsNow("version") ? never() : Promise.resolve(PINNED_OLLAMA_VERSION)),
    chat: (request: { format?: { properties?: Record<string, unknown> } }) => {
      const keys = Object.keys(request.format?.properties ?? {});
      return (async function* () {
        let content: string;
        if (keys.includes("questions")) content = JSON.stringify({ questions: [] });
        else if (keys.includes("scenarios")) content = shout;
        else await new Promise<void>(() => {});
        yield { message: { role: "assistant", content: content! }, done: true };
      })();
    },
    tags: () => (hangsNow("tags") ? never() : Promise.resolve({ models: names.map((name) => ({ name, size: 1, details: {} })) })),
    ps: async () => ({ models: names.map((name) => ({ name })) }),
    load: async () => {},
    unload: async () => {},
    show: async () => ({ capabilities: ["completion", "tools"] }),
  } as unknown as OllamaStateClient;
  return { fake };
}

function setup(name: string, hangFirst?: Check) {
  const jobsDir = join(base, `jobs-${name}`);
  const { fake } = world(hangFirst);
  const server = createServer({
    ollama: fake,
    port: 0,
    projects: { configFile },
    jobs: {
      scenarioReview: false,
      stepDefinitionReview: false,
      jobsDir,
      worktreesDir: join(base, `wt-${name}`),
      jobModel: { ok: true, ...CONFIGURED, reviewModel: REVIEW },
      loadJobModel: false,
      taskLimits: { startCheckLimitMs: LIMIT_MS },
    },
  });
  afterAll(() => server.stop(true));
  const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
  const post = (path: string, body?: unknown) => fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
  const get = async (path: string) => (await (await fetch(url(path), { headers: auth })).json()) as any;
  const until = async <T>(read: () => Promise<T>, ok: (v: T) => boolean, what: string): Promise<T> => {
    const deadline = Date.now() + 8000;
    for (;;) {
      const v = await read();
      if (ok(v)) return v;
      if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}: ${JSON.stringify(v).slice(0, 300)}`);
      await Bun.sleep(20);
    }
  };
  const job = (id: string) => get(`/v1/jobs/${id}`);
  const proposed = async (): Promise<string> => {
    const created = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    await until(() => job(created.id), (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    return created.id;
  };
  const approve = async (id: string) => (await (await post(`/v1/jobs/${id}/approve`)).json()) as any;
  const refusals = (j: any): string[] => (j.events as any[]).filter((e) => e.kind === "start_refused").map((e) => e.detail);
  return { until, job, proposed, approve, refusals };
}

describe("the start check has a time limit (FR228 (2))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 480000);

  for (const which of ["version", "tags"] as const) {
    const title = which === "version" ? "a never-answering version gate" : "a never-answering installed-models listing";
    it(`AC2: ${title} refuses the queued job after the limit and the next queued job starts`, async () => {
      const c = setup(which, which);
      const one = await c.proposed();
      const two = await c.proposed();
      expect((await c.approve(one)).state).toBe("queued");
      expect((await c.approve(two)).state).toBe("queued");
      const stuck = await c.until(() => c.job(one), (j) => j.state === "stuck", "the first job stuck");
      expect(stuck.stuck.reason).toBe(REFUSED);
      expect(c.refusals(stuck)).toEqual([stuck.stuck.reason]);
      // The hang was one-shot, so the next queued job's check answers and the job starts.
      const after = await c.until(() => c.job(two), (j) => ["running", "waiting_for_you", "done"].includes(j.state), "the second job running");
      expect(after.state).not.toBe("stuck");
      expect(c.refusals(after)).toEqual([]);
    }, 20000);
  }

  it("AC2: a check that answers under the limit starts the job with no start_refused event", async () => {
    const c = setup("answers");
    const one = await c.proposed();
    expect((await c.approve(one)).state).toBe("queued");
    const running = await c.until(() => c.job(one), (j) => j.state === "running", "the job running");
    expect(c.refusals(running)).toEqual([]);
  }, 20000);
});
