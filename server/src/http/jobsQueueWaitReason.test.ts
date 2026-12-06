import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { PINNED_OLLAMA_VERSION } from "../jobs/jobModel";

/**
 * M63zzzzzl-AC1 / FR228 (1) / AC227: a queued job that the scheduler does not start says what holds it. The job reply carries
 * `waiting_to_start_because`, and one `waiting_to_start` event with the reason is recorded on the waiting job (a second only when
 * the reason changes). A job behind a plainly running job shows the field and gets no event. A started or non-queued job has null.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-queue-wait-reason-"));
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

const MODEL = "m";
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
const question = JSON.stringify({ enough: false, questions: [{ question: "Question 1?", options: [{ label: "Yes", suggested: true }, { label: "No", suggested: false }] }] });

function gate<T>(content: T): { reply: () => Promise<T>; open: () => void } {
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

/** A fake Ollama: clarifying calls answer at once, a feature-model call takes the next feature reply, a job's step call never answers. */
function fakeOllama(extra: Record<string, unknown>, models: string[], featureReplies: Array<() => Promise<string>>, counters: { featureCalls: number }) {
  const isFeatureCall = (request: { messages?: Array<{ role: string; content: string }> }) =>
    (request.messages?.[0]?.content ?? "").startsWith("You are planning a feature");
  return {
    chat: (request: { format?: { properties?: Record<string, unknown> }; messages?: Array<{ role: string; content: string }> }) => {
      const keys = Object.keys(request.format?.properties ?? {});
      return (async function* () {
        let content: string;
        if (isFeatureCall(request)) {
          counters.featureCalls++;
          content = await (featureReplies.shift() ?? (async () => "{}"))();
        } else if (keys.includes("questions")) content = JSON.stringify({ questions: [] });
        else if (keys.includes("scenarios")) content = shout;
        else await new Promise<void>(() => {});
        yield { message: { role: "assistant", content: content! }, done: true };
      })();
    },
    tags: async () => ({ models: models.map((name) => ({ name, size: 1, details: {} })) }),
    ps: async () => ({ models: models.map((name) => ({ name })) }),
    load: async () => {},
    unload: async () => {},
    show: async () => ({ capabilities: ["completion", "tools"] }),
    ...extra,
  } as unknown as OllamaStateClient;
}

/** The calls a test makes against one server and its jobs directory. */
function client(server: ReturnType<typeof createServer>, jobsDir: string) {
  const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
  const post = (path: string, body?: unknown) =>
    fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
  const get = async (path: string) => (await (await fetch(url(path), { headers: auth })).json()) as any;
  const until = async <T>(read: () => Promise<T>, ok: (v: T) => boolean, what: string): Promise<T> => {
    const deadline = Date.now() + 30000;
    for (;;) {
      const v = await read();
      if (ok(v)) return v;
      if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}: ${JSON.stringify(v).slice(0, 300)}`);
      await Bun.sleep(20);
    }
  };
  const job = (id: string) => get(`/v1/jobs/${id}`);
  /** A job waiting for approval. */
  const proposed = async (): Promise<string> => {
    const created = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    await until(() => job(created.id), (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    return created.id;
  };
  const approve = async (id: string) => (await (await post(`/v1/jobs/${id}/approve`)).json()) as any;
  const waitingEvents = (j: any): string[] => (j.events as any[]).filter((e) => e.kind === "waiting_to_start").map((e) => e.detail);
  /**
   * A job of another project written straight into the jobs directory in `state` (the server reads the files at every look), made from
   * the record of `like`. `change` edits the same file again.
   */
  const holder = (id: string, like: string, project: string) => {
    const file = join(jobsDir, `${id}.json`);
    const record = JSON.parse(readFileSync(join(jobsDir, `${like}.json`), "utf-8"));
    return {
      id,
      set(state: string, waiting_for: string | null = null) {
        writeFileSync(file, JSON.stringify({ ...record, id, project, state, waiting_for, stage: null }, null, 2) + "\n");
      },
    };
  };
  return { post, get, until, job, proposed, approve, waitingEvents, holder };
}

describe("a queued job says what it waits behind (FR228 (1))", () => {
  const jobsDir = join(base, "jobs-f");
  const featureReplies: Array<() => Promise<string>> = [];
  const counters = { featureCalls: 0 };
  const server = createServer({
    ollama: fakeOllama({}, [MODEL], featureReplies, counters),
    researchModel: MODEL,
    port: 0,
    projects: { configFile },
    jobs: {
      scenarioReview: false,
      stepDefinitionReview: false,
      jobsDir,
      worktreesDir: join(base, "wt-f"),
      featuresDir: join(base, "features-f"),
      featureQuestions: true,
      featurePlanning: true,
      taskLimits: { featureWaitPollMs: 20 },
    },
  });
  afterAll(() => server.stop(true));
  const c = client(server, jobsDir);

  it("setup: two ready TypeScript projects", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    await createProject(configFile, { name: "feat", language: "typescript" });
  }, 480000);

  const queuedLater: string[] = [];
  let first = "";
  let holderJob: ReturnType<typeof c.holder>;
  let updatedAtAfterFirstEvent = "";
  it("AC1: the earliest queued job behind an interrupted job of another project names it, with one event", async () => {
    first = await c.proposed();
    holderJob = c.holder("holder-1", first, "other");
    holderJob.set("interrupted");
    const reply = await c.approve(first);
    expect(reply.state).toBe("queued");
    const wanted = `job ${holderJob.id} (other) is interrupted`;
    expect((await c.job(first)).waiting_to_start_because).toBe(wanted);
    expect(c.waitingEvents(await c.job(first))).toEqual([wanted]);
    // The listing carries it too.
    const listed = (await c.get("/v1/jobs")).jobs.find((j: any) => j.id === first);
    expect(listed.waiting_to_start_because).toBe(wanted);
    updatedAtAfterFirstEvent = (await c.job(first)).updated_at;
  }, 60000);

  it("AC1: the reason changing to a stopped job gives a second event, an unchanged reason gives none", async () => {
    holderJob.set("stopped");
    const second = await c.proposed();
    queuedLater.push(second);
    await c.approve(second);
    const wanted = `job ${holderJob.id} (other) is stopped`;
    const after = await c.job(first);
    expect(after.waiting_to_start_because).toBe(wanted);
    expect(c.waitingEvents(after)).toEqual([`job ${holderJob.id} (other) is interrupted`, wanted]);
    // FR228 (1) note, FR75: recording a waiting_to_start event leaves updated_at as it was.
    expect(after.updated_at).toBe(updatedAtAfterFirstEvent);
    // Another job queued behind the same holder: no new event on the earliest one, none on the later ones.
    const third = await c.proposed();
    queuedLater.push(third);
    await c.approve(third);
    expect(c.waitingEvents(await c.job(first))).toEqual([`job ${holderJob.id} (other) is interrupted`, wanted]);
    expect(c.waitingEvents(await c.job(second))).toEqual([]);
  }, 60000);

  it("AC1: behind a job of another project waiting for a package answer", async () => {
    holderJob.set("waiting_for_you", "package");
    const next = await c.proposed();
    queuedLater.push(next);
    await c.approve(next);
    const wanted = `job ${holderJob.id} (other) is waiting for a package answer`;
    const after = await c.job(first);
    expect(after.waiting_to_start_because).toBe(wanted);
    expect(c.waitingEvents(after).filter((d) => d === wanted)).toEqual([wanted]);
    expect(c.waitingEvents(after)).toHaveLength(3);
  }, 60000);

  it("AC1: a non-queued job has the field null", async () => {
    for (const id of [first, ...queuedLater]) expect((await c.post(`/v1/jobs/${id}/cancel`)).status).toBe(200);
    holderJob.set("thrown_away");
    for (const id of [first, ...queuedLater]) {
      const j = await c.job(id);
      expect(j.state).not.toBe("queued");
      expect(j.waiting_to_start_because).toBeNull();
    }
  }, 60000);

  let started = "";
  it("AC1: behind a pending feature call: the reason, one event; the job then starts and the field is null", async () => {
    const held = gate(question);
    featureReplies.push(held.reply);
    const created = await c.post("/v1/features", { project: "feat", description: "Add a shout option" });
    expect(created.status).toBe(201);
    await c.until(async () => counters.featureCalls, (n) => n === 1, "the feature question call");
    started = await c.proposed();
    expect((await c.approve(started)).state).toBe("queued");
    const wanted = "a feature model call is in progress";
    const waiting = await c.job(started);
    expect(waiting.waiting_to_start_because).toBe(wanted);
    expect(c.waitingEvents(waiting)).toEqual([wanted]);
    held.open();
    const running = await c.until(() => c.job(started), (j) => j.state === "running", "the job running");
    expect(running.waiting_to_start_because).toBeNull();
    expect(c.waitingEvents(running)).toEqual([wanted]);
  }, 60000);

  it("AC1: a job queued behind a plainly running job shows the field and gets no event", async () => {
    const behind = await c.proposed();
    const reply = await c.approve(behind);
    expect(reply.state).toBe("queued");
    const j = await c.job(behind);
    expect(j.waiting_to_start_because).toBe(`job ${started} (demo) is running`);
    expect(c.waitingEvents(j)).toEqual([]);
    expect(j.events.at(-1)).toMatchObject({ kind: "approved" });
    expect((await c.job(started)).waiting_to_start_because).toBeNull();
  }, 60000);
});

describe("a queued job behind an unfinished start check (FR77, FR228 (1))", () => {
  const jobsDir = join(base, "jobs-g");
  const versionGate = gate(PINNED_OLLAMA_VERSION);
  const CONFIGURED = { model: "job-model:test", numCtx: 12288 };
  const REVIEW = "review-model:test";
  const server = createServer({
    ollama: fakeOllama({ version: () => versionGate.reply() }, [CONFIGURED.model, REVIEW], [], { featureCalls: 0 }),
    port: 0,
    projects: { configFile },
    jobs: {
      scenarioReview: false,
      stepDefinitionReview: false,
      jobsDir,
      worktreesDir: join(base, "wt-g"),
      jobModel: { ok: true, ...CONFIGURED, reviewModel: REVIEW },
      loadJobModel: false,
    },
  });
  afterAll(() => server.stop(true));
  const c = client(server, jobsDir);

  it("AC1: the job behind the one being checked names the check, once; after the check it names the running job, with no new event", async () => {
    const one = await c.proposed();
    const two = await c.proposed();
    const gated = await c.approve(one);
    expect(gated.state).toBe("queued");
    expect((await c.approve(two)).state).toBe("queued");
    const wanted = `the start check for job ${one} has not finished`;
    const waiting = await c.job(two);
    expect(waiting.waiting_to_start_because).toBe(wanted);
    expect(c.waitingEvents(waiting)).toEqual([wanted]);
    versionGate.open();
    await c.until(() => c.job(one), (j) => j.state === "running", "the first job running");
    const after = await c.job(two);
    expect(after.state).toBe("queued");
    expect(after.waiting_to_start_because).toBe(`job ${one} (demo) is running`);
    expect(c.waitingEvents(after)).toEqual([wanted]);
    expect((await c.job(one)).waiting_to_start_because).toBeNull();
  }, 480000);
});
