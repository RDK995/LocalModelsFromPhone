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
import { TRY_AGAIN_NOTE_PREFIX } from "../jobs/featureQuestions";

/**
 * M63zzzzzzza-T2 / FR263 (1),(2),(7): a feature job's record is made at once, in state "getting_ready", linked to the feature and listed
 * under it for its plan job, before the feature model's rewrite reply arrives; the rewrite then runs for that same job, which moves on
 * to its usual first step. The rewrite reply is held back by a chat wrapper until the test releases it. A scripted fake Ollama, the
 * starter-kit project, the real feature routes.
 */

const base = mkdtempSync(join(tmpdir(), "feature-getting-ready-"));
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
const NOTE = "use the blue button";
const chats = () => fake.requests.filter((r) => r.path === "/api/chat" && (r.body?.messages ?? []).length > 0);
const hasNote = (r: { body?: any }) => (r.body?.messages ?? []).some((m: any) => String(m.content).includes(`${TRY_AGAIN_NOTE_PREFIX}${NOTE}`));
const isRewrite = (r: { body?: any }) => String(r.body?.messages?.[0]?.content).includes(REWRITE_MARK);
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
const countKind = (j: any, kind: string) => j.events.filter((e: any) => e.kind === kind).length;

describe("a feature job appears at once as getting_ready; the rewrite runs inside it (M63zzzzzzza-T2, FR263)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63zzzzzzza-AC1 (a) / AC2: approval moves to job 2: getting_ready before the reply; after it the same job carries the rewritten request and waits for the owner", async () => {
    const { id, jobId } = await featureWithJob(2, 301);
    replies = [stepsN(301), GOOD_PLAN, FIX, FINISH];
    expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const ready = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(ready.state).toBe("ready_for_sign_off");

    const held = holdNextRewrite();
    expect((await post(`/v1/jobs/${jobId}/sign-off/approve`)).status).toBe(200);
    await held.entered;
    const gettingReady = await expectGettingReady(id, 2, "Do the change number 2");

    replies = [rw("Rewritten two"), NO_QUESTIONS, proposalOfJob(2, 301)];
    held.release();
    const j = await waitFor(`/v1/jobs/${gettingReady}`, (x) => x.state === "waiting_for_you", "waiting_for_you");
    expect(j.request).toBe("Rewritten two");
    expect(j.planned_request).toBe("Do the change number 2");
    expect(j.request_rewrite).toEqual({ outcome: "rewritten" });
    expect(typeof j.handoff_note).toBe("string");
    expect(j.handoff_note).toContain("Add a shout option");
    expect(countKind(j, "request_rewritten")).toBe(1);
    expect(countKind(j, "request_rewrite_failed")).toBe(0);
    expect(replies).toEqual([]);
    const f = await feature(id);
    expect(latestOf(f, 2).id).toBe(gettingReady);
    expect(f.progress).toBe("job 2 of 2");
    expect(f.job_requests.filter((r: any) => r.index === 2).map((r: any) => r.job_id)).toEqual([gettingReady]);
    expect((await jobsOf(id, 2)).map((x) => x.id)).toEqual([gettingReady]);
  }, 600000);

  it("M63zzzzzzza-AC1 (b) / AC2: Try again at a job pause: getting_ready before the reply; three failed replies leave the same job with the planned request", async () => {
    const { id, jobId } = await featureWithJob(2, 302);
    await pauseAtJob(id, jobId);
    const held = holdNextRewrite();
    expect((await post(`/v1/features/${id}/try-again`)).status).toBe(200);
    await held.entered;
    const gettingReady = await expectGettingReady(id, 1, "Do the change number 1", jobId);

    replies = ["{}", "not json at all", rw("   "), NO_QUESTIONS, proposalOfJob(1, 302)];
    held.release();
    const j = await waitFor(`/v1/jobs/${gettingReady}`, (x) => x.state === "waiting_for_you", "waiting_for_you");
    expect(j.request).toBe("Do the change number 1");
    expect(j.planned_request).toBe("Do the change number 1");
    expect(j.request_rewrite.outcome).toBe("fell_back");
    expect(j.request_rewrite.reason).toContain("planned request is used");
    expect(typeof j.handoff_note).toBe("string");
    expect(countKind(j, "request_rewrite_failed")).toBe(1);
    expect(countKind(j, "request_rewritten")).toBe(0);
    expect(j.events.find((e: any) => e.kind === "request_rewrite_failed").detail).toBe(j.request_rewrite.reason);
    expect(replies).toEqual([]);
    const f = await feature(id);
    expect(f.state).toBe("running");
    expect(latestOf(f, 1).id).toBe(gettingReady);
    // the earlier try and exactly one record for this try
    expect((await jobsOf(id, 1)).map((x) => x.id).filter((x) => x !== jobId)).toEqual([gettingReady]);
  }, 600000);

  it("M63zzzzzzza-AC1 (c) / AC2 (FR128): Try again at make_job with a note: getting_ready before the reply; the note reaches the rewrite and stays on the same job", async () => {
    const { id, jobId } = await featureWithJob(2, 303);
    await pauseAtJob(id, jobId);
    featureStore.update(id, { pause_step: "make_job", paused_job: undefined, pause_choices: ["try_again", "stop"], pause_reason: "Job 1 could not be made: test" });
    const from = chats().length;
    const held = holdNextRewrite();
    expect((await post(`/v1/features/${id}/try-again`, { note: NOTE })).status).toBe(200);
    await held.entered;
    const gettingReady = await expectGettingReady(id, 1, "Do the change number 1", jobId);

    replies = [rw("Rewritten job 1 again"), NO_QUESTIONS, proposalOfJob(1, 303)];
    held.release();
    const j = await waitFor(`/v1/jobs/${gettingReady}`, (x) => x.state === "waiting_for_you", "waiting_for_you");
    expect(j.request).toBe("Rewritten job 1 again");
    expect(j.try_again_note).toBe(NOTE);
    const calls = chats().slice(from);
    expect(calls.length).toBeGreaterThanOrEqual(3);
    expect(isRewrite(calls[0])).toBe(true);
    for (const call of calls) expect(hasNote(call)).toBe(true);
    expect((await jobsOf(id, 1)).map((x) => x.id).filter((x) => x !== jobId)).toEqual([gettingReady]);
  }, 600000);

  it("M63zzzzzzza-AC1 (d): skip makes job 2 getting_ready before the reply, then it waits for the owner", async () => {
    const { id, jobId } = await featureWithJob(2, 304, true);
    const p = await pauseAtJob(id, jobId);
    expect(p.pause_choices).toContain("skip");
    const held = holdNextRewrite();
    expect((await post(`/v1/features/${id}/skip`)).status).toBe(200);
    await held.entered;
    const gettingReady = await expectGettingReady(id, 2, "Do the change number 2");

    replies = [rw("Rewritten two"), NO_QUESTIONS, proposalOfJob(2, 304)];
    held.release();
    const j = await waitFor(`/v1/jobs/${gettingReady}`, (x) => x.state === "waiting_for_you", "waiting_for_you");
    expect(j.request).toBe("Rewritten two");
    expect((await jobsOf(id, 2)).map((x) => x.id)).toEqual([gettingReady]);
  }, 600000);

  it("M63zzzzzzza-AC1 (e): an approved re-plan makes its from_index job getting_ready before the reply, then it waits for the owner", async () => {
    const { id, jobId } = await featureWithJob(1, 305);
    await pauseAtJob(id, jobId);
    replies = [JSON.stringify({ jobs: [{ title: "Redone job 1", request: "Do the redone change 1", builds_on: [] }] }), JSON.stringify({ feature: "Shout option", scenarios: [{ ...checkOfJob(1, 305), name: "Shout freshly at Ann", job: 1 }] })];
    expect((await post(`/v1/features/${id}/replan`)).status).toBe(200);
    await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    const held = holdNextRewrite();
    expect((await post(`/v1/features/${id}/plan/approve`)).status).toBe(200);
    await held.entered;
    const gettingReady = await expectGettingReady(id, 1, "Do the redone change 1", jobId);

    replies = [rw("Redone rewritten"), NO_QUESTIONS, JSON.stringify({ feature: "Greeting", scenarios: [{ ...checkOfJob(1, 305), name: "Shout freshly at Ann" }] })];
    held.release();
    const j = await waitFor(`/v1/jobs/${gettingReady}`, (x) => x.state === "waiting_for_you" || x.state === "stuck", "waiting_for_you");
    expect(j.request).toBe("Redone rewritten");
    expect(j.planned_request).toBe("Do the redone change 1");
    expect((await jobsOf(id, 1)).map((x) => x.id).filter((x) => x !== jobId)).toEqual([gettingReady]);
  }, 600000);

  it("M63zzzzzzza-AC2 (FR132): Try again after approved checks: getting_ready before the reply; the same job then carries the approved checks, proposes nothing and is queued", async () => {
    const { id, jobId } = await featureWithJob(2, 306);
    expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
    await pauseAtJob(id, jobId);
    const approved = (await job(jobId)).approved_scenarios;
    expect(approved).toBeTruthy();
    const held = holdNextRewrite();
    expect((await post(`/v1/features/${id}/try-again`)).status).toBe(200);
    await held.entered;
    const gettingReady = await expectGettingReady(id, 1, "Do the change number 1", jobId);

    replies = [rw("Rewritten job 1 again"), NO_QUESTIONS];
    held.release();
    const remade = await waitFor(`/v1/jobs/${gettingReady}`, (x) => x.state === "queued", "queued without waiting for approval");
    expect(replies).toEqual([]);
    expect(remade.approved_scenarios).toEqual(approved);
    expect(remade.proposals).toEqual([]);
    expect(remade.waiting_for).toBe(null);
    expect(remade.request).toBe("Rewritten job 1 again");
    expect(remade.events.some((e: any) => e.kind === "checks_carried" && String(e.detail).includes(jobId))).toBe(true);
    expect((await jobsOf(id, 1)).map((x) => x.id).filter((x) => x !== jobId)).toEqual([gettingReady]);
  }, 600000);
});
