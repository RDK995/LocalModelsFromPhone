import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { FeatureStore } from "../jobs/featureStore";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";
import { PROVABLE_CHECK_RULE } from "../jobs/provableCheckRule";

/**
 * M63zf-T1 / FR130: every model call that writes checks is told the provable-check rule. Captured through the same HTTP routes the
 * existing tests use, with stubbed models: a job proposal, the FR131 send-back proposal, the feature checks call, its fix-up and a
 * re-plan's checks call.
 */

const base = mkdtempSync(join(tmpdir(), "provable-check-rule-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const system = (r: any): string => String(r.messages?.[0]?.content ?? "");
const everything = (r: any): string => r.messages.map((m: any) => m.content).join("\n");

describe("M63zf-AC1: the rule text names each part", () => {
  it("M63zf-AC1: the rule names reading files, running commands, calling code, and each thing a scenario must not need", () => {
    for (const part of [
      "reading the project's files",
      "running the project's own commands",
      "calling its code",
      "server started and left running",
      "browser",
      "the network",
      "a person looking at something",
    ]) {
      expect(PROVABLE_CHECK_RULE).toContain(part);
    }
  });
});

// ---------------------------------------------------------------- jobs: a job's proposal and the FR131 send-back

const jobsBase = join(base, "jobs-cfg");
mkdirSync(jobsBase, { recursive: true });
const jobReplies: string[] = [];
const jobRequests: any[] = [];
const jobFake = {
  chat: (request: unknown) => {
    jobRequests.push(JSON.parse(JSON.stringify(request)));
    const content = jobReplies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true, done_reason: "stop" };
    })();
  },
} as unknown as OllamaStateClient;
const jobsConfigFile = join(jobsBase, "projects.json");
const jobsDir = join(jobsBase, "jobs");
const worktreesDir = join(jobsBase, "worktrees");
setValidToken("t");
const jobServer = createServer({ ollama: jobFake, port: 0, projects: { configFile: jobsConfigFile }, jobs: { stepDefinitionReview: false, jobsDir, worktreesDir } });
afterAll(() => jobServer.stop(true));
const jobUrl = (p: string) => `http://127.0.0.1:${jobServer.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const jobPost = (path: string, body?: unknown) =>
  fetch(jobUrl(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const jobGet = (path: string) => fetch(jobUrl(path), { headers: auth });

async function waitUntil(id: string, done: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await jobGet(`/v1/jobs/${id}`)).json()) as any;
    if (done(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state} (${JSON.stringify(job.events.map((e: any) => e.kind))}), wanted ${what}`);
    await Bun.sleep(50);
  }
}
const waitForApproval = (id: string, proposals: number) =>
  waitUntil(id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval" && j.proposals.length === proposals, `proposal ${proposals} waiting for approval`);

const noQuestions = JSON.stringify({ questions: [] });
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
const ann = { phrase: "the name {string}", args: ["Ann"] };
const greetThem = { phrase: "I greet them", args: [] as string[] };
const scenario = (name: string, step: string, label = "new") => ({ name, label, given: [ann], when: [greetThem], then: [{ new_step: step }] });
const proposal = (feature: string) => JSON.stringify({ feature, scenarios: [scenario("Shout at Ann", 'the greeting shouts "HELLO, ANN!"')] });
const isProposalRequest = (r: any) => r.format?.properties?.scenarios !== undefined;
const unusable = "{}";
const fourFailures = () => jobReplies.push(unusable, unusable, unusable, unusable);

const jobsProjectFolder = join(jobsBase, "root", "tsdemo");

describe("M63zf-AC1: job proposals carry the rule", () => {
  it("setup: a ready TypeScript project for the jobs", async () => {
    writeFileSync(jobsConfigFile, JSON.stringify({ projects_root: join(jobsBase, "root"), projects: [] }));
    await createProject(jobsConfigFile, { name: "tsdemo", language: "typescript" });
  }, 480000);

  it("M63zf-AC1: a job's first scenario proposal request carries the rule", async () => {
    jobReplies.length = 0;
    jobRequests.length = 0;
    jobReplies.push(noQuestions, proposal("Greeting"), pass);
    const made = (await (await jobPost("/v1/jobs", { project: "tsdemo", request: "shout the greeting" })).json()) as any;
    await waitForApproval(made.id, 1);
    const asked = jobRequests.filter(isProposalRequest);
    expect(asked.length).toBe(1);
    expect(system(asked[0])).toContain(PROVABLE_CHECK_RULE);
  }, 300000);

  it("M63zf-AC1: the proposal request made after the FR131 send-back carries the rule", async () => {
    jobReplies.length = 0;
    jobRequests.length = 0;
    jobReplies.push(noQuestions, proposal("Greeting"), pass);
    const made = (await (await jobPost("/v1/jobs", { project: "tsdemo", request: "shout the greeting again" })).json()) as any;
    await waitForApproval(made.id, 1);
    fourFailures();
    jobReplies.push(proposal("Greeting rewritten"), pass);
    const from = jobRequests.length;
    expect((await jobPost(`/v1/jobs/${made.id}/approve`)).status).toBe(200);
    await waitForApproval(made.id, 2);
    const afterSendBack = jobRequests.slice(from).filter(isProposalRequest);
    expect(afterSendBack.length).toBe(1);
    expect(system(afterSendBack[0])).toContain(PROVABLE_CHECK_RULE);
    expect(everything(afterSendBack[0])).toContain("Rewrite the checks so that a test can prove each one.");
  }, 600000);
});

// ---------------------------------------------------------------- features: checks, fix-up and re-plan checks

const featBase = join(base, "feat-cfg");
mkdirSync(featBase, { recursive: true });
const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const job = (title: string, builds_on: number[] = []) => ({ title, request: `Do the change called ${title}`, builds_on });
const PLAN3 = JSON.stringify({ too_big: false, title: "Shout option", jobs: [job("Job one"), job("Job two", [1]), job("Job three", [2])] });
const featureCheck = (name: string, n: number) => ({
  name,
  job: n,
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: "the greeting is in capital letters" }],
});
const checksOf = (list: Array<[string, number]>) => JSON.stringify({ feature: "Shout option", scenarios: list.map(([n, j]) => featureCheck(n, j)) });
const ALL3 = checksOf([["All one", 1], ["All two", 2], ["All three", 3]]);
const MISSING3 = checksOf([["A one", 1], ["A two", 2]]);
const FIX3 = checksOf([["A three", 3]]);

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
const farewellOf = (n: number) => ({
  name: "Old check two",
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: `the farewell number ${n} for Ann reads "Bye, Ann"` }],
});
const farewellScenarios = (n: number) => JSON.stringify({ feature: "Farewell", scenarios: [farewellOf(n)] });
const farewellSteps = (n: number) =>
  JSON.stringify({
    files: [
      {
        path: "features/steps/farewell.steps.ts",
        content: `import { greet } from "../../src/greet.ts";\n${HEAD}const bye = greet as unknown as (name: string, mode?: string) => string;\nThen("the farewell number ${n} for Ann reads {string}", (expected: string) => {\n  assert.equal(bye("Ann", "bye"), expected);\n});\n`,
      },
    ],
  });
const farewellPlan = JSON.stringify({ tasks: [{ goal: "say goodbye", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Old check two"] }] });
const CHECKS3 = (n: number) => JSON.stringify({ feature: "Shout option", scenarios: [{ ...scenarioN(n), job: 1 }, { ...farewellOf(n), job: 2 }, featureCheck("Old check three", 3)] });
const newList = (n: number) => JSON.stringify({ jobs: [{ title: `New job ${n}`, request: `Do the new change ${n}`, builds_on: [1] }, { title: `New job ${n}b`, request: `Do the other new change ${n}`, builds_on: [1, 2] }] });
const rw = (text: string) => JSON.stringify({ request: text });

let featReplies: string[] = [];
const fake = startFakeOllama({
  installed: [JOB],
  chatReply: () => ({ message: { role: "assistant", content: featReplies.shift() ?? "{}" } }),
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

const featConfigFile = join(featBase, "projects.json");
const featuresDir = join(featBase, "features");
const featureStore = new FeatureStore(featuresDir);
const generations = new GenerationManager(ollama);
const featServer = createServer({
  ollama,
  manager: generations,
  models: new ModelManager(ollama, generations, { pollIntervalMs: 10, maxWaitMs: 5000 }),
  port: 0,
  projects: { configFile: featConfigFile },
  jobs: {
    jobsDir: join(featBase, "jobs"),
    featuresDir,
    worktreesDir: join(featBase, "wt"),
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
afterAll(() => featServer.stop(true));
const featPost = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${featServer.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const featGet = (path: string) => fetch(`http://127.0.0.1:${featServer.port}${path}`, { headers: auth });
async function waitFor(path: string, ok: (v: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 60000;
  for (;;) {
    const v = (await (await featGet(path)).json()) as any;
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`stayed ${v.state}/${v.stage} ${v.pause_reason ?? ""} ${JSON.stringify(v.stuck ?? v.events?.slice(-3))}, wanted ${what}`);
    await Bun.sleep(20);
  }
}
const feature = async (id: string) => (await (await featGet(`/v1/features/${id}`)).json()) as any;
const chatRequests = () => fake.requests.filter((r) => r.path === "/api/chat");
const checksCalls = (marker: string) => chatRequests().filter((r) => String(r.body?.messages?.[0]?.content).includes(marker));

let folder = "";

/** Job 1 of a feature: its checks are written from the plan, the feature waits for plan approval. */
async function newFeatureWaitingForPlan(script: string[]): Promise<string> {
  featReplies = [...script];
  const made = await featPost("/v1/features", { project: "demo", description: "Add a shout option to the greeting" });
  expect(made.status).toBe(201);
  const id = ((await made.json()) as any).id as string;
  await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  featureStore.update(id, { state: "stopped" });
  return id;
}

async function featureWithJob(n: number): Promise<{ id: string; jobId: string }> {
  featReplies = [ENOUGH, PLAN3, CHECKS3(n)];
  const made = await featPost("/v1/features", { project: "demo", description: "Add a shout option" });
  expect(made.status).toBe(201);
  const id = ((await made.json()) as any).id as string;
  await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  featReplies = [rw("Rewritten job 1"), NO_QUESTIONS, scenariosN(n)];
  expect((await featPost(`/v1/features/${id}/plan/approve`)).status).toBe(200);
  const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
  await waitFor(`/v1/jobs/${f.jobs[0].id}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
  return { id, jobId: f.jobs[0].id };
}

async function runJob(jobId: string, scripted: string[], state: "ready_for_sign_off" | "stuck"): Promise<void> {
  featReplies = scripted;
  expect((await featPost(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
  expect((await featPost("/v1/jobs/run-queue")).status).toBe(200);
  const asked = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === state || (j.state === "waiting_for_you" && j.waiting_for === "task_question") || j.state === "stuck", state);
  if (asked.state === state) return;
  if (state !== "stuck") throw new Error(`job ended ${asked.state}: ${JSON.stringify(asked.stuck ?? asked.events?.slice(-4))}`);
  const stop = (asked.task_question.options as string[]).findIndex((o) => o.startsWith("Stop"));
  expect(stop).toBeGreaterThanOrEqual(0);
  expect((await featPost(`/v1/jobs/${jobId}/task-question`, { choice: stop })).status).toBe(200);
  await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "stuck", "stuck");
}

/** Job 1 approved at sign-off, job 2 stuck: the feature is paused on job 2. */
async function pausedOnJob2(n: number): Promise<string> {
  const { id, jobId } = await featureWithJob(n);
  await runJob(jobId, [stepsN(n), GOOD_PLAN, FIX, FINISH], "ready_for_sign_off");
  featReplies = [rw("Rewritten job 2"), NO_QUESTIONS, farewellScenarios(n)];
  expect((await featPost(`/v1/jobs/${jobId}/sign-off/approve`)).status).toBe(200);
  const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 2, "job 2 listed");
  const job2 = f.jobs[1].id as string;
  await waitFor(`/v1/jobs/${job2}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
  await runJob(job2, [farewellSteps(n), farewellPlan, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH], "stuck");
  await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
  return id;
}

describe("M63zf-AC1: feature checks, fix-up and re-plan checks carry the rule", () => {
  it("setup: a ready project that is a git repo for the features", async () => {
    writeFileSync(featConfigFile, JSON.stringify({ projects_root: join(featBase, "root"), projects: [] }));
    await createProject(featConfigFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(featConfigFile, "utf-8")).projects[0].folder as string;
    mkdirSync(join(folder, "src"), { recursive: true });
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63zf-AC1: the feature checks call carries the rule", async () => {
    const before = chatRequests().length;
    await newFeatureWaitingForPlan([ENOUGH, PLAN3, ALL3]);
    const reqs = chatRequests().slice(before);
    const checks = reqs.filter((r) => system(r.body).includes("writing the feature checks"));
    expect(checks.length).toBe(1);
    expect(system(checks[0].body)).toContain(PROVABLE_CHECK_RULE);
  }, 120000);

  it("M63zf-AC1: the checks fix-up call carries the rule", async () => {
    const before = chatRequests().length;
    await newFeatureWaitingForPlan([ENOUGH, PLAN3, MISSING3, MISSING3, MISSING3, FIX3]);
    const reqs = chatRequests().slice(before);
    const fix = reqs.filter((r) => system(r.body).includes("finishing the feature checks"));
    expect(fix.length).toBe(1);
    expect(system(fix[0].body)).toContain(PROVABLE_CHECK_RULE);
  }, 120000);

  it("M63zf-AC1: a re-plan's checks call carries the rule", async () => {
    const id = await pausedOnJob2(61);
    const before = checksCalls("writing the feature checks for the NEW jobs").length;
    featReplies = [newList(1), checksOf([["New check two", 2], ["New check three", 3]])];
    expect((await featPost(`/v1/features/${id}/replan`)).status).toBe(200);
    await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    const calls = checksCalls("writing the feature checks for the NEW jobs");
    expect(calls.length - before).toBeGreaterThanOrEqual(1);
    expect(system(calls[before].body)).toContain(PROVABLE_CHECK_RULE);
    featureStore.update(id, { state: "stopped" });
  }, 600000);
});
