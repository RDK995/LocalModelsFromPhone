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

/**
 * M63w / FR120: whenever a feature-model answer is turned down (questions, plan, checks, fix-up, re-plan, re-plan checks), the feature
 * record keeps its full text, the model's thinking and the reason; accepted answers add nothing. Over HTTP with a scripted fake Ollama
 * that streams thinking.
 */

const base = mkdtempSync(join(tmpdir(), "feature-turned-down-"));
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
/** Every chat call in order: `contents[n]` is what call n answered, and its streamed thinking is `think-n`. */
const contents: string[] = [];
const fake = startFakeOllama({
  installed: [JOB],
  chatReply: () => {
    const content = replies.shift() ?? "{}";
    contents.push(content);
    return { message: { role: "assistant", content } };
  },
  chatChunks: () => ({ chunks: [{ thinking: `think-${contents.length - 1}` }] }),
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


/** M63w-AC1 / FR120: one turned-down entry is the full answer text, that call's own thinking and a plain reason. */
function expectTurnedDown(entry: any, step: string, attempt: number, answer: string): void {
  expect(entry.step).toBe(step);
  expect(entry.attempt).toBe(attempt);
  expect(entry.answer).toBe(answer);
  expect(typeof entry.at).toBe("string");
  const n = Number(/^think-(\d+)$/.exec(entry.thinking)?.[1]);
  expect(Number.isInteger(n)).toBe(true);
  expect(contents[n]).toBe(answer);
  expect(entry.reason.length).toBeGreaterThan(0);
}
const sentToModel = (words: string) => fake.requests.some((r) => r.path === "/api/chat" && (r.body?.messages ?? []).some((m: any) => String(m.content).includes(words)));
const stopFeature = (id: string) => featureStore.update(id, { state: "stopped" });
const startFeature = async (script: string[]): Promise<string> => {
  replies = [...script];
  const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
  if (made.status !== 201) throw new Error(`${made.status} ${await made.text()}`);
  return ((await made.json()) as any).id as string;
};
const q1 = JSON.stringify({ enough: false, questions: [{ question: "Which greeting?", options: [{ label: "Yes", suggested: true }, { label: "No", suggested: false }] }] });
const ALL3 = checksOf([["All one", 1], ["All two", 2], ["All three", 3]]);
const MISSING3 = checksOf([["A one", 1], ["A two", 2]]);
const FIX3 = checksOf([["A three", 3]]);
const FIX_JOB2 = checksOf([["Again two", 2]]);

describe("a turned-down feature-model answer is kept in the record (M63w, FR120)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63w-AC1: accepted answers add no turned-down entry and the record is as before", async () => {
    const id = await startFeature([ENOUGH, PLAN3, ALL3]);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(f.turned_down ?? []).toEqual([]);
    expect(f.model_calls.length).toBe(3);
    expect(f.checks_proposals.map((p: any) => p.accepted)).toEqual([true]);
    expect(f.plan.check_jobs).toEqual([1, 2, 3]);
    stopFeature(id);
  });

  it("M63w-AC1: a question-round answer that does not fit is kept with its text, thinking and reason", async () => {
    const id = await startFeature(["not json at all", q1]);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_you", "waiting_for_you");
    expect(f.turned_down.length).toBe(1);
    expectTurnedDown(f.turned_down[0], "questions", 1, "not json at all");
    expect(sentToModel(`That reply did not fit the form: ${f.turned_down[0].reason}.`)).toBe(true);
    expect(f.questions.length).toBe(1);
    expect(f.model_calls.length).toBe(2);
    stopFeature(id);
  });

  it("M63w-AC1: a plan answer that does not fit is kept; the accepted plan and checks add nothing", async () => {
    const id = await startFeature([ENOUGH, "{}", PLAN3, ALL3]);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(f.turned_down.length).toBe(1);
    expectTurnedDown(f.turned_down[0], "plan", 1, "{}");
    expect(sentToModel(`That answer did not fit the form: ${f.turned_down[0].reason}.`)).toBe(true);
    expect(f.plan.jobs.length).toBe(3);
    stopFeature(id);
  });

  it("M63w-AC1: a checks answer that is partly valid is kept as turned down with the reason the record gives", async () => {
    const id = await startFeature([ENOUGH, PLAN3, MISSING3, FIX3]);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(f.turned_down.length).toBe(1);
    expectTurnedDown(f.turned_down[0], "checks", 1, MISSING3);
    expect(f.turned_down[0].reason).toBe(f.checks_proposals[0].detail);
    expect(f.checks_proposals.map((p: any) => p.accepted)).toEqual([false, true]);
    stopFeature(id);
  });

  it("M63w-AC1: a fix-up answer that is turned down is kept after the three checks answers that led to it", async () => {
    const id = await startFeature([ENOUGH, PLAN3, MISSING3, MISSING3, MISSING3, FIX_JOB2, FIX3]);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(f.turned_down.map((e: any) => [e.step, e.attempt])).toEqual([["checks", 1], ["checks", 2], ["checks", 3], ["fixup", 1]]);
    const fix = f.turned_down[3];
    expectTurnedDown(fix, "fixup", 1, FIX_JOB2);
    expect(fix.reason).toBe(f.checks_proposals.filter((p: any) => p.fixup)[0].detail);
    stopFeature(id);
  });

  it("M63w-AC1: re-plan and re-plan checks answers that are turned down are kept", async () => {
    const id = await pausedOnJob2(71);
    const wrong = checksOf([["Wrong job", 1], ["New check three", 3]]);
    replies = ["{}", newList(1), wrong, checksOf([["New check two", 2]])];
    expect((await post(`/v1/features/${id}/replan`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(f.turned_down.map((e: any) => [e.step, e.attempt])).toEqual([["re_plan", 1], ["re_plan_checks", 1]]);
    expectTurnedDown(f.turned_down[0], "re_plan", 1, "{}");
    expect(sentToModel(`That answer did not fit the form: ${f.turned_down[0].reason}.`)).toBe(true);
    expectTurnedDown(f.turned_down[1], "re_plan_checks", 1, wrong);
    expect(f.turned_down[1].reason).toContain("names job 1");
    stopFeature(id);
  }, 600000);

  it("M63w-C1: a checks answer turned down as a whole that still leaves every job with saved checks is kept", async () => {
    const extra = checksOf([["All one", 1], ["All two", 2], ["All three", 3], ["Stray", 9]]);
    const id = await startFeature([ENOUGH, PLAN3, extra]);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(f.checks_proposals.map((p: any) => p.accepted)).toEqual([false]);
    expect(f.turned_down.length).toBe(1);
    expectTurnedDown(f.turned_down[0], "checks", 1, extra);
    expect(f.turned_down[0].reason).toBe(f.checks_proposals[0].detail);
    expect(f.plan.check_jobs).toEqual([1, 2, 3]);
    stopFeature(id);
  });

  it("M63w-C1: a fix-up answer turned down as a whole that still leaves every asked job with saved checks is kept", async () => {
    const extra = checksOf([["A three", 3], ["Stray", 9]]);
    const id = await startFeature([ENOUGH, PLAN3, MISSING3, MISSING3, MISSING3, extra]);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(f.turned_down.map((e: any) => [e.step, e.attempt])).toEqual([["checks", 1], ["checks", 2], ["checks", 3], ["fixup", 1]]);
    expectTurnedDown(f.turned_down[3], "fixup", 1, extra);
    expect(f.turned_down[3].reason).toBe(f.checks_proposals.filter((p: any) => p.fixup)[0].detail);
    expect(f.plan.check_jobs).toEqual([1, 2, 3]);
    stopFeature(id);
  });

  it("M63w-C1: a re-plan checks answer turned down as a whole that still leaves every new job with saved checks is kept", async () => {
    const id = await pausedOnJob2(72);
    const extra = checksOf([["New check two", 2], ["New check three", 3], ["Wrong job", 1]]);
    replies = [newList(2), extra];
    expect((await post(`/v1/features/${id}/replan`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(f.turned_down.map((e: any) => [e.step, e.attempt])).toEqual([["re_plan_checks", 1]]);
    expectTurnedDown(f.turned_down[0], "re_plan_checks", 1, extra);
    expect(f.turned_down[0].reason).toBe(f.checks_proposals[f.checks_proposals.length - 1].detail);
    expect(f.replan.proposed_checks.check_jobs).toEqual([2, 3]);
    stopFeature(id);
  }, 600000);
});
