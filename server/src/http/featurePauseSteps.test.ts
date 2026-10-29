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
 * M63o / FR116: every place that pauses a feature records the step that failed, the choices it offers and the suggested one. A scripted fake Ollama, the starter-kit project.
 */

const base = mkdtempSync(join(tmpdir(), "feature-pause-steps-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const scenarioN = (n: number) => ({
  name: "Shout at Ann",
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: `the loud greeting number ${n} reads "HELLO, ANN!"` }],
});
const scenariosN = (n: number) => JSON.stringify({ feature: "Greeting", scenarios: [scenarioN(n)] });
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
/** M63j / FR113: job 1's own feature check is `scenarioN(n)` and job 2's is `farewellOf(n)`, word for word, so their proposals carry them. */
const planOf = (jobs: number, n: number, independent = false) =>
  JSON.stringify({
    too_big: false,
    title: "Shout option",
    jobs: Array.from({ length: jobs }, (_, i) => ({ title: `Job ${i + 1}`, request: `Do the change number ${i + 1}`, builds_on: i === 0 || independent ? [] : [i] })),
    checks: { feature: "Shout option", scenarios: [scenarioN(n), farewellOf(n)] },
  });

let replies: string[] = [];

/** M63h / FR112: a plan reply is followed by its checks call; the checks reply is the plan's old `checks`, each check naming its job (round-robin over the jobs). */
const planAndChecks = (plan: string): string[] => {
  const { checks, jobs } = JSON.parse(plan);
  const n = jobs.length;
  const perJob = new Array<number>(n + 1).fill(0);
  const scenarios: any[] = [];
  const put = (s: any, job: number) => {
    if (perJob[job] < 2) {
      perJob[job]++;
      scenarios.push({ ...s, job });
    }
  };
  checks.scenarios.forEach((s: any, i: number) => put(s, (i % n) + 1));
  for (let j = 1; j <= n; j++) if (perJob[j] === 0) put({ ...checks.scenarios[0], name: `${checks.scenarios[0].name} (job ${j})` }, j);
  return [plan, JSON.stringify({ feature: checks.feature, scenarios })];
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
const farewellOf = (n: number, name = "Say goodbye") => ({
  name,
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: `the farewell number ${n} for Ann reads "Bye, Ann"` }],
});
const farewellScenarios = (n: number, name = "Say goodbye") => JSON.stringify({ feature: "Farewell", scenarios: [farewellOf(n, name)] });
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
  replies = [rw("Rewritten job 1"), NO_QUESTIONS, scenariosN(n)];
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

const newList = (n: number) => JSON.stringify({ jobs: [{ title: `New job ${n}`, request: `Do the new change ${n}`, builds_on: [1] }, { title: `New job ${n}b`, request: `Do the other new change ${n}`, builds_on: [1, 2] }] });
/** M63i / FR112: the checks reply to a re-plan: one check for each new job from..from+count-1, named with `tag` so it is unique. */
const newChecks = (from: number, count: number, tag: string, n: number) =>
  JSON.stringify({
    feature: "Shout option",
    scenarios: Array.from({ length: count }, (_, i) => ({ ...farewellOf(n, `New check ${tag} for job ${from + i}`), job: from + i })),
  });
const replanCalls = () => fake.requests.filter((r) => r.path === "/api/chat" && String(r.body?.messages?.[0]?.content).includes("re-planning part of a feature"));

/** Every pause driven below: [what, feature as served]. */
const seen: Array<[string, any]> = [];
const record = (what: string, f: any) => void seen.push([what, f]);

/** A feature whose job 1 is ready for sign-off (job 2 is planned after it). */
async function readyJob1(n: number): Promise<{ id: string; jobId: string }> {
  const { id, jobId } = await featureWithJob(2, n);
  await runJob(jobId, [stepsN(n), GOOD_PLAN, FIX, FINISH], "ready_for_sign_off");
  return { id, jobId };
}

describe("every pause offers a way on (M63o, FR116)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63o-AC1: a question call that fails its attempts pauses naming the question step and why, with try again, carry on without it and stop", async () => {
    replies = ["{}", "{}", "{}"];
    const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
    const id = ((await made.json()) as any).id as string;
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(f.pause_reason).toContain("question");
    expect(f.pause_reason).toContain("did not fit the expected form 3 times");
    expect(f.pause_step).toBe("questions");
    expect(f.pause_choices).toEqual(["try_again", "carry_on", "stop"]);
    expect(f.pause_suggested).toBe("try_again");
    record("questions", f);
    featureStore.update(id, { state: "stopped" });
  }, 120000);

  it("M63o-AC2: a plan call that fails its attempts pauses naming the plan step and why, with try again and stop only", async () => {
    replies = [ENOUGH, "{}", "{}", "{}"];
    const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
    const id = ((await made.json()) as any).id as string;
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(f.pause_reason).toContain("plan");
    expect(f.pause_reason).toContain("did not fit the expected form 3 times");
    expect(f.pause_step).toBe("plan");
    expect(f.pause_choices).toEqual(["try_again", "stop"]);
    expect(f.pause_suggested).toBe("try_again");
    record("plan", f);
    featureStore.update(id, { state: "stopped" });
  }, 120000);

  it("M63o-AC2 / AC3: a re-planned list rejected 3 times pauses at the re-plan step with try again and stop only (the job's own choices are gone)", async () => {
    const { id } = await pausedOnJob2(3, 61);
    replies = [newList(1), newChecks(2, 2, "1", 61)];
    expect((await post(`/v1/features/${id}/replan`)).status).toBe(200);
    for (let k = 1; k <= 3; k++) {
      await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
      replies = [newList(k + 1), newChecks(2, 2, String(k + 1), 61)];
      expect((await post(`/v1/features/${id}/plan/reject`, { note: `Not that, try ${k}` })).status).toBe(200);
    }
    const f = await feature(id);
    expect(f.state).toBe("paused");
    expect(f.pause_reason).toBeTruthy();
    expect(f.pause_step).toBe("re_plan");
    expect(f.pause_choices).toEqual(["try_again", "stop"]);
    expect(f.pause_suggested).toBe("try_again");
    record("re_plan rejected", f);
    featureStore.update(id, { state: "stopped" });
  }, 600000);

  it("M63o-AC2 / AC3: a re-plan call whose reply never fits pauses at the re-plan step with try again and stop only, naming why", async () => {
    const { id } = await pausedOnJob2(3, 62);
    replies = ["{}", "{}", "{}"];
    expect((await post(`/v1/features/${id}/replan`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(f.pause_reason).toContain("did not fit the expected form 3 times");
    expect(f.pause_step).toBe("re_plan");
    expect(f.pause_choices).toEqual(["try_again", "stop"]);
    expect(f.pause_suggested).toBe("try_again");
    record("re_plan never fits", f);
    featureStore.update(id, { state: "stopped" });
  }, 600000);

  it("M63o-AC2: a failed fast-forward pauses naming the fast-forward step and why, with try again and stop only", async () => {
    const { id, jobId } = await readyJob1(63);
    const empty = git("hash-object", "-t", "tree", "/dev/null");
    const stray = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit-tree", empty, "-m", "unrelated"], { cwd: folder, encoding: "utf-8" }).stdout.trim();
    git("update-ref", `refs/heads/ken-code/feature-${id}`, stray);
    expect((await post(`/v1/jobs/${jobId}/sign-off/approve`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(f.pause_reason).toContain("could not be moved on");
    expect(f.pause_step).toBe("fast_forward");
    expect(f.pause_choices).toEqual(["try_again", "stop"]);
    expect(f.pause_suggested).toBe("try_again");
    record("fast_forward", f);
    featureStore.update(id, { state: "stopped" });
  }, 600000);

  it("M63o-AC3: a feature job that did not finish pauses at the job step and keeps FR106's choices", async () => {
    const { id } = await pausedOnJob2(3, 64);
    const f = await feature(id);
    expect(f.pause_step).toBe("job");
    // job 3 builds on job 2, so no skip
    expect(f.pause_choices).toEqual(["try_again", "replan", "stop"]);
    expect(f.pause_suggested).toBe("try_again");
    record("job", f);
    featureStore.update(id, { state: "stopped" });
  }, 600000);

  it("M63o-AC3: a job-request rewrite that fails its attempts does not pause the feature; the planned request is used", async () => {
    const { id, jobId } = await readyJob1(65);
    replies = ["{}", "{}", "{}", NO_QUESTIONS, farewellScenarios(65)];
    expect((await post(`/v1/jobs/${jobId}/sign-off/approve`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 2, "job 2 listed");
    const made = await waitFor(`/v1/jobs/${f.jobs[1].id}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
    expect(made.request).toBe("Do the change number 2");
    const after = await feature(id);
    expect(after.state).toBe("running");
    expect(after.pause_step).toBeUndefined();
    expect(after.pause_choices).toBeUndefined();
    featureStore.update(id, { state: "stopped" });
  }, 600000);

  it("M63o-AC3: every pause driven above offers try again and never only stop or nothing", () => {
    expect(seen.map(([what]) => what)).toEqual(["questions", "plan", "re_plan rejected", "re_plan never fits", "fast_forward", "job"]);
    for (const [what, f] of seen) {
      expect(f.state, what).toBe("paused");
      expect(f.pause_step, what).toBeTruthy();
      expect(f.pause_choices, what).toContain("try_again");
      expect(f.pause_choices, what).not.toEqual(["stop"]);
      expect(f.pause_suggested, what).toBe("try_again");
    }
  });
});
