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
 * M63z-T2 / FR128: try again with a note at a feature job pause (or at "make_job") gives the note to every model call of the job
 * remade for that try (its request rewrite and the job's own calls), and to no other job's calls. A scripted fake Ollama, the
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

describe("try again with a note at a feature job gives it to the remade job's calls only (M63z-T2, FR128)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63z-AC1: at a job pause, the note reaches the remade job's rewrite and every call of that job for its whole run, not the next job's", async () => {
    const { id, jobId } = await featureWithJob(2, 91);
    await pauseAtJob(id, jobId);
    const tried = await tryAgainJob(id, { note: NOTE }, 91);
    for (const call of tried.calls) expect(hasNote(call)).toBe(true);
    expect(tried.entry).toMatchObject({ step: "job", choice: "try_again", note: NOTE });
    const remade = await job(tried.jobId);
    expect(remade.try_again_note).toBe(NOTE);
    // the note is not part of the job's request (later jobs' handoff notes read it)
    expect(remade.request).toBe("Rewritten job 1 again");

    // the remade job's step definitions, task plan and worker calls carry the note too
    const from = chats().length;
    await runJob(tried.jobId, [stepsN(91), GOOD_PLAN, FIX, FINISH]);
    const run = chats().slice(from);
    expect(run.length).toBeGreaterThanOrEqual(4);
    for (const call of run) expect(hasNote(call)).toBe(true);

    // approving it makes job 2: its rewrite and its own calls carry no note
    const next = chats().length;
    replies = [rw("Rewritten job 2"), NO_QUESTIONS, proposalOfJob(2, 91)];
    expect((await post(`/v1/jobs/${tried.jobId}/sign-off/approve`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 3, "job 2 listed");
    const job2 = await waitFor(`/v1/jobs/${f.jobs[2].id}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
    const later = chats().slice(next);
    expect(later.length).toBeGreaterThanOrEqual(3);
    expect(isRewrite(later[0])).toBe(true);
    for (const call of later) expect(hasAnyNote(call)).toBe(false);
    expect("try_again_note" in job2).toBe(false);
  }, 600000);

  it("M63z-AC1: at make_job, the note reaches the remade job's rewrite and its calls, and the record keeps it", async () => {
    const { id, jobId } = await featureWithJob(2, 92);
    await pauseAtJob(id, jobId);
    // job 1 could not be made: the pause the route gives a job it failed to make
    featureStore.update(id, { pause_step: "make_job", paused_job: undefined, pause_choices: ["try_again", "stop"], pause_reason: "Job 1 could not be made: test" });
    const tried = await tryAgainJob(id, { note: NOTE }, 92);
    for (const call of tried.calls) expect(hasNote(call)).toBe(true);
    expect(tried.entry).toMatchObject({ step: "make_job", choice: "try_again", note: NOTE });
    expect((await job(tried.jobId)).try_again_note).toBe(NOTE);
  }, 600000);

  it("M63z-AC1: at make_job before the branch was made, the note reaches the first job's rewrite and its calls", async () => {
    replies = [ENOUGH, ...planAndChecks(planOf(2, 94))];
    const res = await post("/v1/features", { project: "demo", description: "Add a shout option" });
    expect(res.status).toBe(201);
    const id = ((await res.json()) as any).id as string;
    made.push(id);
    await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    renameSync(folder, `${folder}.gone`);
    const refused = await post(`/v1/features/${id}/plan/approve`);
    renameSync(`${folder}.gone`, folder);
    expect(refused.status).toBe(409);
    expect((await feature(id)).pause_step).toBe("make_job");
    const tried = await tryAgainJob(id, { note: NOTE }, 94);
    for (const call of tried.calls) expect(hasNote(call)).toBe(true);
    expect(tried.entry).toMatchObject({ step: "make_job", choice: "try_again", note: NOTE });
    expect((await job(tried.jobId)).try_again_note).toBe(NOTE);
  }, 600000);

  it("M63z-AC2: try again at a job pause with no body, an empty body or a note of spaces gives no note to any call and records none", async () => {
    const { id, jobId } = await featureWithJob(2, 93);
    let paused = jobId;
    for (const body of [undefined, {}, { note: "   " }]) {
      await pauseAtJob(id, paused);
      const tried = await tryAgainJob(id, body, 93);
      for (const call of tried.calls) expect(hasAnyNote(call)).toBe(false);
      expect(tried.entry).toMatchObject({ step: "job", choice: "try_again" });
      expect("note" in tried.entry).toBe(false);
      expect("try_again_note" in (await job(tried.jobId))).toBe(false);
      paused = tried.jobId;
    }
  }, 600000);
});
