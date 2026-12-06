import { describe, it, expect, afterAll, afterEach } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { FEATURE_CHECKS_INSTRUCTION, FEATURE_CHECKS_FIXUP_INSTRUCTION, FEATURE_REPLAN_CHECKS_INSTRUCTION, FEATURE_PLAN_INSTRUCTION, FEATURE_REPLAN_INSTRUCTION } from "../jobs/featurePlan";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { FeatureStore } from "../jobs/featureStore";
import { createProject } from "../jobs/createProject";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M63v / FR119: the checks call and the re-plan checks call save each job's valid checks after every attempt, ask only for the jobs still without, and retry from a clean conversation plus one line.
 */

const base = mkdtempSync(join(tmpdir(), "feature-checks-progress-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const q = (n: number) => JSON.stringify({ enough: false, questions: [{ question: `Question ${n}?`, options: [{ label: "Yes", suggested: true }, { label: "No", suggested: false }] }] });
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
let onChat: ((req: any) => void) | undefined;
const fake = startFakeOllama({
  installed: [JOB],
  chatReply: (req: any) => {
    onChat?.(req);
    return { message: { role: "assistant", content: replies.shift() ?? "{}" } };
  },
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
  replies = [q(1)];
  const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
  expect(made.status).toBe(201);
  const id = ((await made.json()) as any).id as string;
  await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_you", "waiting_for_you");
  replies = [ENOUGH, PLAN3, CHECKS3(n)];
  expect((await post(`/v1/features/${id}/answers`, { answer: "Yes" })).status).toBe(200);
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


const planOf = (titles: string[]) =>
  JSON.stringify({ too_big: false, title: "Shout option", jobs: titles.map((t, i) => ({ title: t, request: `Do the change called ${t}`, builds_on: i === 0 ? [] : [i] })) });
const asChat = () => fake.requests.filter((r) => r.path === "/api/chat");
const planConversation = [FEATURE_PLAN_INSTRUCTION, FEATURE_REPLAN_INSTRUCTION, '"too_big"', "too_big"];

/** The first-attempt request: exactly [system, user], the system message the given instruction, and no planning conversation in either. */
function expectFresh(req: any, instruction: string, extraAbsent: string[]): string {
  const messages = req.body.messages as Array<{ role: string; content: string }>;
  expect(messages.length).toBe(2);
  expect(messages.map((m) => m.role)).toEqual(["system", "user"]);
  expect(messages[0].content).toBe(instruction);
  const all = messages.map((m) => m.content).join("\n");
  for (const gone of [...planConversation, ...extraAbsent]) expect(all).not.toContain(gone);
  return messages[1].content;
}

/** A check whose then-step text is its own, so it can be searched for. */
const checkWith = (name: string, job: number, step: string) => ({ ...featureCheck(name, job), then: [{ new_step: step }] });
const answerOf = (list: unknown[]) => JSON.stringify({ feature: "Shout option", scenarios: list });
const featuresDir = join(base, "features");
/** Calls the checks writer made (the system message is the given instruction). */
const callsOf = (instruction: string) => asChat().filter((r) => r.body?.messages?.[0]?.content === instruction);
const lastLine = (user: string) => user.split("\n").filter((l) => l.trim() !== "").pop();
const roles = (r: any) => (r.body.messages as Array<{ role: string }>).map((m) => m.role);

/** Runs the callback hook for the n-th call whose system message is `instruction`, with the saved record read through a fresh store. */
function snapshotAt(instruction: string, n: number, id: () => string): { got: () => any } {
  let seen = 0;
  let snap: any;
  onChat = (req) => {
    if (req.messages?.[0]?.content !== instruction) return;
    seen++;
    if (seen === n) snap = new FeatureStore(featuresDir).get(id());
  };
  return { got: () => snap };
}

async function startPlan(description: string, scripted: string[]): Promise<string> {
  replies = [q(1)];
  const made = await post("/v1/features", { project: "demo", description });
  const id = ((await made.json()) as any).id as string;
  await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_you", "waiting_for_you");
  replies = scripted;
  expect((await post(`/v1/features/${id}/answers`, { answer: "Yes" })).status).toBe(200);
  return id;
}

describe("the checks writers save progress and retry clean (M63v, FR119)", () => {
  afterEach(() => {
    onChat = undefined;
    for (const f of featureStore.list()) if (!["stopped", "done"].includes(f.state)) featureStore.update(f.id, { state: "stopped" });
  });

  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63v-AC1: jobs 1-2 valid and job 3 missing are saved at once, and the next attempt asks for job 3 only", async () => {
    let id = "";
    const snap = snapshotAt(FEATURE_CHECKS_INSTRUCTION, 2, () => id);
    const calls = callsOf(FEATURE_CHECKS_INSTRUCTION).length;
    id = await startPlan("Add a shout option", [ENOUGH, PLAN3, checksOf([["Saved A", 1], ["Saved B", 2]]), checksOf([["Added C", 3]])]);
    const done = await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    const saved = snap.got().job_list.checks as Array<{ scenario: { name: string }; job: number }>;
    expect(saved.map((c) => [c.scenario.name, c.job])).toEqual([["Saved A", 1], ["Saved B", 2]]);
    expect(snap.got().job_list.feature_title).toBe("Shout option");
    const [first, second] = callsOf(FEATURE_CHECKS_INSTRUCTION).slice(calls);
    expect(first.body.format.properties.scenarios.maxItems).toBe(6);
    expect(second.body.format.properties.scenarios.maxItems).toBe(2);
    const user = second.body.messages[1].content as string;
    expect(user).toContain("Write feature checks only for job 3.");
    expect(user).toContain("Saved A");
    expect(done.plan.check_jobs).toEqual([1, 2, 3]);
    expect(done.plan.checks.scenarios.map((s: any) => s.name)).toEqual(["Saved A", "Saved B", "Added C"]);
    expect(done.checks_proposals[1].asked_jobs).toEqual([3]);
    expect(done.checks_proposals[0].asked_jobs).toBeUndefined();
  }, 120000);

  it("M63v-AC1: a re-plan's checks attempt with one new job valid and another missing saves the valid one and asks for the missing new job only", async () => {
    const id = await pausedOnJob2(72);
    let seen = 0;
    let snap: any;
    onChat = (req) => {
      if (req.messages?.[0]?.content !== FEATURE_REPLAN_CHECKS_INSTRUCTION) return;
      if (++seen === 2) snap = new FeatureStore(featuresDir).get(id);
    };
    const calls = callsOf(FEATURE_REPLAN_CHECKS_INSTRUCTION).length;
    replies = [newList(1), checksOf([["Re two", 2]]), checksOf([["Re three", 3]])];
    expect((await post(`/v1/features/${id}/replan`)).status).toBe(200);
    const done = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval" && x.replan?.proposed_checks, "waiting_for_plan_approval");
    expect((snap.job_list.checks as any[]).map((c) => [c.scenario.name, c.job])).toEqual([["Re two", 2]]);
    const [first, second] = callsOf(FEATURE_REPLAN_CHECKS_INSTRUCTION).slice(calls);
    expect(first.body.format.properties.scenarios.maxItems).toBe(4);
    expect(second.body.format.properties.scenarios.maxItems).toBe(2);
    expect(second.body.messages[1].content).toContain("job 3");
    expect(second.body.messages[1].content).not.toContain("Write the feature checks ONLY for jobs 2 to 3");
    expect(done.replan.proposed_checks.check_jobs).toEqual([2, 3]);
    expect(done.replan.proposed_checks.proposal.scenarios.map((s: any) => s.name)).toEqual(["Re two", "Re three"]);
    featureStore.update(id, { state: "stopped" });
  }, 600000);

  it("M63v-AC2: attempts 2 and 3 of the checks call are a new [system, user] conversation ending in one line about the last answer", async () => {
    const bogus = answerOf([featureCheck("Saved A", 1), featureCheck("Saved B", 2), checkWith("Unsaved nine", 9, "the first answer's own unsaved step")]);
    const calls = callsOf(FEATURE_CHECKS_INSTRUCTION).length;
    const id = await startPlan("Add a shout option", [ENOUGH, PLAN3, bogus, "{}", checksOf([["Added C", 3]])]);
    await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    const sent = callsOf(FEATURE_CHECKS_INSTRUCTION).slice(calls);
    expect(sent.length).toBe(3);
    const details = ['check "Unsaved nine" names job 9, which is not a job in the plan (1 to 3)', "the feature checks are missing"];
    for (const [i, req] of [sent[1], sent[2]].entries()) {
      expect(roles(req)).toEqual(["system", "user"]);
      const user = req.body.messages[1].content as string;
      expect(user).not.toContain("Reply again");
      expect(user).not.toContain("That answer did not fit the form");
      expect(user).not.toContain("the first answer's own unsaved step");
      expect(lastLine(user)).toBe(`The last answer was turned down: ${details[i]}.`);
      expect(user).toContain("The job list:\n1. Job 1");
      expect(user).toContain("Write feature checks only for job 3.");
    }
  }, 120000);

  it("M63v-AC2: attempts 2 and 3 of the re-plan checks call are a new [system, user] conversation ending in one line about the last answer", async () => {
    const id = await pausedOnJob2(73);
    const bogus = answerOf([featureCheck("Re two", 2), checkWith("Unsaved nine", 9, "the first re-plan answer's own unsaved step")]);
    const calls = callsOf(FEATURE_REPLAN_CHECKS_INSTRUCTION).length;
    replies = [newList(3), bogus, "{}", checksOf([["Re three", 3]])];
    expect((await post(`/v1/features/${id}/replan`)).status).toBe(200);
    await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval" && x.replan?.proposed_checks, "waiting_for_plan_approval");
    const sent = callsOf(FEATURE_REPLAN_CHECKS_INSTRUCTION).slice(calls);
    expect(sent.length).toBe(3);
    const details = ['check "Unsaved nine" names job 9, which is not a new job (2 to 3)', "the feature checks are missing"];
    for (const [i, req] of [sent[1], sent[2]].entries()) {
      expect(roles(req)).toEqual(["system", "user"]);
      const user = req.body.messages[1].content as string;
      expect(user).not.toContain("Reply again");
      expect(user).not.toContain("That answer did not fit the form");
      expect(user).not.toContain("the first re-plan answer's own unsaved step");
      expect(lastLine(user)).toBe(`The last answer was turned down: ${details[i]}.`);
      expect(user).toContain("Kept check one");
      expect(user).toContain("Re two");
    }
    featureStore.update(id, { state: "stopped" });
  }, 600000);

  it("M63v-AC2: the plan call's retry is unchanged and still carries its turned-down answer", async () => {
    const calls = asChat().length;
    const id = await startPlan("Add a shout option", [ENOUGH, "{}", PLAN3, checksOf([["Saved A", 1], ["Saved B", 2], ["Saved C", 3]])]);
    await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    const retry = asChat()[calls + 3];
    expect(roles(retry)).toEqual(["system", "user", "assistant", "user"]);
    expect(retry.body.messages[2].content).toBe("{}");
    expect(retry.body.messages[3].content).toContain("That answer did not fit the form");
    expect(retry.body.messages[3].content).toContain("Reply again");
  }, 120000);
});
