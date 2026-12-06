import { describe, it, expect, afterAll, afterEach } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { FeatureStore } from "../jobs/featureStore";
import { createProject } from "../jobs/createProject";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";
import { JobService } from "../jobs/jobs";

/**
 * M63zzzzzzza-T3 / FR263 (6): a failure from starting a getting_ready feature job (after its record exists) still pauses the feature at
 * make_job, and the getting_ready job ends stuck with that reason; the feature's Try again then makes a new getting_ready try. The
 * rewrite reply is held back by a chat wrapper until the test releases it. A scripted fake Ollama, the starter-kit project, the real
 * feature routes; the start failure is injected by making JobService.startGettingReady throw once.
 */

const base = mkdtempSync(join(tmpdir(), "feature-getting-ready-stop-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const stepsN = (n: number) =>
  JSON.stringify({
    files: [
      {
        path: `features/steps/shout${n}.steps.ts`,
        content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the loud greeting number ${n} reads {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
      },
    ],
  });
const goodTask = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] };
const GOOD_PLAN = JSON.stringify({ tasks: [goodTask] });
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const FIX = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const FINISH = JSON.stringify({ action: "finish", summary: "done" });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
/** M63j / FR113: a feature job's proposal holds the job's own feature check word for word, labelled new; the plan's check_jobs gives each check to one job. */
const shoutCheck = (n: number, name: string) => ({
  name,
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: `the loud greeting number ${n} reads "HELLO, ANN!"` }],
});
const farewellCheck = (n: number) => ({
  name: "Say goodbye",
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: `the farewell number ${n} for Ann reads "Bye, Ann"` }],
});
/** The feature check of planned job `i` (1-based): job 2's is the farewell, the others shout. */
const checkOfJob = (i: number, n: number) => (i === 2 ? farewellCheck(n) : shoutCheck(i === 1 ? n : n + 100 * i, i === 1 ? "Shout at Ann" : `Shout at Ann (job ${i})`));
const proposalOfJob = (i: number, n: number) => JSON.stringify({ feature: i === 2 ? "Farewell" : "Greeting", scenarios: [checkOfJob(i, n)] });
const planOf = (jobs: number, n: number, independent = false) =>
  JSON.stringify({
    too_big: false,
    title: "Shout option",
    jobs: Array.from({ length: jobs }, (_, i) => ({ title: `Job ${i + 1}`, request: `Do the change number ${i + 1}`, builds_on: i === 0 || independent ? [] : [i] })),
    checks: { feature: "Shout option", scenarios: Array.from({ length: jobs }, (_, i) => checkOfJob(i + 1, n)) },
  });

let replies: string[] = [];

/** M63h / FR112: a plan reply is followed by its checks call; the checks reply is the plan's checks, each naming its own job. */
const planAndChecks = (plan: string): string[] => {
  const { checks } = JSON.parse(plan);
  return [plan, JSON.stringify({ feature: checks.feature, scenarios: checks.scenarios.map((s: any, i: number) => ({ ...s, job: i + 1 })) })];
};
const fake = startFakeOllama({
  installed: [JOB],
  chatReply: () => ({ message: { role: "assistant", content: replies.shift() ?? "{}" } }),
});
afterAll(() => fake.stop());
const client = new OllamaClient(fake.url);
const REWRITE_MARK = "Rewrite the planned job request";
/** The held rewrite call: `entered` resolves when the feature model's rewrite call reaches the chat; `release` lets it through. */
let gate: { entered: () => void; release: Promise<void> } | null = null;
let releaseHeld: (() => void) | null = null;
/** After a test, a rewrite still held is let through and fails at once, so it takes none of the next test's replies. */
let dropRewrites = false;
function holdNextRewrite(): { entered: Promise<void>; release: () => void } {
  let entered!: () => void;
  const enteredP = new Promise<void>((r) => (entered = r));
  let release!: () => void;
  const releaseP = new Promise<void>((r) => (release = r));
  gate = { entered, release: releaseP };
  releaseHeld = release;
  return { entered: enteredP, release };
}
async function* heldChat(r: Parameters<OllamaClient["chat"]>[0], s?: AbortSignal, t?: Parameters<OllamaClient["chat"]>[2]) {
  if (dropRewrites && String(r.messages?.[0]?.content).includes(REWRITE_MARK)) throw new Error("the test is over");
  if (gate && String(r.messages?.[0]?.content).includes(REWRITE_MARK)) {
    const g = gate;
    gate = null;
    g.entered();
    await g.release;
  }
  yield* client.chat(r, s, t);
}
const ollama: OllamaStateClient = {
  chat: (r, s, t) => heldChat(r, s, t),
  tags: () => client.tags(),
  ps: () => client.ps(),
  load: (n, o) => client.load(n, o),
  unload: (n) => client.unload(n),
  show: (n) => client.show(n),
};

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
const featureStore = new FeatureStore(join(base, "features"));
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const generations = new GenerationManager(ollama);
const server = createServer({
  ollama,
  manager: generations,
  models: new ModelManager(ollama, generations, { pollIntervalMs: 10, maxWaitMs: 5000 }),
  port: 0,
  projects: { configFile },
  jobs: {
    jobsDir: join(base, "jobs"),
    featuresDir: join(base, "features"),
    worktreesDir: join(base, "wt"),
    loadJobModel: true,
    featureQuestions: true,
    featurePlanning: true,
    featureJobs: true,
    featureRewrite: true,
    scenarioReview: false,
    stepDefinitionReview: false,
    queueMode: "run_on_my_word",
    jobModel: { ok: true, model: JOB, numCtx: 32768, reviewModel: FAKE_REVIEW_MODEL },
  },
});
afterAll(() => server.stop(true));
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });
async function waitFor(path: string, ok: (v: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 60000;
  for (;;) {
    const v = (await (await get(path)).json()) as any;
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`stayed ${v.state}/${v.stage} ${v.pause_reason ?? ""} ${JSON.stringify(v.stuck ?? v.events?.slice(-3))}, wanted ${what}`);
    await Bun.sleep(20);
  }
}
let folder = "";
const rw = (text: string) => JSON.stringify({ request: text });
const feature = async (id: string) => (await (await get(`/v1/features/${id}`)).json()) as any;
const job = async (id: string) => (await (await get(`/v1/jobs/${id}`)).json()) as any;
/** The job records of the feature for plan job `index`, from GET /v1/jobs. */
const jobsOf = async (id: string, index: number) =>
  (((await (await get("/v1/jobs")).json()) as any).jobs as any[]).filter((j) => j.feature?.id === id && j.feature?.index === index);
/** Features a test made; each is stopped after its test, also when the test failed. A held rewrite is let through first. */
const made: string[] = [];
afterEach(async () => {
  for (const id of made.splice(0)) void featureStore.update(id, { state: "stopped" });
  gate = null;
  if (releaseHeld) {
    dropRewrites = true;
    releaseHeld();
    releaseHeld = null;
    await Bun.sleep(500);
    dropRewrites = false;
  }
  replies = [];
});

/** A feature with `jobs` planned jobs; job 1 is made (after a rewrite) and waits for the owner's word. */
async function featureWithJob(jobs: number, n: number, independent = false): Promise<{ id: string; jobId: string }> {
  replies = [ENOUGH, ...planAndChecks(planOf(jobs, n, independent))];
  const res = await post("/v1/features", { project: "demo", description: "Add a shout option" });
  expect(res.status).toBe(201);
  const id = ((await res.json()) as any).id as string;
  made.push(id);
  await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  replies = [rw("Rewritten job 1"), NO_QUESTIONS, proposalOfJob(1, n)];
  expect((await post(`/v1/features/${id}/plan/approve`)).status).toBe(200);
  const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
  await waitFor(`/v1/jobs/${f.jobs[0].id}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
  return { id, jobId: f.jobs[0].id };
}

/** Cancels the feature's job `jobId` and waits for the feature to pause at the job. */
async function pauseAtJob(id: string, jobId: string): Promise<any> {
  expect((await post(`/v1/jobs/${jobId}/cancel`)).status).toBe(200);
  const p = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused" && x.paused_job?.job_id === jobId, "paused at the job");
  expect(p.pause_step).toBe("job");
  return p;
}

/**
 * FR263 (1): with the rewrite reply held back, the feature (GET /v1/features) lists, as the latest entry for plan job `index`, a job
 * other than `earlier` whose record (GET /v1/jobs/{id}) is in state getting_ready, linked to the feature, with the planned request.
 */
async function expectGettingReady(id: string, index: number, planned: string, earlier?: string): Promise<string> {
  const f = await feature(id);
  const entries = (f.jobs ?? []).filter((e: any, i: number) => (e.index ?? i + 1) === index);
  const latest = entries[entries.length - 1];
  expect(latest && latest.id !== earlier ? "a new job listed for the index" : `no new job listed for job ${index}`).toBe("a new job listed for the index");
  const j = await job(latest.id);
  expect(j.state).toBe("getting_ready");
  expect(j.feature).toMatchObject({ id, index });
  expect(j.request).toBe(planned);
  return latest.id as string;
}

/** The feature's latest entry for plan job `index`. */
const latestOf = (f: any, index: number) => (f.jobs ?? []).filter((e: any, i: number) => (e.index ?? i + 1) === index).at(-1);

/** The real start, put back after each test. */
const realStart = JobService.prototype.startGettingReady;
afterEach(() => {
  JobService.prototype.startGettingReady = realStart;
});
/** The next start of a getting_ready job throws `message` (once); later starts are real. */
function failNextStart(message: string): void {
  JobService.prototype.startGettingReady = function () {
    JobService.prototype.startGettingReady = realStart;
    throw new Error(message);
  };
}

describe("a getting_ready job is never left getting_ready (M63zzzzzzza-T3, FR263 (6))", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63zzzzzzza-AC4: a start failure pauses the feature at make_job as today, ends the getting_ready job stuck with that reason, and Try again makes a new getting_ready try that goes on", async () => {
    const { id, jobId } = await featureWithJob(2, 401);
    await pauseAtJob(id, jobId);
    const held = holdNextRewrite();
    failNextStart("the job store could not be written");
    expect((await post(`/v1/features/${id}/try-again`)).status).toBe(200);
    await held.entered;
    const failed = await expectGettingReady(id, 1, "Do the change number 1", jobId);

    replies = [rw("Rewritten job 1 again")];
    held.release();
    const p = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused" && x.pause_step === "make_job", "paused at make_job");
    expect(p.pause_reason).toBe("Job 1 could not be made: the job store could not be written");
    expect(p.pause_choices).toEqual(["try_again", "stop"]);
    expect(p.paused_job).toBeUndefined();
    const stuck = await job(failed);
    expect(stuck.state).toBe("stuck");
    expect(stuck.stuck.reason).toBe("the job store could not be written");
    expect(stuck.events.at(-1)).toMatchObject({ kind: "stuck", detail: "the job store could not be written" });
    expect(latestOf(p, 1)).toMatchObject({ id: failed, outcome: "stuck" });

    // FR106 latest try wins: Try again makes a new getting_ready job for plan job 1, which goes on as today once its reply arrives.
    const again = holdNextRewrite();
    expect((await post(`/v1/features/${id}/try-again`)).status).toBe(200);
    await again.entered;
    const retried = await expectGettingReady(id, 1, "Do the change number 1", failed);
    expect(retried).not.toBe(jobId);
    replies = [rw("Rewritten job 1 once more"), NO_QUESTIONS, proposalOfJob(1, 401)];
    again.release();
    const j = await waitFor(`/v1/jobs/${retried}`, (x) => x.state === "waiting_for_you" || x.state === "stuck", "waiting_for_you");
    expect(j.state).toBe("waiting_for_you");
    expect(j.request).toBe("Rewritten job 1 once more");
    const f = await feature(id);
    expect(f.state).toBe("running");
    expect(latestOf(f, 1).id).toBe(retried);
    expect((await job(failed)).state).toBe("stuck");
    expect((await jobsOf(id, 1)).map((x) => x.id).filter((x) => x !== jobId).sort()).toEqual([failed, retried].sort());
  }, 600000);

  /**
   * Releases the held rewrite with `replies` = [rewrite reply, questions reply]; waits until the rewrite took its reply, then a little
   * longer, so a clarify step that wrongly started would have taken the questions reply.
   */
  async function releaseAndSettle(release: () => void): Promise<void> {
    releaseHeld = null;
    release();
    for (const deadline = Date.now() + 60000; replies.length > 1 && Date.now() < deadline; ) await Bun.sleep(20);
    await Bun.sleep(1000);
  }

  /** The job ended stopped with `words` in its stopped event, and nothing ran for it after that: no step event, no model call. */
  async function expectStoppedAndIdle(jobId: string, words: string): Promise<void> {
    const j = await job(jobId);
    expect(j.state).toBe("stopped");
    const stoppedAt = (j.events as any[]).findIndex((e) => e.kind === "stopped");
    expect(stoppedAt >= 0 ? (j.events as any[])[stoppedAt].detail : "no stopped event").toContain(words);
    expect((j.events as any[]).slice(stoppedAt + 1).map((e) => e.kind)).toEqual([]);
    expect(j.model_calls ?? []).toEqual([]);
    expect(replies).toEqual([NO_QUESTIONS]);
  }

  it("M63zzzzzzza-AC3 (stop): the feature stopped while its job is getting ready ends the job stopped, and nothing starts when the rewrite reply arrives", async () => {
    const { id, jobId } = await featureWithJob(2, 402);
    await pauseAtJob(id, jobId);
    const held = holdNextRewrite();
    expect((await post(`/v1/features/${id}/try-again`)).status).toBe(200);
    await held.entered;
    const ready = await expectGettingReady(id, 1, "Do the change number 1", jobId);

    expect((await post(`/v1/features/${id}/stop`)).status).toBe(200);
    const right = await job(ready);
    expect(right.state).toBe("stopped");
    expect(right.events.at(-1)).toMatchObject({ kind: "stopped" });
    expect(right.events.at(-1).detail).toContain("the feature was stopped");

    replies = [rw("Rewritten job 1 after the stop"), NO_QUESTIONS];
    await releaseAndSettle(held.release);
    await expectStoppedAndIdle(ready, "the feature was stopped");
    expect((await feature(id)).state).toBe("stopped");
  }, 600000);

  it("M63zzzzzzza-AC3 (pause): the feature paused while its job is getting ready ends the job stopped when the rewrite reply arrives, and nothing starts", async () => {
    const { id, jobId } = await featureWithJob(2, 403);
    await pauseAtJob(id, jobId);
    const held = holdNextRewrite();
    expect((await post(`/v1/features/${id}/try-again`)).status).toBe(200);
    await held.entered;
    const ready = await expectGettingReady(id, 1, "Do the change number 1", jobId);

    // There is no feature pause route: the feature is marked paused in its store, as other tests do.
    featureStore.update(id, { state: "paused" });
    replies = [rw("Rewritten job 1 after the pause"), NO_QUESTIONS];
    await releaseAndSettle(held.release);
    await expectStoppedAndIdle(ready, "the feature was paused");
  }, 600000);

  it("M63zzzzzzza-AC3/AC5 (review F1, F2): a job stopped while getting ready cannot be resumed, and a repeat feature stop answers 409 and leaves it stopped", async () => {
    const { id, jobId } = await featureWithJob(2, 404);
    await pauseAtJob(id, jobId);
    const held = holdNextRewrite();
    expect((await post(`/v1/features/${id}/try-again`)).status).toBe(200);
    await held.entered;
    const ready = await expectGettingReady(id, 1, "Do the change number 1", jobId);
    expect((await post(`/v1/features/${id}/stop`)).status).toBe(200);
    expect((await job(ready)).state).toBe("stopped");

    // F1: it never started, so it is not offered a resume, and a resume is refused.
    expect((await job(ready)).actions.resume).toBe(false);
    expect((await post(`/v1/jobs/${ready}/resume`)).status).toBe(409);
    expect((await job(ready)).state).toBe("stopped");

    // F2: a second feature stop has nothing left to stop; the job is left alone.
    const again = await post(`/v1/features/${id}/stop`);
    expect(again.status).toBe(409);
    expect(((await again.json()) as any).error).toBe("feature_ended");
    expect((await job(ready)).state).toBe("stopped");

    replies = [rw("Rewritten job 1 after the stop"), NO_QUESTIONS];
    await releaseAndSettle(held.release);
  }, 600000);
});
