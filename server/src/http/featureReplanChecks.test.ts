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
 * M63i / FR112: re-plan the rest keeps the approved jobs' checks and writes checks for the new jobs only, over HTTP with a scripted fake Ollama.
 */

const base = mkdtempSync(join(tmpdir(), "feature-replan-checks-"));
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

describe("re-plan the rest writes checks for the new jobs only (M63i, FR112)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63i-AC1: the checks call gets the whole list and the kept checks, refuses kept jobs and kept names, and the approved plan keeps job 1's check unchanged", async () => {
    const id = await pausedOnJob2(61);
    const before = await feature(id);
    expect(before.plan.check_jobs).toEqual([1, 2, 3]);
    const calls = checksCalls().length;
    // refused: names kept job 1; refused: reuses a kept name; then good
    // FR119: job 3's check is saved from the first answer, so the retries ask only for job 2 and answer only job 2.
    replies = [newList(1), checksOf([["Wrong job", 1], ["New check three", 3]]), checksOf([["Kept check one", 2]]), checksOf([["New check two", 2]])];
    expect((await post(`/v1/features/${id}/replan`)).status).toBe(200);
    const waiting = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(checksCalls().length - calls).toBe(3);
    const first = checksCalls()[calls];
    const asked = text(first);
    expect(asked).toContain("1. Job 1:");
    expect(asked).toContain("2. New job 1:");
    expect(asked).toContain("3. New job 1b:");
    expect(asked).not.toContain("Old check two");
    expect(asked).toContain("Kept check one");
    expect(asked).toContain("kept unchanged");
    expect(asked).toContain("ONLY for jobs 2 to 3");
    const second = text(checksCalls()[calls + 1]);
    expect(second).toContain('check "Wrong job" names job 1, which is not a new job (2 to 3)');
    expect(second).toContain("The last answer was turned down:");
    expect(text(checksCalls()[calls + 2])).toContain("two feature checks have the same name");
    expect(waiting.plan).toEqual(before.plan);

    replies = [rw("Rewritten new job 2"), NO_QUESTIONS, newJob2Proposal("New check two")];
    const approved = await post(`/v1/features/${id}/plan/approve`);
    expect(approved.status).toBe(200);
    const ok = (await approved.json()) as any;
    expect(ok.plan.checks.scenarios[0]).toEqual(before.plan.checks.scenarios[0]);
    expect(ok.plan.checks.scenarios.map((s: any) => s.name)).toEqual(["Kept check one", "New check two", "New check three"]);
    expect(ok.plan.check_jobs).toEqual([1, 2, 3]);
    expect(ok.plan.checks_feature).toContain("Scenario: New check two");
    expect(ok.plan.checks_feature).toContain("Scenario: Kept check one");
    expect(ok.plan.checks_text).toContain("New check three");
    await settleNewJob2(id);
    featureStore.update(id, { state: "stopped" });
  }, 600000);

  it("M63i-AC2: dropped jobs' checks go, list and checks wait together, the record holds the call and proposal; a rejection re-runs both calls", async () => {
    const id = await pausedOnJob2(62);
    const before = await feature(id);
    replies = [newList(1), checksOf([["Fresh check two", 2], ["Fresh check three", 3]])];
    expect((await post(`/v1/features/${id}/replan`)).status).toBe(200);
    const waiting = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(waiting.replan.proposed.length).toBe(2);
    expect(waiting.replan.proposed_checks.check_jobs).toEqual([2, 3]);
    expect(waiting.replan.proposed_checks.proposal.scenarios.map((s: any) => s.name)).toEqual(["Fresh check two", "Fresh check three"]);
    expect(waiting.plan).toEqual(before.plan);
    expect(waiting.checks_proposals.at(-1).replan_from).toBe(2);
    expect(waiting.checks_proposals.at(-1).accepted).toBe(true);
    expect(waiting.checks_proposals.at(-1).jobs.length).toBe(3);
    const checksLines = (f: any) => (f.model_calls ?? []).filter((c: any) => c.line.step === "feature_checks").length;
    const linesBefore = checksLines(waiting);
    const proposalsBefore = waiting.checks_proposals.length;

    // rejection with a note re-runs the re-plan call and the checks call
    replies = [newList(2), checksOf([["Second check two", 2], ["Second check three", 3]])];
    const calls = checksCalls().length;
    expect((await post(`/v1/features/${id}/plan/reject`, { note: "Not that, try again" })).status).toBe(200);
    const again = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(checksCalls().length - calls).toBe(1);
    expect(again.replan.rejections[0].proposed_checks.check_jobs).toEqual([2, 3]);
    expect(again.replan.proposed_checks.proposal.scenarios.map((s: any) => s.name)).toEqual(["Second check two", "Second check three"]);
    expect(checksLines(again)).toBe(linesBefore + 1);
    expect(again.checks_proposals.length).toBe(proposalsBefore + 1);
    expect(text(checksCalls()[calls])).toContain("Not that, try again");

    replies = [rw("Rewritten new job 2"), NO_QUESTIONS, newJob2Proposal("Second check two")];
    const ok = (await (await post(`/v1/features/${id}/plan/approve`)).json()) as any;
    const names = ok.plan.checks.scenarios.map((s: any) => s.name);
    expect(names).toEqual(["Kept check one", "Second check two", "Second check three"]);
    expect(names).not.toContain("Old check two");
    expect(names).not.toContain("Old check three");
    expect(ok.replan).toBeUndefined();
    expect(ok.replans[0].checks_replaced.map((s: any) => s.name)).toEqual(["Old check two", "Old check three"]);
    expect(ok.replans[0].checks_with.map((s: any) => s.name)).toEqual(["Second check two", "Second check three"]);
    await settleNewJob2(id);
    featureStore.update(id, { state: "stopped" });
  }, 600000);

  it("M63i-AC2: three checks answers that never fit pause the feature again with its choices", async () => {
    const id = await pausedOnJob2(63);
    const before = await feature(id);
    replies = [newList(1), "{}", "{}", "{}"];
    expect((await post(`/v1/features/${id}/replan`)).status).toBe(200);
    const p = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(p.pause_reason).toContain("The feature model's checks did not fit the expected form 3 times: the feature checks are missing.");
    expect(p.pause_choices).toEqual(["try_again", "stop"]);
    expect(p.pause_step).toBe("re_plan");
    expect(p.replan).toBeUndefined();
    expect(p.plan).toEqual(before.plan);
    featureStore.update(id, { state: "stopped" });
  }, 600000);
});
