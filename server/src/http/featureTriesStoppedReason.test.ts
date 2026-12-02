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
 * M63zh / FR133: a feature job that ends stuck, not agreed or thrown away records in plain words why that try stopped; every try stays in the record (FR108).
 */

const base = mkdtempSync(join(tmpdir(), "feature-tries-stopped-"));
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

describe("a feature's job entry says why that try stopped (M63zh, FR133)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63zh-AC2: a stuck job's entry carries outcome, ended_at and the stopped_reason words; M63zh-AC3: try again keeps that entry unchanged and adds a second for the same plan index", async () => {
    const { id, jobId } = await featureWithJob(2, 50);
    await runJob(jobId, [stepsN(50), GOOD_PLAN, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH], "stuck");
    const paused = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    const stuckJob = (await (await get(`/v1/jobs/${jobId}`)).json()) as any;
    const first = paused.jobs[0];
    expect(first.outcome).toBe("stuck");
    expect(typeof first.ended_at).toBe("string");
    const reason = String(stuckJob.stuck.reason);
    expect(first.stopped_reason).toBe(reason.endsWith(".") ? `Stuck: ${reason}` : `Stuck: ${reason}.`);
    expect(first.stopped_reason).not.toContain("Job 1");
    // pause_reason keeps its own wording
    expect(paused.pause_reason).toStartWith("Job 1 (Job 1) is stuck: ");

    replies = [rw("Rewritten job 1 again"), NO_QUESTIONS];
    expect((await post(`/v1/features/${id}/try-again`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 2, "retry job listed");
    expect(f.jobs[0]).toEqual(first);
    expect(f.jobs[1].id).not.toBe(first.id);
    expect(f.jobs[1].index).toBe(1);
    expect(f.jobs[1].stopped_reason).toBeUndefined();
    await waitFor(`/v1/jobs/${f.jobs[1].id}`, (j) => j.state !== "getting_ready", "past getting ready");
    featureStore.update(id, { state: "stopped" });
  }, 600000);

  it("M63zh-AC2: a thrown-away job's entry says 'Thrown away.'", async () => {
    const { id, jobId } = await featureWithJob(2, 51, true);
    expect((await post(`/v1/jobs/${jobId}/cancel`)).status).toBe(200);
    const p = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(p.jobs[0].outcome).toBe("thrown_away");
    expect(p.jobs[0].stopped_reason).toBe("Thrown away.");
    expect(p.pause_reason).toBe("Job 1 (Job 1) was thrown away.");
    featureStore.update(id, { state: "stopped" });
  }, 480000);
});
