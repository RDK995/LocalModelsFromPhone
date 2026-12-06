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
const REVIEW = "review-model:test";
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
/** M51y: how the fake Ollama treats the review model: named in the config or not, installed or not, and how many of its first decisions are invalid. */
type ReviewSetup = { named?: boolean; installed?: boolean; invalid?: number };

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
function world(version: () => Promise<string>, invalidDecisions = 0, hold?: Promise<void>, loadJobModel = false, review: ReviewSetup = {}) {
  let readVersion = version;
  /** Models Ollama reports as loaded; a test adds a chat model to it. */
  const resident: string[] = [];
  const chats: Chat[] = [];
  /** M51y: decision requests sent to the review model (kept apart from `chats`, which are the job model's). */
  const reviewChats: Chat[] = [];
  let reviewDecisions = 0;
  /** Every load and decision request in the order Ollama saw them. */
  const order: string[] = [];
  const replies: string[] = [];
  let decisions = 0;
  /** The first `failing` decision requests fail in transport (no answer at all); 0 is healthy. */
  let failing = 0;
  const setFailing = (n: number) => {
    failing = n;
    decisions = 0;
  };
  /** The test upgrades Ollama: the next version read answers `v`, and the next decisions start counting again. */
  const setVersion = (v: string, invalid: number) => {
    readVersion = async () => v;
    invalidDecisions = invalid;
    decisions = 0;
  };
  const schema = JSON.stringify(DECISION_SCHEMA);
  const fake = {
    version: () => readVersion(),
    chat: (request: { model: string; format?: unknown; think?: boolean; options?: Record<string, unknown> }, signal?: AbortSignal) => {
      const isDecision = request.format !== undefined && JSON.stringify(request.format) === schema;
      if (isDecision && request.model === REVIEW) {
        reviewChats.push({ kind: "decision", model: request.model, num_ctx: request.options?.num_ctx, think: request.think, temperature: request.options?.temperature });
        reviewDecisions += 1;
        const content = reviewDecisions <= (review.invalid ?? 0) ? "this is not JSON" : VALID_DECISION;
        return (async function* () {
          yield { message: { role: "assistant", content }, done: true };
        })();
      }
      chats.push({ kind: isDecision ? "decision" : "job", model: request.model, num_ctx: request.options?.num_ctx, think: request.think, temperature: request.options?.temperature });
      if (isDecision) {
        decisions += 1;
        order.push("decision");
        if (decisions <= failing) throw new Error("connection reset");
        const content = decisions <= invalidDecisions ? "this is not JSON" : VALID_DECISION;
        return (async function* () {
          if (hold) await hold;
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
    tags: async () => ({ models: [{ name: CONFIGURED.model, size: 1, details: {} }, ...(review.installed === false ? [] : [{ name: REVIEW, size: 2, details: {} }])] }),
    ps: async () => ({ models: resident.map((name) => ({ name })) }),
    load: async (name: string, options?: { num_ctx?: number }) => {
      order.push(`load ${name} ${options?.num_ctx}`);
      if (!resident.includes(name)) resident.push(name);
    },
    unload: async (name: string) => {
      resident.splice(0, resident.length, ...resident.filter((n) => n !== name));
    },
    show: async () => ({ capabilities: ["completion"] }),
  } as unknown as OllamaStateClient;
  const dir = mkdtempSync(join(base, "world-"));
  const server = createServer({
    ollama: fake,
    port: 0,
    projects: { configFile },
    jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(dir, "jobs"), worktreesDir: join(dir, "wt"), jobModel: { ok: true, ...CONFIGURED, ...(review.named === false ? {} : { reviewModel: REVIEW }) }, loadJobModel },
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
  return { chats, reviewChats, order, resident, setVersion, setFailing, post, get, waitUntil, awaitingApproval, close };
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

  it("decision calls that get no answer: the job is refused saying the model could not be reached, the refusal is not kept, and the next job runs the check again", async () => {
    const w = world(async () => "0.33.0");
    w.setFailing(3);
    const first = await w.awaitingApproval();
    const second = await w.awaitingApproval();
    const mark = w.chats.length;
    expect((await w.post(`/v1/jobs/${first}/approve`)).status).toBe(200);
    const refused = await w.waitUntil(first, (j) => j.state !== "queued", "refused");
    expect(refused.state).toBe("stuck");
    const reason: string = refused.stuck.reason;
    expect(reason).toContain("could not reach");
    expect(reason).toContain("3 of 100");
    expect(reason).not.toContain("valid JSON");
    expect(w.chats.slice(mark).filter((c) => c.kind === "decision").length).toBe(100);

    // The model answers again: the check runs again and passes.
    w.setFailing(0);
    const mark2 = w.chats.length;
    expect((await w.post(`/v1/jobs/${second}/approve`)).status).toBe(200);
    await w.waitUntil(second, (j) => j.state === "running" && w.chats.slice(mark2).some((c) => c.kind === "job"), "running with its first model call");
    expect(w.chats.slice(mark2).filter((c) => c.kind === "decision").length).toBe(100);
    await w.close([second]);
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

describe("the version check holds Ollama like a running job (FR77, FR73, FR6)", () => {
  it("while the decisions are held, chat and model load are refused with job_running; after a failing check chat is allowed again", async () => {
    let release!: () => void;
    const hold = new Promise<void>((resolve) => (release = resolve));
    const w = world(async () => "0.33.0", 6, hold);
    const id = await w.awaitingApproval();
    expect((await w.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    await w.waitUntil(id, () => w.chats.some((c) => c.kind === "decision"), "its first decision request");
    w.resident.push("other:1b");
    const chat = await w.post("/v1/chat", { model: "other:1b", messages: [{ role: "user", content: "hi" }] });
    expect(chat.status).toBe(409);
    expect(((await chat.json()) as any).error).toBe("job_running");
    const load = await w.post("/v1/models/load", { name: "other:1b" });
    expect(load.status).toBe(409);
    expect(((await load.json()) as any).error).toBe("job_running");
    release();
    const refused = await w.waitUntil(id, (j) => j.state === "stuck", "refused");
    expect(refused.stuck.reason).toContain("94 of 100");
    const after = await w.post("/v1/chat", { model: "other:1b", messages: [{ role: "user", content: "hi" }] });
    const body: any = after.status === 409 ? await after.json() : {};
    expect(body.error).not.toBe("job_running");
    await w.close();
  }, 120000);

  it("on another version the job model is loaded at the configured num_ctx before the first decision; on the pinned version no decision is sent", async () => {
    const other = world(async () => "0.33.0", 0, undefined, true);
    const id = await other.awaitingApproval();
    expect((await other.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    await other.waitUntil(id, () => other.order.filter((o) => o === "decision").length === 100, "100 decisions");
    const firstDecision = other.order.indexOf("decision");
    const firstLoad = other.order.indexOf(`load ${CONFIGURED.model} ${CONFIGURED.numCtx}`);
    expect(firstLoad).toBeGreaterThanOrEqual(0);
    expect(firstLoad).toBeLessThan(firstDecision);
    await other.close([id]);

    const pinned = world(async () => "0.32.14");
    const pid = await pinned.awaitingApproval();
    expect((await pinned.post(`/v1/jobs/${pid}/approve`)).status).toBe(200);
    await pinned.waitUntil(pid, (j) => j.state === "running", "running");
    expect(pinned.order).not.toContain("decision");
    await pinned.close([pid]);
  }, 120000);

  it("a stopped job whose resume meets a failing check stays stopped, shows start_refused, and nothing is running", async () => {
    const w = world(async () => "0.32.14");
    const id = await w.awaitingApproval();
    expect((await w.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    await w.waitUntil(id, (j) => j.state === "running", "running");
    expect((await w.post(`/v1/jobs/${id}/stop`)).status).toBe(200);
    await w.waitUntil(id, (j) => j.state === "stopped", "stopped");
    await Bun.sleep(200);
    // Ollama is upgraded; the next check finds 94 valid decisions.
    w.setVersion("0.33.0", 6);
    w.resident.push("other:1b");
    const res = await w.post(`/v1/jobs/${id}/resume`, { confirm: true });
    expect(res.status).toBe(200);
    const job = await w.get(`/v1/jobs/${id}`);
    expect(job.state).toBe("stopped");
    const refusal = job.events.at(-1);
    expect(refusal.kind).toBe("start_refused");
    expect(refusal.detail).toContain("94 of 100");
    expect(await anyRunning(w)).toBe(false);
    const after = await w.post("/v1/chat", { model: "other:1b", messages: [{ role: "user", content: "hi" }] });
    const body: any = after.status === 409 ? await after.json() : {};
    expect(body.error).not.toBe("job_running");
    await w.close();
  }, 120000);
});

describe("the review model is checked too (FR82, FR77 amended, M51y-AC3)", () => {
  it("M51y-AC3: the config names no review model: the job does not start, the record and the API show why, and no model call is made", async () => {
    const w = world(async () => "0.32.14", 0, undefined, false, { named: false });
    const id = await w.awaitingApproval();
    const mark = w.chats.length;
    expect((await w.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const refused = await w.waitUntil(id, (j) => j.state !== "queued", "refused");
    expect(refused.state).toBe("stuck");
    expect(refused.stuck.reason).toContain("no review model");
    expect(refused.events.at(-1).kind).toBe("start_refused");
    expect(refused.events.at(-1).detail).toBe(refused.stuck.reason);
    const listed = ((await w.get("/v1/jobs")).jobs as any[]).find((j) => j.id === id);
    expect(listed.stuck.reason).toBe(refused.stuck.reason);
    expect(w.chats.slice(mark)).toEqual([]);
    await w.close();
  }, 120000);

  it("M51y-AC3: the named review model is not installed in Ollama: the job does not start and the reason names the review model", async () => {
    const w = world(async () => "0.32.14", 0, undefined, false, { installed: false });
    const id = await w.awaitingApproval();
    const mark = w.chats.length;
    expect((await w.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const refused = await w.waitUntil(id, (j) => j.state !== "queued", "refused");
    expect(refused.state).toBe("stuck");
    expect(refused.stuck.reason).toContain(REVIEW);
    expect(refused.stuck.reason).toContain("not installed");
    expect(refused.events.at(-1).kind).toBe("start_refused");
    expect(w.chats.slice(mark)).toEqual([]);
    await w.close();
  }, 120000);

  it("M51y-AC3: another Ollama version, review model 95 of 100 valid: 100 decisions on the review model at the job's num_ctx with thinking off, then the job model is the one loaded for the job's first call", async () => {
    const w = world(async () => "0.33.0", 0, undefined, true, { invalid: 5 });
    const id = await w.awaitingApproval();
    expect((await w.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await w.waitUntil(id, (j) => j.state === "running" && w.chats.some((c) => c.kind === "job"), "running with its first model call");
    expect(job.stuck).toBeNull();
    expect(w.reviewChats.length).toBe(100);
    for (const d of w.reviewChats) expect(d).toEqual({ kind: "decision", model: REVIEW, num_ctx: CONFIGURED.numCtx, think: false, temperature: 0 });
    expect(w.chats.filter((c) => c.kind === "decision").length).toBe(100);
    const loads = w.order.filter((o) => o.startsWith("load "));
    expect(loads[loads.length - 1]).toBe(`load ${CONFIGURED.model} ${CONFIGURED.numCtx}`);
    expect(w.resident[w.resident.length - 1]).toBe(CONFIGURED.model);
    await w.close([id]);
  }, 120000);

  it("M51y-AC3: another Ollama version, review model 94 of 100 valid: the job does not start; the reason names the review model and 94 of 100", async () => {
    const w = world(async () => "0.33.0", 0, undefined, false, { invalid: 6 });
    const id = await w.awaitingApproval();
    const mark = w.chats.length;
    expect((await w.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const refused = await w.waitUntil(id, (j) => j.state !== "queued", "refused");
    expect(refused.state).toBe("stuck");
    expect(refused.stuck.reason).toContain(REVIEW);
    expect(refused.stuck.reason).toContain("94 of 100");
    expect(refused.stuck.reason).toContain("0.33.0");
    expect(refused.events.at(-1).detail).toBe(refused.stuck.reason);
    expect(w.reviewChats.length).toBe(100);
    expect(w.chats.slice(mark).filter((c) => c.kind === "job")).toEqual([]);
    await w.close();
  }, 120000);

  it("M51y-AC3: the pinned Ollama version: no decision is sent to the review model", async () => {
    const w = world(async () => "0.32.14");
    const id = await w.awaitingApproval();
    expect((await w.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    await w.waitUntil(id, (j) => j.state === "running", "running");
    expect(w.reviewChats).toEqual([]);
    await w.close([id]);
  }, 120000);
});
