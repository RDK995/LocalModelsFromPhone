import { describe, it, expect, afterAll, afterEach } from "bun:test";
import { mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "fs";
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
 * M63zg-T1 / FR132: try again at a feature job pause, when an earlier try of the planned job had owner-approved checks, carries the most
 * recently approved set to the new try by code: no scenario proposal, no wait for approval, straight to the step definitions. A scripted fake Ollama, the
 * starter-kit project, the real feature routes.
 */

const base = mkdtempSync(join(tmpdir(), "feature-try-again-job-note-"));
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
const ollama: OllamaStateClient = {
  chat: (r, s, t) => client.chat(r, s, t),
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
const REWRITE_MARK = "Rewrite the planned job request";
const rw = (text: string) => JSON.stringify({ request: text });
const feature = async (id: string) => (await (await get(`/v1/features/${id}`)).json()) as any;

const NOTE = "use the blue button";
const chats = () => fake.requests.filter((r) => r.path === "/api/chat" && (r.body?.messages ?? []).length > 0);
const hasNote = (r: { body?: any }) => (r.body?.messages ?? []).some((m: any) => String(m.content).includes(`${TRY_AGAIN_NOTE_PREFIX}${NOTE}`));
const hasAnyNote = (r: { body?: any }) => (r.body?.messages ?? []).some((m: any) => String(m.content).includes(TRY_AGAIN_NOTE_PREFIX));
const isRewrite = (r: { body?: any }) => String(r.body?.messages?.[0]?.content).includes(REWRITE_MARK);
const job = async (id: string) => (await (await get(`/v1/jobs/${id}`)).json()) as any;
const stop = (id: string) => void featureStore.update(id, { state: "stopped" });
/** Features a test made; each is stopped after its test, also when the test failed, so the next test can make its own. */
const made: string[] = [];
afterEach(() => {
  for (const id of made.splice(0)) stop(id);
});

/** A feature with `jobs` planned jobs; job 1 is made (after a rewrite) and waits for the owner's word. */
async function featureWithJob(jobs: number, n: number): Promise<{ id: string; jobId: string }> {
  replies = [ENOUGH, ...planAndChecks(planOf(jobs, n))];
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

/** Approves the job's scenarios, runs it and waits until it is ready for sign-off. */
async function runJob(jobId: string, scripted: string[]): Promise<void> {
  replies = scripted;
  expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
  expect((await post("/v1/jobs/run-queue")).status).toBe(200);
  const done = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "ready_for_sign_off" || j.state === "stuck" || j.waiting_for === "task_question", "ready_for_sign_off");
  if (done.state !== "ready_for_sign_off") throw new Error(`job ended ${done.state}: ${JSON.stringify(done.stuck ?? done.events?.slice(-4))}`);
}

/** Cancels the feature's job `jobId` and waits for the feature to pause at the job. */
async function pauseAtJob(id: string, jobId: string): Promise<any> {
  expect((await post(`/v1/jobs/${jobId}/cancel`)).status).toBe(200);
  const p = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused" && x.paused_job?.job_id === jobId, "paused at the job");
  expect(p.pause_step).toBe("job");
  return p;
}

/**
 * Tries the paused feature again with `body` (undefined: no body); job `index` is remade and waits for the owner. Returns the model
 * calls the try made (the rewrite and the remade job's own calls so far), the remade job's id and the decision entry it added.
 */
async function tryAgainJob(id: string, body: unknown, n: number, index = 1): Promise<{ calls: any[]; jobId: string; entry: any }> {
  const before = await feature(id);
  const count = (before.jobs ?? []).length;
  const from = chats().length;
  replies = [rw(`Rewritten job ${index} again`), NO_QUESTIONS, proposalOfJob(index, n)];
  const res = await post(`/v1/features/${id}/try-again`, body);
  expect(res.status).toBe(200);
  const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === count + 1, "the remade job listed");
  const jobId = f.jobs[count].id as string;
  await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
  expect(replies).toEqual([]);
  const calls = chats().slice(from);
  // the rewrite, the job's questions and its scenario proposal
  expect(calls.length).toBeGreaterThanOrEqual(3);
  expect(isRewrite(calls[0])).toBe(true);
  return { calls, jobId, entry: (f.pause_decisions ?? []).at(-1) };
}


/** Approves job `jobId`'s scenarios, then cancels it while queued (no run-queue): the feature pauses at the job with approved checks. */
async function approveThenPause(id: string, jobId: string): Promise<any> {
  expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
  return pauseAtJob(id, jobId);
}

/** Tries again with `body`; the new try asks its questions (none) and must not propose. Returns its id once it is queued. */
async function tryAgainCarried(id: string, body: unknown, index = 1): Promise<{ jobId: string; calls: any[] }> {
  const count = ((await feature(id)).jobs ?? []).length;
  const from = chats().length;
  replies = [rw(`Rewritten job ${index} again`), NO_QUESTIONS];
  expect((await post(`/v1/features/${id}/try-again`, body)).status).toBe(200);
  const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === count + 1, "the remade job listed");
  const jobId = f.jobs[count].id as string;
  await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "queued", "queued without waiting for approval");
  expect(replies).toEqual([]);
  const calls = chats().slice(from);
  // the rewrite and the questions only: no scenario proposal
  expect(calls.length).toBe(2);
  expect(isRewrite(calls[0])).toBe(true);
  return { jobId, calls };
}

/** M63zg-T2: a question the carried try asks (FR66); the owner's answer is the first option. */
const ASK_ONE = JSON.stringify({ questions: [{ text: "How loud?", options: [{ label: "Very loud", suggested: true }, { label: "Quiet", suggested: false }] }] });
/** M63zg-T2: a fresh check for a re-planned job 1, named apart from the approved checks so it cannot be mistaken for them. */
const freshCheck = (n: number) => ({
  name: "Shout freshly at Ann",
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: `the fresh greeting number ${n} reads "HELLO, ANN!"` }],
});
const REPLAN_LIST = JSON.stringify({ jobs: [{ title: "Redone job 1", request: "Do the redone change 1", builds_on: [] }] });
const replanChecks = (n: number) => JSON.stringify({ feature: "Shout option", scenarios: [{ ...freshCheck(n), job: 1 }] });

describe("a retry keeps the approved checks (M63zg-T1, FR132)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63zg-AC1: the new try carries the approved checks exactly, proposes nothing, waits for no approval and runs its step definitions with fresh attempts", async () => {
    const { id, jobId } = await featureWithJob(2, 81);
    const earlier = await job(jobId);
    await approveThenPause(id, jobId);
    const approved = (await job(jobId)).approved_scenarios;
    expect(approved).toBeTruthy();

    const tried = await tryAgainCarried(id, undefined);
    const remade = await job(tried.jobId);
    expect(remade.approved_scenarios).toEqual(approved);
    expect(remade.approved_scenarios.proposal.scenarios[0].label).toBe("new");
    expect(remade.proposals).toEqual([]);
    expect(remade.waiting_for).toBe(null);
    expect(remade.request).toBe("Rewritten job 1 again");
    expect(remade.untestable_review_sent_back).toBeUndefined();
    expect(remade.feature_checks).toEqual(earlier.feature_checks);
    expect(remade.events.some((e: any) => e.kind === "checks_carried" && String(e.detail).includes(jobId))).toBe(true);

    // it goes on to its step definitions, task plan and work, and gets ready for sign-off
    const from = chats().length;
    replies = [stepsN(81), GOOD_PLAN, FIX, FINISH];
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const done = await waitFor(`/v1/jobs/${tried.jobId}`, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(done.state).toBe("ready_for_sign_off");
    expect(chats().slice(from).length).toBeGreaterThanOrEqual(4);
  }, 600000);

  it("M63zg-AC1: with a note the new try still carries the checks, the note reaches its calls and does not reopen the checks; a third try carries the most recent set", async () => {
    const { id, jobId } = await featureWithJob(2, 82);
    await approveThenPause(id, jobId);
    const approved = (await job(jobId)).approved_scenarios;

    const second = await tryAgainCarried(id, { note: NOTE });
    for (const call of second.calls) expect(hasNote(call)).toBe(true);
    const remade = await job(second.jobId);
    expect(remade.try_again_note).toBe(NOTE);
    expect(remade.approved_scenarios).toEqual(approved);
    expect(remade.proposals).toEqual([]);

    // the carried try is paused too; the next try takes the set again, from the most recent try that holds one
    await pauseAtJob(id, second.jobId);
    const third = await tryAgainCarried(id, { note: NOTE });
    expect((await job(third.jobId)).approved_scenarios).toEqual(approved);
    expect((await job(third.jobId)).proposals).toEqual([]);
    // leave no queued job behind for a later test's run-queue
    expect((await post(`/v1/jobs/${third.jobId}/cancel`)).status).toBe(200);
  }, 600000);

  it("M63zg-AC1: after an earlier try used its 4 step-definition attempts and its send-back, the carried new try gets 4 fresh attempts and its own send-back", async () => {
    const { id, jobId } = await featureWithJob(2, 84);
    const UNUSABLE = "{}";
    const stepCalls = (j: any) => j.model_calls.filter((c: any) => c.step === "step_definitions").length;
    const sentBackEvents = (j: any) => j.events.filter((e: any) => e.kind === "checks_sent_back_untestable").length;
    const rewrite = (name: string) => JSON.stringify({ feature: "Greeting", scenarios: [shoutCheck(84, name)] });

    // the earlier try: 4 failed step-definition attempts send its checks back once (FR131); the owner approves the rewrite
    replies = [UNUSABLE, UNUSABLE, UNUSABLE, UNUSABLE, rewrite("Shout loudly at Ann")];
    expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const offered = await waitFor(`/v1/jobs/${jobId}`, (j) => j.waiting_for === "approval" && j.proposals.length === 2, "the rewrite offered");
    expect(stepCalls(offered)).toBe(4);
    expect(offered.proposals[0].untestable_sent_back.reasons.length).toBe(4);
    await approveThenPause(id, jobId);
    const approved = (await job(jobId)).approved_scenarios;
    expect(approved.proposal.scenarios[0].name).toBe("Shout loudly at Ann");

    // the new try carries the most recently approved set (the rewrite) and has used no attempts and no send-back of its own
    const tried = await tryAgainCarried(id, undefined);
    const fresh = await job(tried.jobId);
    expect(fresh.approved_scenarios).toEqual(approved);
    expect(stepCalls(fresh)).toBe(0);
    expect(sentBackEvents(fresh)).toBe(0);
    expect(fresh.untestable_review_sent_back).toBeUndefined();

    // its own 4 attempts all fail: its checks go back once to be rewritten (offered with the FR131 note), not stuck
    replies = [UNUSABLE, UNUSABLE, UNUSABLE, UNUSABLE, rewrite("Shout very loudly at Ann")];
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const back = await waitFor(`/v1/jobs/${tried.jobId}`, (j) => j.waiting_for === "approval" || j.state === "stuck", "its own send-back offered");
    expect(back.state).toBe("waiting_for_you");
    expect(back.stuck ?? null).toBeNull();
    expect(stepCalls(back)).toBe(4);
    expect(sentBackEvents(back)).toBe(1);
    const reasons = back.events.find((e: any) => e.kind === "checks_sent_back_untestable").detail as string;
    for (let a = 1; a <= 4; a++) expect(reasons).toContain(`attempt ${a}:`);
    expect(reasons).not.toContain("attempt 5:");
    expect(back.proposals.length).toBe(1);
    expect(back.proposals[0].untestable_note.reasons.length).toBe(4);

    // approving the rewrite gives 4 more attempts; a second exhaustion makes it stuck: the send-back was its one
    replies = [UNUSABLE, UNUSABLE, UNUSABLE, UNUSABLE];
    expect((await post(`/v1/jobs/${tried.jobId}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const done = await waitFor(`/v1/jobs/${tried.jobId}`, (j) => j.state === "stuck" || j.waiting_for === "approval" && j.proposals.length > 1, "stuck");
    expect(done.state).toBe("stuck");
    expect(stepCalls(done)).toBe(8);
    expect(sentBackEvents(done)).toBe(1);
    expect(done.stuck.steps_tried.length).toBe(4);
  }, 600000);

  it("M63zg-AC2: with no earlier try approved, the new try proposes as before and waits for approval", async () => {
    const { id, jobId } = await featureWithJob(2, 83);
    await pauseAtJob(id, jobId);
    const tried = await tryAgainJob(id, undefined, 83);
    const remade = await job(tried.jobId);
    expect(remade.state).toBe("waiting_for_you");
    expect(remade.waiting_for).toBe("approval");
    expect(remade.approved_scenarios).toBe(null);
    expect(remade.proposals.length).toBe(1);
  }, 600000);

  it("M63zg-AC2: a carried new try is rewritten and asks its questions first; once answered it is queued with the carried checks and makes no proposal", async () => {
    const { id, jobId } = await featureWithJob(2, 85);
    await approveThenPause(id, jobId);
    const approved = (await job(jobId)).approved_scenarios;
    expect(approved).toBeTruthy();

    const count = ((await feature(id)).jobs ?? []).length;
    const from = chats().length;
    replies = [rw("Rewritten job 1 again"), ASK_ONE];
    expect((await post(`/v1/features/${id}/try-again`, undefined)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === count + 1, "the remade job listed");
    const newId = f.jobs[count].id as string;

    // the questions come before anything else: the job waits for the owner's answers, with no proposal yet
    const asking = await waitFor(`/v1/jobs/${newId}`, (j) => j.state === "waiting_for_you" && j.waiting_for === "answers", "waiting for answers");
    expect(asking.proposals).toEqual([]);
    expect(replies).toEqual([]);
    const asked = chats().slice(from);
    expect(asked.length).toBe(2);
    expect(isRewrite(asked[0])).toBe(true);

    // once answered, no proposal is made: the job is queued with the carried checks exactly
    expect((await post(`/v1/jobs/${newId}/answers`, { answers: [{ question: 0, option: 0 }] })).status).toBe(200);
    const queued = await waitFor(`/v1/jobs/${newId}`, (j) => j.state === "queued", "queued without a proposal");
    expect(queued.approved_scenarios).toEqual(approved);
    expect(queued.proposals).toEqual([]);
    expect(queued.waiting_for).toBe(null);
    expect(queued.request).toBe("Rewritten job 1 again");
    expect(queued.events.some((e: any) => e.kind === "checks_carried")).toBe(true);
    expect(chats().slice(from).length).toBe(2);
    // leave no queued job behind for a later test's run-queue
    expect((await post(`/v1/jobs/${newId}/cancel`)).status).toBe(200);
  }, 600000);

  it("M63zg-AC3: re-plan the rest on a paused job with approved checks makes a fresh proposal for its new job and carries no checks", async () => {
    const { id, jobId } = await featureWithJob(2, 86);
    await approveThenPause(id, jobId);
    const approved = (await job(jobId)).approved_scenarios;
    expect(approved).toBeTruthy();

    const count = ((await feature(id)).jobs ?? []).length;
    replies = [REPLAN_LIST, replanChecks(86)];
    expect((await post(`/v1/features/${id}/replan`)).status).toBe(200);
    await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    replies = [rw("Rewritten new job 1"), NO_QUESTIONS, JSON.stringify({ feature: "Greeting", scenarios: [freshCheck(86)] })];
    expect((await post(`/v1/features/${id}/plan/approve`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === count + 1, "the replanned job listed");
    const newId = f.jobs[count].id as string;

    // the replanned job proposes fresh checks and waits for the owner's approval; it carries nothing from the earlier job
    const made = await waitFor(`/v1/jobs/${newId}`, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    expect(made.id).not.toBe(jobId);
    expect(made.approved_scenarios ?? null).toBeNull();
    expect(made.carried_checks).toBeUndefined();
    expect(made.proposals.length).toBe(1);
    expect(made.request).toBe("Rewritten new job 1");
    expect(made.events.some((e: any) => e.kind === "checks_carried")).toBe(false);
    expect(replies).toEqual([]);
  }, 600000);

  /** M63zg-C1: re-plan the rest from the paused job 1; returns the replanned job's id once it waits for the owner's approval of fresh checks. */
  async function replanFromPaused(id: string, n: number): Promise<string> {
    const count = ((await feature(id)).jobs ?? []).length;
    replies = [REPLAN_LIST, replanChecks(n)];
    expect((await post(`/v1/features/${id}/replan`)).status).toBe(200);
    await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    replies = [rw("Rewritten new job 1"), NO_QUESTIONS, JSON.stringify({ feature: "Greeting", scenarios: [freshCheck(n)] })];
    expect((await post(`/v1/features/${id}/plan/approve`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === count + 1, "the replanned job listed");
    const newId = f.jobs[count].id as string;
    await waitFor(`/v1/jobs/${newId}`, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    return newId;
  }

  it("M63zg-C1: a try again of a replanned job that had no approved checks of its own does not carry the checks of the pre-replan job", async () => {
    const { id, jobId } = await featureWithJob(2, 87);
    await approveThenPause(id, jobId);
    const approved = (await job(jobId)).approved_scenarios;
    expect(approved).toBeTruthy();

    // re-plan the rest from job 1; the replanned job is cancelled while it waits for its checks to be approved
    const newId = await replanFromPaused(id, 87);
    await pauseAtJob(id, newId);

    // the new try proposes fresh checks and waits for approval, carrying nothing from the pre-replan job
    const tried = await tryAgainJob(id, undefined, 87);
    const remade = await job(tried.jobId);
    expect(remade.state).toBe("waiting_for_you");
    expect(remade.waiting_for).toBe("approval");
    expect(remade.approved_scenarios ?? null).toBeNull();
    expect(remade.approved_scenarios).not.toEqual(approved);
    expect(remade.carried_checks).toBeUndefined();
    expect(remade.proposals.length).toBe(1);
    expect(remade.events.some((e: any) => e.kind === "checks_carried")).toBe(false);
  }, 600000);

  it("M63zg-C1: a try again after a re-plan still carries the checks the replanned job itself had approved", async () => {
    const { id, jobId } = await featureWithJob(2, 88);
    await approveThenPause(id, jobId);
    const before = (await job(jobId)).approved_scenarios;

    const newId = await replanFromPaused(id, 88);
    await approveThenPause(id, newId);
    const own = (await job(newId)).approved_scenarios;
    expect(own).toBeTruthy();
    expect(own).not.toEqual(before);

    const tried = await tryAgainCarried(id, undefined);
    const remade = await job(tried.jobId);
    expect(remade.approved_scenarios).toEqual(own);
    expect(remade.proposals).toEqual([]);
    expect(remade.events.some((e: any) => e.kind === "checks_carried" && String(e.detail).includes(newId))).toBe(true);
    // leave no queued job behind for a later test's run-queue
    expect((await post(`/v1/jobs/${tried.jobId}/cancel`)).status).toBe(200);
  }, 600000);
});
