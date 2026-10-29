import { describe, it, expect, afterAll } from "bun:test";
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

import { proposalSchema, checkProposal } from "../jobs/scenarios";

/**
 * M63u / FR119: the checks call's answer form has room for 2 checks per job it is asked about; a single job's own proposal keeps 3.
 */

const base = mkdtempSync(join(tmpdir(), "feature-checks-room-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
/** M63j / FR113: job 1's own feature check ("Kept check one") and job 2's ("Old check two") are the scenarios their proposals carry, word for word, labelled new. */
const scenarioN = (n: number) => ({
  name: "Kept check one",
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
const goodTask = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Kept check one"] };
const GOOD_PLAN = JSON.stringify({ tasks: [goodTask] });
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const FIX = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const FINISH = JSON.stringify({ action: "finish", summary: "done" });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
const featureCheck = (name: string, job: number) => ({
  name,
  job,
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: "the greeting is in capital letters" }],
});
const checksOf = (list: Array<[string, number]>) => JSON.stringify({ feature: "Shout option", scenarios: list.map(([n, j]) => featureCheck(n, j)) });
const PLAN3 = JSON.stringify({
  too_big: false,
  title: "Shout option",
  jobs: [1, 2, 3].map((i) => ({ title: `Job ${i}`, request: `Do the change number ${i}`, builds_on: i === 1 ? [] : [i - 1] })),
});
const CHECKS3 = (n: number) => JSON.stringify({ feature: "Shout option", scenarios: [{ ...scenarioN(n), job: 1 }, { ...farewellOf(n), job: 2 }, featureCheck("Old check three", 3)] });
/** The proposal of a re-planned new job 2: its own check (job 2's entry of the scripted checks reply), word for word. */
const newJob2Proposal = (name: string) => JSON.stringify({ feature: "Farewell", scenarios: [(({ job, ...c }) => c)(featureCheck(name, 2))] });

let replies: string[] = [];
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
const rw = (text: string) => JSON.stringify({ request: text });
const feature = async (id: string) => (await (await get(`/v1/features/${id}`)).json()) as any;

const farewellOf = (n: number) => ({
  name: "Old check two",
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: `the farewell number ${n} for Ann reads "Bye, Ann"` }],
});
const farewellScenarios = (n: number) => JSON.stringify({ feature: "Farewell", scenarios: [farewellOf(n)] });
const farewellSteps = (n: number) => JSON.stringify({
  files: [
    {
      path: "features/steps/farewell.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const bye = greet as unknown as (name: string, mode?: string) => string;\nThen("the farewell number ${n} for Ann reads {string}", (expected: string) => {\n  assert.equal(bye("Ann", "bye"), expected);\n});\n`,
    },
  ],
});
const farewellPlan = JSON.stringify({ tasks: [{ goal: "say goodbye", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Old check two"] }] });

async function featureWithJob(n: number): Promise<{ id: string; jobId: string }> {
  replies = [ENOUGH, PLAN3, CHECKS3(n)];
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

/** Job 1 approved at sign-off, job 2 stuck: the feature is paused on job 2. */
async function pausedOnJob2(n: number): Promise<string> {
  const { id, jobId } = await featureWithJob(n);
  await runJob(jobId, [stepsN(n), GOOD_PLAN, FIX, FINISH], "ready_for_sign_off");
  replies = [rw("Rewritten job 2"), NO_QUESTIONS, farewellScenarios(n)];
  expect((await post(`/v1/jobs/${jobId}/sign-off/approve`)).status).toBe(200);
  const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 2, "job 2 listed");
  const job2 = f.jobs[1].id as string;
  await waitFor(`/v1/jobs/${job2}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
  await runJob(job2, [farewellSteps(n), farewellPlan, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH], "stuck");
  await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
  return id;
}


/** Waits until the re-planned job 2 is made and waits for the owner, so no background call is left over for the next test. */
async function settleNewJob2(id: string): Promise<void> {
  const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 3, "new job 2 listed");
  await waitFor(`/v1/jobs/${f.jobs[2].id}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
}

const newList = (n: number) => JSON.stringify({ jobs: [{ title: `New job ${n}`, request: `Do the new change ${n}`, builds_on: [1] }, { title: `New job ${n}b`, request: `Do the other new change ${n}`, builds_on: [1, 2] }] });
const checksCalls = () => fake.requests.filter((r) => r.path === "/api/chat" && String(r.body?.messages?.[0]?.content).includes("writing the feature checks"));
const text = (r: any) => r.body.messages.map((m: any) => m.content).join("\n");
const planOf = (n: number) =>
  JSON.stringify({ too_big: false, title: "Shout option", jobs: Array.from({ length: n }, (_, i) => ({ title: `Job ${i + 1}`, request: `Do the change number ${i + 1}`, builds_on: i === 0 ? [] : [i] })) });
/** Two checks for the first jobs until `total` checks are written, each naming its job; every job gets at least one. */
const spread = (jobs: number, total: number): Array<[string, number]> =>
  Array.from({ length: total }, (_, i) => [`Room check ${i + 1}`, (i % jobs) + 1] as [string, number]);
const formMax = (r: any) => r.body.format.properties.scenarios.maxItems;
const allChecks = () => fake.requests.filter((r) => r.path === "/api/chat" && r.body?.format?.properties?.scenarios);

async function planWithChecks(jobs: number, total: number): Promise<any> {
  const before = allChecks().length;
  replies = [ENOUGH, planOf(jobs), checksOf(spread(jobs, total))];
  const made = await post("/v1/features", { project: "demo", description: `Add a shout option ${jobs}` });
  expect(made.status).toBe(201);
  const id = ((await made.json()) as any).id as string;
  const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  const reqs = allChecks().slice(before);
  expect(reqs.length).toBe(1);
  featureStore.update(id, { state: "stopped" });
  return { f, max: formMax(reqs[0]) };
}

describe("room for 2 checks per job (M63u, FR119)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63u-AC1: a 4-job plan answered with 6 checks is accepted and reaches plan approval", async () => {
    const { f } = await planWithChecks(4, 6);
    expect(f.plan.checks.scenarios.length).toBe(6);
    expect(new Set(f.plan.check_jobs)).toEqual(new Set([1, 2, 3, 4]));
  });

  it("M63u-AC1: a 6-job plan answered with 12 checks is accepted and reaches plan approval", async () => {
    const { f } = await planWithChecks(6, 12);
    expect(f.plan.checks.scenarios.length).toBe(12);
    expect(new Set(f.plan.check_jobs)).toEqual(new Set([1, 2, 3, 4, 5, 6]));
  });

  it("M63u-AC2: the checks form allows 2 per job asked about (8 for 4 jobs, 12 for 6 jobs)", async () => {
    expect((await planWithChecks(4, 6)).max).toBe(8);
    expect((await planWithChecks(6, 12)).max).toBe(12);
  });

  it("M63u-AC2: the fix-up form is sized to the jobs it asks about", async () => {
    const before = allChecks().length;
    const miss = checksOf([["A one", 1], ["A two", 2]]);
    replies = [ENOUGH, planOf(3), miss, miss, miss, checksOf([["A three", 3]])];
    const made = await post("/v1/features", { project: "demo", description: "Add a shout option fixup" });
    const id = ((await made.json()) as any).id as string;
    await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    const reqs = allChecks().slice(before);
    // FR119: the first answer saves jobs 1 and 2, so the two retries and the fix-up all ask only about job 3 (room for 2).
    expect(reqs.map(formMax)).toEqual([6, 2, 2, 2]);
    featureStore.update(id, { state: "stopped" });
  });

  it("M63u-AC2: the re-plan checks form is sized to the new jobs", async () => {
    const id = await pausedOnJob2(63);
    const calls = checksCalls().length;
    replies = [newList(2), checksOf([["New check two", 2], ["New check three", 3]])];
    expect((await post(`/v1/features/${id}/replan`)).status).toBe(200);
    await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(formMax(checksCalls()[calls])).toBe(4);
    replies = [rw("Rewritten new job 2"), NO_QUESTIONS, newJob2Proposal("New check two")];
    expect((await post(`/v1/features/${id}/plan/approve`)).status).toBe(200);
    await settleNewJob2(id);
    featureStore.update(id, { state: "stopped" });
  }, 600000);

  it("M63u-AC2: a single job's own scenario proposal keeps its limit of 3", () => {
    expect((proposalSchema(["the name {string}"]).properties as any).scenarios.maxItems).toBe(3);
    const four = { feature: "F", scenarios: [1, 2, 3, 4].map((i) => ({ name: `s${i}`, label: "new", given: [{ new_step: `a ${i}` }], when: [{ new_step: `b ${i}` }], then: [{ new_step: `c ${i}` }] })) };
    const r = checkProposal(four, [], []);
    expect(r.ok === true).toBe(false);
  });
});
