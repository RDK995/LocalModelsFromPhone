import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "fs";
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

/**
 * M60-T3 / FR106: a paused feature goes on with try again (a new job for the same planned job) or skip (only when nothing builds on it). A scripted fake Ollama, the starter-kit project.
 */

const base = mkdtempSync(join(tmpdir(), "feature-retry-skip-"));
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
const git = (...args: string[]) => spawnSync("git", args, { cwd: folder, encoding: "utf-8" }).stdout.trim();
const REWRITE_MARK = "Rewrite the planned job request";
const rw = (text: string) => JSON.stringify({ request: text });
const rewriteCalls = () => fake.requests.filter((r) => r.path === "/api/chat" && String(r.body?.messages?.[0]?.content).includes(REWRITE_MARK));
const feature = async (id: string) => (await (await get(`/v1/features/${id}`)).json()) as any;

// job 2's check: a farewell the starter kit does not have yet
const farewellScenarios = (n: number) => proposalOfJob(2, n);
const farewellSteps = (n: number) => JSON.stringify({
  files: [
    {
      path: "features/steps/farewell.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const bye = greet as unknown as (name: string, mode?: string) => string;\nThen("the farewell number ${n} for Ann reads {string}", (expected: string) => {\n  assert.equal(bye("Ann", "bye"), expected);\n});\n`,
    },
  ],
});
const farewellPlan = JSON.stringify({ tasks: [{ goal: "say goodbye", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Say goodbye"] }] });
const FAREWELL_FIX = JSON.stringify({ action: "edit", path: "src/greet.ts", content: 'export function greet(name: string, mode: boolean | string = false): string {\n  if (mode === "bye") return `Bye, ${name}`;\n  return mode ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n' });

/** A feature with `jobs` planned jobs; job 1 is made (after a rewrite) and waits for the owner's word. */
async function featureWithJob(jobs: number, n: number, independent = false): Promise<{ id: string; jobId: string }> {
  replies = [ENOUGH, ...planAndChecks(planOf(jobs, n, independent))];
  const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
  expect(made.status).toBe(201);
  const id = ((await made.json()) as any).id as string;
  await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  replies = [rw("Rewritten job 1"), NO_QUESTIONS, proposalOfJob(1, n)];
  expect((await post(`/v1/features/${id}/plan/approve`)).status).toBe(200);
  const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
  await waitFor(`/v1/jobs/${f.jobs[0].id}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
  return { id, jobId: f.jobs[0].id };
}

/** Approves the job's scenarios, runs it and waits for it to reach `state` (stuck: the owner stops it at the task question). */
async function runJob(jobId: string, scripted: string[], state: "ready_for_sign_off" | "stuck"): Promise<void> {
  replies = scripted;
  expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
  expect((await post("/v1/jobs/run-queue")).status).toBe(200);
  const asked = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === state || (j.state === "waiting_for_you" && j.waiting_for === "task_question") || j.state === "stuck", state);
  if (asked.state === state) return;
  if (state !== "stuck") throw new Error(`job ended ${asked.state}: ${JSON.stringify(asked.stuck ?? asked.events?.slice(-4))}`);
  const stop = (asked.task_question.options as string[]).findIndex((o) => o.startsWith("Stop"));
  expect(stop).toBeGreaterThanOrEqual(0);
  expect((await post(`/v1/jobs/${jobId}/task-question`, { choice: stop })).status).toBe(200);
  await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "stuck", "stuck");
}

/** A feature whose job 1 was approved at sign-off and whose job 2 went stuck: paused on job 2. */
async function pausedOnJob2(jobs: number, n: number): Promise<{ id: string; job1: string; job2: string }> {
  const { id, jobId } = await featureWithJob(jobs, n);
  await runJob(jobId, [stepsN(n), GOOD_PLAN, FIX, FINISH], "ready_for_sign_off");
  replies = [rw("Rewritten job 2"), NO_QUESTIONS, farewellScenarios(n)];
  expect((await post(`/v1/jobs/${jobId}/sign-off/approve`)).status).toBe(200);
  const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 2, "job 2 listed");
  const job2 = f.jobs[1].id as string;
  await waitFor(`/v1/jobs/${job2}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
  await runJob(job2, [farewellSteps(n), farewellPlan, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH], "stuck");
  const p = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
  expect(p.paused_job).toEqual({ index: 2, job_id: job2, outcome: "stuck" });
  return { id, job1: jobId, job2 };
}

describe("a paused feature goes on with try again or skip (M60-T3, FR106)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("unknown feature is 404; a feature that is not paused is 409 feature_not_paused", async () => {
    for (const route of ["try-again", "skip"]) {
      const res = await post(`/v1/features/no-such-feature/${route}`);
      expect(res.status).toBe(404);
      expect(((await res.json()) as any).error).toBe("feature_not_found");
    }
    const { id } = await featureWithJob(2, 40);
    for (const route of ["try-again", "skip"]) {
      const res = await post(`/v1/features/${id}/${route}`);
      expect(res.status).toBe(409);
      expect(((await res.json()) as any).error).toBe("feature_not_paused");
    }
    expect((await feature(id)).state).toBe("running");
    featureStore.update(id, { state: "stopped" });
  }, 480000);

  it("M60-AC2: try again makes a new job for the stuck planned job, from the feature branch's latest commit, keeping its approved checks (FR132), and signing it off moves the feature on", async () => {
    const { id, job1, job2 } = await pausedOnJob2(3, 41);
    const tip = git("rev-parse", `ken-code/feature-${id}`);
    expect(tip).toBe(git("rev-parse", `ken-code/${job1}`));
    const before = rewriteCalls().length;
    // FR132: job 2 had its checks approved before it went stuck, so the retry keeps them: no proposal, no wait for approval
    replies = [rw("Rewritten job 2 again"), NO_QUESTIONS];
    const res = await post(`/v1/features/${id}/try-again`);
    expect(res.status).toBe(200);
    const answer = (await res.json()) as any;
    expect(answer.state).toBe("running");
    expect(answer.current_job).toBe(2);
    expect(answer.progress).toBe("job 2 of 3");
    expect(answer.paused_job).toBeUndefined();
    expect(answer.pause_choices).toBeUndefined();
    expect(answer.pause_reason).toBeUndefined();

    const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 3, "retry job listed");
    const retry = f.jobs[2];
    await waitFor(`/v1/jobs/${retry.id}`, (j) => j.state !== "getting_ready", "past getting ready");
    expect(retry.id).not.toBe(job2);
    expect(retry.index).toBe(2);
    expect(f.jobs[1].outcome).toBe("stuck");
    expect(rewriteCalls().length - before).toBe(1);
    const after = await waitFor(`/v1/features/${id}`, () => true, "re-read feature");
    const entry = after.job_requests.filter((r: any) => r.index === 2);
    expect(entry.length).toBe(2);
    expect(entry[1].job_id).toBe(retry.id);
    expect(entry[1].request_rewrite).toEqual({ outcome: "rewritten" });
    expect(entry[1].handoff_note).toContain("approved");
    expect(entry[1].handoff_note).toContain("stuck");
    const job = await waitFor(`/v1/jobs/${retry.id}`, (j) => j.state === "queued", "queued with the approved checks kept");
    expect(job.request).toBe("Rewritten job 2 again");

    // the retry job is queued already (FR132); running it and signing it off moves the feature on to job 3
    replies = [farewellSteps(41), farewellPlan, FAREWELL_FIX, FINISH];
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    await waitFor(`/v1/jobs/${retry.id}`, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    // the retry job's worktree started from the feature branch's latest commit (job 1's approved work)
    expect(((await (await get(`/v1/jobs/${retry.id}`)).json()) as any).worktree.base_commit).toBe(tip);
    replies = [rw("Rewritten job 3"), NO_QUESTIONS, proposalOfJob(3, 41)];
    expect((await post(`/v1/jobs/${retry.id}/sign-off/approve`)).status).toBe(200);
    const g = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 4, "job 3 listed");
    expect(g.current_job).toBe(3);
    expect(g.progress).toBe("job 3 of 3");
    expect(g.state).toBe("running");
    expect(g.jobs[3].index).toBe(3); // a later job after a retry says its plan number
    expect(g.jobs[3].title).toBe("Job 3");
    await waitFor(`/v1/jobs/${g.jobs[3].id}`, (j) => j.state === "waiting_for_you", "job 3 waiting");
    featureStore.update(id, { state: "stopped" });
  }, 600000);

  it("M60-AC3: skip is refused when a later job builds on the paused one, and the feature stays paused", async () => {
    const { id } = await pausedOnJob2(3, 42);
    // job 3 of the plan builds on job 2
    const p = await feature(id);
    expect(p.pause_choices).toEqual(["try_again", "replan", "stop"]);
    const res = await post(`/v1/features/${id}/skip`);
    expect(res.status).toBe(409);
    const body = (await res.json()) as any;
    expect(body.error).toBe("choice_not_offered");
    expect(body.reason).toContain("builds on");
    const after = await feature(id);
    expect(after.state).toBe("paused");
    expect(after.skipped_jobs).toBeUndefined();
    featureStore.update(id, { state: "stopped" });
  }, 600000);

  it("M60-AC3: skip goes on to the next job when nothing builds on the paused one", async () => {
    const { id, jobId } = await featureWithJob(2, 43, true);
    expect((await post(`/v1/jobs/${jobId}/cancel`)).status).toBe(200);
    const p = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(p.pause_choices).toEqual(["try_again", "skip", "replan", "stop"]);
    replies = [rw("Rewritten job 2"), NO_QUESTIONS, proposalOfJob(2, 43)];
    const res = await post(`/v1/features/${id}/skip`);
    expect(res.status).toBe(200);
    const answer = (await res.json()) as any;
    expect(answer.state).toBe("running");
    expect(answer.current_job).toBe(2);
    expect(answer.progress).toBe("job 2 of 2");
    expect(answer.skipped_jobs).toEqual([1]);
    expect(answer.paused_job).toBeUndefined();
    const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 2, "job 2 listed");
    expect(f.jobs[1].index).toBeUndefined();
    await waitFor(`/v1/jobs/${f.jobs[1].id}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
    featureStore.update(id, { state: "stopped" });
  }, 480000);

  it("M60-AC3: skipping the last job makes the feature done", async () => {
    const { id, jobId } = await featureWithJob(1, 44);
    expect((await post(`/v1/jobs/${jobId}/cancel`)).status).toBe(200);
    const p = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(p.pause_choices).toContain("skip");
    const res = await post(`/v1/features/${id}/skip`);
    expect(res.status).toBe(200);
    const answer = (await res.json()) as any;
    expect(answer.state).toBe("done");
    expect(typeof answer.done_at).toBe("string");
    expect(answer.progress).toBe("job 1 of 1");
    expect(answer.skipped_jobs).toEqual([1]);
    expect(answer.pause_choices).toBeUndefined();
    expect((await feature(id)).jobs.length).toBe(1);
  }, 480000);
});
