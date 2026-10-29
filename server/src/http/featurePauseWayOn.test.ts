import { describe, it, expect, afterAll } from "bun:test";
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

/**
 * M63o / FR116 (routes): at every pause, try again re-runs the step that failed, carry on without it works at the question step, and each choice is kept in pause_decisions. A scripted fake Ollama, the starter-kit project.
 */

const base = mkdtempSync(join(tmpdir(), "feature-pause-way-on-"));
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


/** A feature whose job 1 is ready for sign-off (job 2 is planned after it). */
async function readyJob1(n: number): Promise<{ id: string; jobId: string }> {
  const { id, jobId } = await featureWithJob(2, n);
  await runJob(jobId, [stepsN(n), GOOD_PLAN, FIX, FINISH], "ready_for_sign_off");
  return { id, jobId };
}
const lastDecision = (f: any) => (f.pause_decisions ?? []).at(-1);
const askOf = (label: string) => JSON.stringify({ enough: false, questions: [{ question: label, options: [{ label: "Yes please", suggested: true }, { label: "No thanks", suggested: false }] }] });
const chatCalls = () => fake.requests.filter((r) => r.path === "/api/chat").length;
const stop = (id: string) => void featureStore.update(id, { state: "stopped" });
async function newFeature(first: string[]): Promise<string> {
  replies = first;
  const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
  return ((await made.json()) as any).id as string;
}

describe("a pause offers a way on, and the routes take it (M63o, FR116)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63o-AC1: try again at a failed question call asks again with 3 fresh attempts and records the choice", async () => {
    const id = await newFeature(["{}", "{}", "{}"]);
    const paused = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(paused.pause_step).toBe("questions");
    const before = chatCalls();
    replies = ["{}", "{}", askOf("Which way?")];
    const res = await post(`/v1/features/${id}/try-again`);
    expect(res.status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_you", "waiting_for_you");
    expect(chatCalls() - before).toBe(3);
    expect(f.questions[0].question).toBe("Which way?");
    expect(f.pause_step).toBeUndefined();
    expect(f.pause_choices).toBeUndefined();
    expect(lastDecision(f)).toMatchObject({ step: "questions", choice: "try_again" });
    stop(id);
  }, 120000);

  it("M63o-AC1: carry on without the questions plans with the answers so far and records the choice", async () => {
    const id = await newFeature([askOf("Shout loudly?")]);
    await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_you", "waiting_for_you");
    replies = ["{}", "{}", "{}"];
    expect((await post(`/v1/features/${id}/answers`, { answer: "No thanks" })).status).toBe(200);
    const paused = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(paused.pause_step).toBe("questions");
    replies = planAndChecks(planOf(2, 71));
    const res = await post(`/v1/features/${id}/carry-on`);
    expect(res.status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(f.questions_ended.by).toBe("owner");
    expect(f.pause_step).toBeUndefined();
    expect(lastDecision(f)).toMatchObject({ step: "questions", choice: "carry_on" });
    const planCall = fake.requests.filter((r) => r.path === "/api/chat").some((r) => (r.body?.messages ?? []).some((m: any) => String(m.content).includes("Shout loudly?") && String(m.content).includes("No thanks")));
    expect(planCall).toBe(true);
    stop(id);
  }, 120000);

  it("M63o-AC1: stop at a failed question call records the stop choice", async () => {
    const id = await newFeature(["{}", "{}", "{}"]);
    await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect((await post(`/v1/features/${id}/stop`)).status).toBe(200);
    const f = await feature(id);
    expect(f.state).toBe("stopped");
    expect(lastDecision(f)).toMatchObject({ step: "questions", choice: "stop" });
  }, 120000);

  it("M63o-AC2: try again at a failed plan call plans again with 3 fresh attempts and records the choice; carry on is refused", async () => {
    const id = await newFeature([ENOUGH, "{}", "{}", "{}"]);
    const paused = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(paused.pause_step).toBe("plan");
    const refused = await post(`/v1/features/${id}/carry-on`);
    expect(refused.status).toBe(409);
    expect(((await refused.json()) as any).error).toBe("nothing_to_carry_on");
    replies = ["{}", "{}", ...planAndChecks(planOf(2, 72))];
    expect((await post(`/v1/features/${id}/try-again`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(f.pause_step).toBeUndefined();
    expect(lastDecision(f)).toMatchObject({ step: "plan", choice: "try_again" });
    stop(id);
  }, 120000);

  it("M63o-AC2: try again at a re-plan call that never fits re-plans from the paused job", async () => {
    const { id } = await pausedOnJob2(3, 73);
    replies = ["{}", "{}", "{}"];
    expect((await post(`/v1/features/${id}/replan`)).status).toBe(200);
    const paused = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused" && x.pause_step === "re_plan", "paused at re_plan");
    expect(paused.pause_choices).toEqual(["try_again", "stop"]);
    const before = replanCalls().length;
    replies = [newList(1), newChecks(2, 2, "1", 73)];
    expect((await post(`/v1/features/${id}/try-again`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(replanCalls().length).toBeGreaterThan(before);
    expect(f.replan.from_index).toBe(2);
    expect(f.replan.rejections).toEqual([]);
    expect(f.replan.proposed).toHaveLength(2);
    expect(f.pause_step).toBeUndefined();
    expect(lastDecision(f)).toMatchObject({ step: "re_plan", choice: "try_again" });
    stop(id);
  }, 600000);

  it("M63o-AC2: try again at a re-plan rejected 3 times re-plans with fresh rejections", async () => {
    const { id } = await pausedOnJob2(3, 74);
    replies = [newList(1), newChecks(2, 2, "1", 74)];
    expect((await post(`/v1/features/${id}/replan`)).status).toBe(200);
    for (let k = 1; k <= 3; k++) {
      await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
      replies = [newList(k + 1), newChecks(2, 2, String(k + 1), 74)];
      expect((await post(`/v1/features/${id}/plan/reject`, { note: `Not that, try ${k}` })).status).toBe(200);
    }
    expect((await feature(id)).pause_step).toBe("re_plan");
    replies = [newList(9), newChecks(2, 2, "9", 74)];
    expect((await post(`/v1/features/${id}/try-again`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval" && x.replan?.proposed, "a new re-planned list");
    expect(f.replan.from_index).toBe(2);
    expect(f.replan.rejections).toEqual([]);
    expect(lastDecision(f)).toMatchObject({ step: "re_plan", choice: "try_again" });
    stop(id);
  }, 600000);

  it("M63o-AC2: try again at a failed fast-forward tries it again and goes on to the next job", async () => {
    const { id, jobId } = await readyJob1(75);
    const branch = `refs/heads/ken-code/feature-${id}`;
    const good = git("rev-parse", branch);
    const empty = git("hash-object", "-t", "tree", "/dev/null");
    const stray = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit-tree", empty, "-m", "unrelated"], { cwd: folder, encoding: "utf-8" }).stdout.trim();
    git("update-ref", branch, stray);
    expect((await post(`/v1/jobs/${jobId}/sign-off/approve`)).status).toBe(200);
    const paused = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(paused.pause_step).toBe("fast_forward");
    git("update-ref", branch, good);
    replies = [rw("Rewritten job 2"), NO_QUESTIONS, farewellScenarios(75)];
    expect((await post(`/v1/features/${id}/try-again`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 2, "job 2 listed");
    expect(f.state).toBe("running");
    expect(f.pause_step).toBeUndefined();
    expect(git("rev-parse", branch)).not.toBe(good);
    expect(lastDecision(f)).toMatchObject({ step: "fast_forward", choice: "try_again" });
    stop(id);
  }, 600000);

  it("M63o-AC2: a feature whose branch could not be made pauses at make_job and try again makes the branch and the first job", async () => {
    const id = await newFeature([ENOUGH, ...planAndChecks(planOf(2, 76))]);
    await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    renameSync(folder, `${folder}.gone`);
    const refused = await post(`/v1/features/${id}/plan/approve`);
    expect(refused.status).toBe(409);
    renameSync(`${folder}.gone`, folder);
    const paused = await feature(id);
    expect(paused.state).toBe("paused");
    expect(paused.pause_step).toBe("make_job");
    expect(paused.pause_choices).toEqual(["try_again", "stop"]);
    expect(paused.branch).toBeUndefined();
    replies = [rw("Rewritten job 1"), NO_QUESTIONS, scenariosN(76)];
    expect((await post(`/v1/features/${id}/try-again`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
    expect(f.state).toBe("running");
    expect(f.branch).toBeTruthy();
    expect(f.pause_step).toBeUndefined();
    expect(lastDecision(f)).toMatchObject({ step: "make_job", choice: "try_again" });
    stop(id);
  }, 600000);
});
