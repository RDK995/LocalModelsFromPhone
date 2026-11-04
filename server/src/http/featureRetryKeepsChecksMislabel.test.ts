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
 * M63zg-C2 / FR132 / FR67: a carried try (checks carried from an earlier try, no approved proposal of its own) whose red gate finds mislabelled
 * scenarios is sent back like an approved try: the send-back is recorded on the job, reaches the re-proposal request and counts toward
 * MAX_MISLABEL_SEND_BACKS. A scripted fake Ollama, the starter-kit project, the real feature routes.
 */

const base = mkdtempSync(join(tmpdir(), "feature-carried-mislabel-"));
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

/** Step definitions that all pass before the work: every scenario marked new "passed before the work although marked new", a mislabel sign (FR67). */
const passingSteps = (n: number) =>
  JSON.stringify({
    files: [
      {
        path: `features/steps/shout${n}.steps.ts`,
        content:
          `${HEAD}Then("the loud greeting number ${n} reads {string}", (expected: string) => {\n  assert.ok(expected.length > 0);\n});\n` +
          `Then("the shout for Bob number ${n} reads {string}", (expected: string) => {\n  assert.ok(expected.length > 0);\n});\n` +
          `Then("the shout for Cara number ${n} reads {string}", (expected: string) => {\n  assert.ok(expected.length > 0);\n});\n`,
      },
    ],
  });
/** The job's feature check plus `extra` further new scenarios of the proposer's own (each settled one is relabelled by the server, so a rewrite needs a fresh new one). */
const withExtra = (n: number, extra: Array<"Bob" | "Cara">) =>
  JSON.stringify({
    feature: "Greeting",
    scenarios: [
      shoutCheck(n, "Shout at Ann"),
      ...extra.map((who) => ({
        name: `Shout at ${who}`,
        label: "new",
        given: [{ phrase: "the name {string}", args: [who] }],
        when: [{ phrase: "I greet them", args: [] }],
        then: [{ new_step: `the shout for ${who} number ${n} reads "HELLO, ${who.toUpperCase()}!"` }],
      })),
    ],
  });
const isProposalCall = (r: { body?: any }) => r.body?.format?.properties?.scenarios !== undefined;
const SIGN = "passed before the work although marked new";
const sentBackEvents = (j: any) => j.events.filter((e: any) => e.kind === "checks_sent_back").length;

describe("a carried try's mislabel send-back (M63zg-C2, FR132, FR67)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63zg-C2: the carried try's send-back reaches the re-proposal request and counts toward the cap", async () => {
    const { id, jobId } = await featureWithJob(2, 91);
    await approveThenPause(id, jobId);
    const tried = await tryAgainCarried(id, undefined);
    const bad = passingSteps(91);

    // round 1: two red-gate runs in a row show the same mislabel; the carried try goes back to the proposer
    const from = chats().length;
    replies = [bad, bad, withExtra(91, ["Bob"])];
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const first = await waitFor(`/v1/jobs/${tried.jobId}`, (j) => j.state === "stuck" || (j.waiting_for === "approval" && j.proposals.length === 1), "its send-back offered");
    expect(first.state).toBe("waiting_for_you");
    expect(sentBackEvents(first)).toBe(1);
    expect(first.model_calls.filter((c: any) => c.step === "step_definitions").length).toBe(2);
    // the re-proposal request carries the mislabel reasons and the red-gate output, as an approved try's would
    const proposalCalls = chats().slice(from).filter(isProposalCall);
    expect(proposalCalls.length).toBe(1);
    const asked = JSON.stringify(proposalCalls[0].body.messages);
    expect(asked).toContain("a scenario's label did not match what the red gate saw");
    expect(asked).toContain("Shout at Ann");
    expect(asked).toContain(SIGN);
    expect(asked).toContain("The trimmed red-gate output:");

    // round 2: the second send-back is the job's second, because the carried one counted
    replies = [bad, bad, withExtra(91, ["Bob", "Cara"])];
    expect((await post(`/v1/jobs/${tried.jobId}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const second = await waitFor(`/v1/jobs/${tried.jobId}`, (j) => j.state === "stuck" || (j.waiting_for === "approval" && j.proposals.length === 2), "its second send-back offered");
    expect(second.state).toBe("waiting_for_you");
    expect(sentBackEvents(second)).toBe(2);

    // round 3: the cap (2) is used up, so a third mislabel streak makes the job stuck instead of a third send-back
    replies = [bad, bad];
    expect((await post(`/v1/jobs/${tried.jobId}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const done = await waitFor(`/v1/jobs/${tried.jobId}`, (j) => j.state === "stuck" || (j.waiting_for === "approval" && j.proposals.length === 3), "stuck");
    expect(done.state).toBe("stuck");
    expect(done.stuck.reason).toContain("sent back 2 times");
    expect(sentBackEvents(done)).toBe(2);
  }, 600000);
});
