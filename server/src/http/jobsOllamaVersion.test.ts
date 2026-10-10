import { describe, it, expect, afterAll, beforeAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { PINNED_OLLAMA_VERSION } from "../jobs/jobModel";
import { DECISION_SCHEMA } from "../jobs/jsonValidity";

/**
 * FR77 / M47-AC2 / M47-AC3 (pinned-version half): before a job starts the server reads Ollama's version. The
 * pinned version (the one the timing study used) lets the job start with no extra model call. Any other version
 * first re-runs FR62's JSON-validity check (measurement 4): 100 decisions on the configured job model and num_ctx;
 * fewer than 95 valid refuses jobs, with the reason, until the server restarts.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-ollama-version-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const CONFIGURED = { model: "job-model:test", numCtx: 12288 };
const configFile = join(base, "projects.json");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };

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

type Chat = { kind: "decision" | "job"; model: string; num_ctx: unknown; think: unknown; temperature: unknown };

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
const VALID_DECISION = JSON.stringify({ action: "finish", summary: "done" });

/**
 * A server over a scripted fake Ollama. `version` answers version() (a function that throws makes it fail);
 * the first `invalidDecisions` decision requests get an invalid reply, the rest a valid one. Clarifying calls
 * take the scripted replies; once they run out a job call streams until it is stopped, so a started job stays "running".
 */
function world(version: () => Promise<string>, invalidDecisions = 0) {
  const chats: Chat[] = [];
  const replies: string[] = [];
  let decisions = 0;
  const schema = JSON.stringify(DECISION_SCHEMA);
  const fake = {
    version,
    chat: (request: { model: string; format?: unknown; think?: boolean; options?: Record<string, unknown> }, signal?: AbortSignal) => {
      const isDecision = request.format !== undefined && JSON.stringify(request.format) === schema;
      chats.push({ kind: isDecision ? "decision" : "job", model: request.model, num_ctx: request.options?.num_ctx, think: request.think, temperature: request.options?.temperature });
      if (isDecision) {
        decisions += 1;
        const content = decisions <= invalidDecisions ? "this is not JSON" : VALID_DECISION;
        return (async function* () {
          yield { message: { role: "assistant", content }, done: true };
        })();
      }
      const scripted = replies.shift();
      return (async function* () {
        if (scripted !== undefined) {
          yield { message: { role: "assistant", content: scripted }, done: true };
          return;
        }
        await new Promise<void>((resolve) => {
          if (signal?.aborted) return resolve();
          signal?.addEventListener("abort", () => resolve());
        });
        throw new Error("aborted");
      })();
    },
    tags: async () => ({ models: [] }),
    ps: async () => ({ models: [] }),
    load: async () => {},
    unload: async () => {},
    show: async () => ({ capabilities: ["completion"] }),
  } as unknown as OllamaStateClient;
  const dir = mkdtempSync(join(base, "world-"));
  const server = createServer({
    ollama: fake,
    port: 0,
    projects: { configFile },
    jobs: { jobsDir: join(dir, "jobs"), worktreesDir: join(dir, "wt"), jobModel: { ok: true, ...CONFIGURED } },
  });
  const url = `http://127.0.0.1:${server.port}`;
  const post = (path: string, body?: unknown) =>
    fetch(`${url}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
  const get = async (path: string): Promise<any> => (await fetch(`${url}${path}`, { headers: auth })).json();
  const waitUntil = async (id: string, ok: (job: any) => boolean, what: string): Promise<any> => {
    const deadline = Date.now() + 60000;
    for (;;) {
      const job = await get(`/v1/jobs/${id}`);
      if (ok(job)) return job;
      if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify(job.events.slice(-3))}`);
      await Bun.sleep(20);
    }
  };
  /** A job waiting for approval of its proposal (its clarifying calls are scripted). */
  const awaitingApproval = async (): Promise<string> => {
    replies.push(JSON.stringify({ questions: [] }), shout);
    const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    return job.id;
  };
  /** Stops a running job and waits until its step has settled, then stops the server. */
  const close = async (running: string[] = []) => {
    for (const id of running) {
      expect((await post(`/v1/jobs/${id}/stop`)).status).toBe(200);
    }
    await Bun.sleep(100);
    server.stop(true);
  };
  return { chats, post, get, waitUntil, awaitingApproval, close };
}

const anyRunning = async (w: ReturnType<typeof world>) => ((await w.get("/v1/jobs")).jobs as any[]).some((j) => j.state === "running");

beforeAll(async () => {
  writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
  await createProject(configFile, { name: "demo", language: "typescript" });
}, 240000);

describe("the pinned Ollama version (FR77)", () => {
  it("is the version the timing study used, 0.32.14", () => {
    expect(PINNED_OLLAMA_VERSION).toBe("0.32.14");
  });
});

describe("a changed Ollama version re-runs the JSON-validity check before a job starts (FR77, M47-AC2)", () => {
  it("Ollama at the pinned version: the job starts and no decision request is ever sent", async () => {
    const w = world(async () => "0.32.14");
    const id = await w.awaitingApproval();
    const mark = w.chats.length;
    expect((await w.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    await w.waitUntil(id, (j) => j.state === "running", "running");
    await w.waitUntil(id, () => w.chats.length > mark, "its first model call");
    expect(w.chats.filter((c) => c.kind === "decision")).toEqual([]);
    expect(w.chats.slice(mark)[0]).toMatchObject({ kind: "job", model: CONFIGURED.model });
    await w.close([id]);
  }, 120000);

  it("another version and 95 of 100 valid: exactly 100 decisions on the configured model and num_ctx, all before the job's own first call; the job starts", async () => {
    const w = world(async () => "0.33.0", 5);
    const id = await w.awaitingApproval();
    const mark = w.chats.length;
    expect((await w.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await w.waitUntil(id, (j) => j.state === "running" && w.chats.slice(mark).some((c) => c.kind === "job"), "running with its first model call");
    expect(job.stuck).toBeNull();
    const after = w.chats.slice(mark);
    const decisions = after.filter((c) => c.kind === "decision");
    expect(decisions.length).toBe(100);
    for (const d of decisions) expect(d).toEqual({ kind: "decision", model: CONFIGURED.model, num_ctx: CONFIGURED.numCtx, think: false, temperature: 0 });
    const firstJobCall = after.findIndex((c) => c.kind === "job");
    expect(firstJobCall).toBe(100);
    expect(after[firstJobCall].model).toBe(CONFIGURED.model);
    await w.close([id]);
  }, 120000);

  it("another version and 94 of 100 valid: the job does not start and shows why; a second job is refused without another check", async () => {
    const w = world(async () => "0.33.0", 6);
    const first = await w.awaitingApproval();
    const second = await w.awaitingApproval();
    const mark = w.chats.length;
    expect((await w.post(`/v1/jobs/${first}/approve`)).status).toBe(200);
    const refused = await w.waitUntil(first, (j) => j.state !== "queued", "refused");
    expect(refused.state).toBe("stuck");
    const reason: string = refused.stuck.reason;
    expect(reason).toContain("0.33.0");
    expect(reason).toContain("0.32.14");
    expect(reason).toContain("94 of 100");
    expect(refused.events.at(-1).detail).toBe(reason);
    expect(w.chats.slice(mark).filter((c) => c.kind === "decision").length).toBe(100);
    expect(w.chats.slice(mark).filter((c) => c.kind === "job")).toEqual([]);
    expect(await anyRunning(w)).toBe(false);

    expect((await w.post(`/v1/jobs/${second}/approve`)).status).toBe(200);
    const alsoRefused = await w.waitUntil(second, (j) => j.state !== "queued", "refused");
    expect(alsoRefused.state).toBe("stuck");
    expect(alsoRefused.stuck.reason).toBe(reason);
    // The list shows the reason too.
    const listed = ((await w.get("/v1/jobs")).jobs as any[]).find((j) => j.id === second);
    expect(listed.stuck.reason).toBe(reason);
    await Bun.sleep(100);
    expect(w.chats.slice(mark).filter((c) => c.kind === "decision").length).toBe(100);
    expect(w.chats.slice(mark).filter((c) => c.kind === "job")).toEqual([]);
    expect(await anyRunning(w)).toBe(false);

    // A refused job can still be thrown away.
    const thrown = await w.post(`/v1/jobs/${first}/throw-away`, { confirm: true });
    expect(thrown.status).toBe(200);
    expect(((await thrown.json()) as any).state).toBe("thrown_away");
    await w.close();
  }, 120000);

  it("Ollama's version cannot be read: the job is refused with a reason saying so, and makes no model call", async () => {
    const w = world(async () => {
      throw new Error("connection refused");
    });
    const id = await w.awaitingApproval();
    const mark = w.chats.length;
    expect((await w.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const refused = await w.waitUntil(id, (j) => j.state !== "queued", "refused");
    expect(refused.state).toBe("stuck");
    expect(refused.stuck.reason).toContain("Ollama version could not be read");
    expect(w.chats.slice(mark)).toEqual([]);
    expect(await anyRunning(w)).toBe(false);
    await w.close();
  }, 120000);
});
