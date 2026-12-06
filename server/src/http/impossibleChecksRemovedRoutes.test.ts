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
 * M63zn-T2 / FR139 (AC5): the removal reaches the proposal the phone fetches (GET /v1/jobs/{id}) on every path: first, after an owner
 * rejection, after an FR131 rewrite and a re-plan's job. Real routes, a scripted fake Ollama, scenario review on.
 */

const base = mkdtempSync(join(tmpdir(), "impossible-checks-removed-routes-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
const REWRITE = JSON.stringify({ request: "Make greet() able to shout" });
const checkFor = (name: string, step: string) => ({
  name,
  label: "new" as const,
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: step }],
});
const ANN = checkFor("Shout at Ann", 'the loud greeting number 1 reads "HELLO, ANN!"');
const BOB = checkFor("Shout at Bob", 'the loud greeting number 2 reads "HELLO, BOB!"');
const ANN_REWRITTEN = checkFor("Shout loudly at Ann", 'the shouted greeting for Ann reads "HELLO, ANN!"');
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
/** The step definition for the rewritten check (the job's own checks are proved against it), the plan and the code that makes it pass. */
const REWRITTEN_STEPS = JSON.stringify({
  files: [
    {
      path: "features/steps/shouted.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the shouted greeting for Ann reads {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const REWRITTEN_PLAN = JSON.stringify({ tasks: [{ goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout loudly at Ann"] }] });
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const FIX = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const FINISH = JSON.stringify({ action: "finish", summary: "done" });
const planJobs = [
  { title: "Job 1", request: "Do the change number 1", builds_on: [] },
  { title: "Job 2", request: "Do the change number 2", builds_on: [1] },
];
const planReply = JSON.stringify({ too_big: false, title: "Shout option", jobs: planJobs, checks: { feature: "Shout option", scenarios: [ANN, BOB] } });
const checksReply = JSON.stringify({ feature: "Shout option", scenarios: [{ ...ANN, job: 1 }, { ...BOB, job: 2 }] });
const proposalOf = (...scenarios: unknown[]) => JSON.stringify({ feature: "Greeting", scenarios });
const unusable = "{}";
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
const REASON = 'the step "the loud greeting number 1 reads" needs a running server';
const failFor = (scenario: string, untestable = true) => JSON.stringify({ verdict: "fail", reasons: [{ scenario, reason: REASON, ...(untestable ? { untestable: true } : {}) }] });
const OWN = checkFor("Plain hello", "the quiet greeting reads nothing");
let replies: string[] = [];
const requests: any[] = [];
const fake = startFakeOllama({
  installed: [JOB],
  chatReply: (req: any) => {
    requests.push(JSON.parse(JSON.stringify(req)));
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
    featureChecks: true,
    scenarioReview: true,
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
  const deadline = Date.now() + 120000;
  for (;;) {
    const v = (await (await get(path)).json()) as any;
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`stayed ${v.state}/${v.stage} ${v.pause_reason ?? ""}, wanted ${what} ${JSON.stringify(v.events?.slice(-6))}`);
    await Bun.sleep(20);
  }
}

/** Lets an approved job run out (unscripted replies are "{}", so it ends stuck) so it takes no later test's scripted replies. */
const settle = (jobId: string) => waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "stuck", "stuck");

const isProposalRequest = (r: any) => r.format?.properties?.scenarios !== undefined;
const isScenarioReview = (r: any) => r.format?.properties?.verdict !== undefined;
const textOf = (r: any) => r.messages.map((m: any) => m.content).join("\n");
const stepCalls = (job: any) => job.model_calls.filter((c: any) => c.step === "step_definitions").length;
const SENT_BACK = "A reviewer read your proposal and sent it back";
const REVIEW_TEXT = "so they were sent back to be rewritten. The reviewer's reasons:";

/** A feature of two jobs (checks ANN for job 1, BOB for job 2); job 1 is made and its first proposal is reviewed with `reviews`. */
async function featureJob(afterProposal: string[], waitForProposal: boolean): Promise<{ featureId: string; jobId: string }> {
  for (const f of featureStore.list()) featureStore.update(f.id, { state: "stopped" });
  replies = [ENOUGH, planReply, checksReply];
  const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
  const featureId = ((await made.json()) as any).id as string;
  await waitFor(`/v1/features/${featureId}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  replies = [REWRITE, NO_QUESTIONS, proposalOf(OWN), ...afterProposal];
  requests.length = 0;
  expect((await post(`/v1/features/${featureId}/plan/approve`)).status).toBe(200);
  const f = await waitFor(`/v1/features/${featureId}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
  const jobId = f.jobs[0].id as string;
  if (waitForProposal) await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you" && j.proposals.length === 1, "proposal 1");
  return { featureId, jobId };
}
const waitProposals = (jobId: string, n: number) =>
  waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you" && j.proposals.length === n, `proposal ${n}`);


const REASON_A = "the step needs a server left running";
const A = checkFor("Server greets", "the development server is started");
const B = checkFor("Quiet hello", "the quiet greeting reads nothing");
const B2 = checkFor("Quiet hello again", "the second quiet greeting reads nothing");
const reasonOf = (scenario: string, reason: string, untestable = false) => ({ scenario, reason, ...(untestable ? { untestable: true } : {}) });
const verdictOf = (...reasons: unknown[]) => JSON.stringify({ verdict: "fail", reasons });
const names = (p: any) => p.proposal.scenarios.map((s: any) => s.name);

async function plainJob(script: string[]): Promise<string> {
  for (const f of featureStore.list()) featureStore.update(f.id, { state: "stopped" });
  requests.length = 0;
  replies = [NO_QUESTIONS, ...script];
  const res = await post("/v1/jobs", { project: "demo", request: "greet people" });
  expect(res.status).toBe(201);
  return ((await res.json()) as any).id as string;
}

/** The proposal as the phone gets it (GET /v1/jobs/{id}): the removed scenario is in no part of it, and the note lists it with the reason. */
function expectRemoved(p: any, removed: Array<{ scenario: string; reason: string }>, keptNames: string[]): void {
  expect(names(p)).toEqual(keptNames);
  for (const r of removed) {
    expect(JSON.stringify(p.proposal)).not.toContain(r.scenario);
    expect(p.feature).not.toContain(r.scenario);
    expect(p.plain_text.text).not.toContain(r.scenario);
  }
  expect(p.removed_checks_note.removed).toEqual(removed);
  for (const r of removed) {
    expect(p.removed_checks_note.note).toContain(r.scenario);
    expect(p.removed_checks_note.note).toContain(r.reason);
  }
  expect(p.review_objection).toBeUndefined();
}

// --- the re-plan path (as featureReplanChecks.test.ts) ---
const HEAD2 = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const keptScenario = (n: number) => ({
  name: "Kept check one",
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: `the loud greeting number ${n} reads "HELLO, ANN!"` }],
});
const farewellOf = (n: number) => ({
  name: "Old check two",
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: `the farewell number ${n} for Ann reads "Bye, Ann"` }],
});
const stepsN = (n: number) =>
  JSON.stringify({
    files: [
      {
        path: `features/steps/shout${n}.steps.ts`,
        content: `import { greet } from "../../src/greet.ts";\n${HEAD2}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the loud greeting number ${n} reads {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
      },
    ],
  });
const farewellSteps = (n: number) =>
  JSON.stringify({
    files: [
      {
        path: "features/steps/farewell.steps.ts",
        content: `import { greet } from "../../src/greet.ts";\n${HEAD2}const bye = greet as unknown as (name: string, mode?: string) => string;\nThen("the farewell number ${n} for Ann reads {string}", (expected: string) => {\n  assert.equal(bye("Ann", "bye"), expected);\n});\n`,
      },
    ],
  });
const keptPlan = JSON.stringify({ tasks: [{ goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Kept check one"] }] });
const farewellPlan = JSON.stringify({ tasks: [{ goal: "say goodbye", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Old check two"] }] });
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
const CHECKS3 = (n: number) =>
  JSON.stringify({ feature: "Shout option", scenarios: [{ ...keptScenario(n), job: 1 }, { ...farewellOf(n), job: 2 }, featureCheck("Old check three", 3)] });
const newList = (n: number) =>
  JSON.stringify({ jobs: [{ title: `New job ${n}`, request: `Do the new change ${n}`, builds_on: [1] }, { title: `New job ${n}b`, request: `Do the other new change ${n}`, builds_on: [1, 2] }] });
const rw = (text: string) => JSON.stringify({ request: text });
const noJob = ({ job, ...c }: any) => c;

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

/** Job 1 approved at sign-off, job 2 stuck: the feature is paused on job 2. Every proposal here is reviewed, and every review passes. */
async function pausedOnJob2(n: number): Promise<string> {
  for (const f of featureStore.list()) featureStore.update(f.id, { state: "stopped" });
  replies = [ENOUGH, PLAN3, CHECKS3(n)];
  const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
  expect(made.status).toBe(201);
  const id = ((await made.json()) as any).id as string;
  await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  replies = [rw("Rewritten job 1"), NO_QUESTIONS, proposalOf(keptScenario(n)), pass];
  expect((await post(`/v1/features/${id}/plan/approve`)).status).toBe(200);
  const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
  const job1 = f.jobs[0].id as string;
  await waitFor(`/v1/jobs/${job1}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
  await runJob(job1, [stepsN(n), keptPlan, FIX, FINISH], "ready_for_sign_off");
  replies = [rw("Rewritten job 2"), NO_QUESTIONS, proposalOf(farewellOf(n)), pass];
  expect((await post(`/v1/jobs/${job1}/sign-off/approve`)).status).toBe(200);
  const f2 = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 2, "job 2 listed");
  const job2 = f2.jobs[1].id as string;
  await waitFor(`/v1/jobs/${job2}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
  await runJob(job2, [farewellSteps(n), farewellPlan, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH], "stuck");
  await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
  return id;
}

const ROUTES_REASON = "the step needs a server left running";
const Q1 = checkFor("Server greets", "the development server is started");
const Q2 = checkFor("Quiet hello", "the quiet greeting reads nothing");
const Q3 = checkFor("Quiet hello again", "the second quiet greeting reads nothing");
const Q4 = checkFor("Quiet hello third", "the third quiet greeting reads nothing");
const Q5 = checkFor("Browser greets", "the browser window is opened");

describe("M63zn-AC5 FR139: the removal reaches the proposal the phone fetches, on every path", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("path 1, a job's first proposal: the removed scenario is left out of the fetched proposal and the note lists it", async () => {
    const id = await plainJob([proposalOf(Q1, Q2), verdictOf(reasonOf("Server greets", ROUTES_REASON, true))]);
    const offered = await waitProposals(id, 1);
    expect(offered.proposals).toHaveLength(1);
    expectRemoved(offered.proposals[0], [{ scenario: "Server greets", reason: ROUTES_REASON }], ["Quiet hello"]);
    expect((await post(`/v1/jobs/${id}/cancel`)).status).toBe(200);
  }, 480000);

  it("path 2, after an owner rejection: the earlier removal stays removed and a fresh untestable flag in the new round is removed too", async () => {
    const id = await plainJob([
      proposalOf(Q1, Q2),
      verdictOf(reasonOf("Server greets", ROUTES_REASON, true)),
      // after the rejection the proposer brings the removed one back and adds a new one the reviewer flags
      proposalOf(Q1, Q3, Q5),
      verdictOf(reasonOf("Browser greets", "the step needs a browser", true)),
    ]);
    const first = await waitProposals(id, 1);
    expectRemoved(first.proposals[0], [{ scenario: "Server greets", reason: ROUTES_REASON }], ["Quiet hello"]);
    expect((await post(`/v1/jobs/${id}/reject`, { note: "try another" })).status).toBe(200);
    const again = await waitProposals(id, 2);
    expectRemoved(
      again.proposals[1],
      [
        { scenario: "Server greets", reason: ROUTES_REASON },
        { scenario: "Browser greets", reason: "the step needs a browser" },
      ],
      ["Quiet hello again"]
    );
    expect(again.proposals[0].decision?.kind).toBe("rejected");
    expect((await post(`/v1/jobs/${id}/cancel`)).status).toBe(200);
  }, 480000);

  it("path 3, after an FR131 rewrite: the proposal fetched after the feature-check send-back leaves out the removed scenarios, the new flag included", async () => {
    const { featureId, jobId } = await featureJob(
      [
        verdictOf(reasonOf("Shout at Ann", REASON, true), reasonOf("Plain hello", "needs a server", true)),
        proposalOf(ANN_REWRITTEN, Q4),
        verdictOf(reasonOf("Quiet hello third", "needs a second server", true)),
      ],
      false
    );
    const offered = await waitProposals(jobId, 1);
    expect(offered.untestable_review_sent_back.reasons).toEqual([`Shout at Ann: ${REASON}`]);
    expectRemoved(
      offered.proposals[0],
      [
        { scenario: "Plain hello", reason: "needs a server" },
        { scenario: "Quiet hello third", reason: "needs a second server" },
      ],
      ["Shout loudly at Ann"]
    );
    featureStore.update(featureId, { state: "stopped" });
    expect((await post(`/v1/jobs/${jobId}/cancel`)).status).toBe(200);
  }, 480000);

  it("path 4, a re-plan's job: the new job's fetched proposal leaves out its removed scenario and carries the note", async () => {
    const id = await pausedOnJob2(71);
    replies = [newList(1), checksOf([["Fresh check two", 2], ["Fresh check three", 3]])];
    expect((await post(`/v1/features/${id}/replan`)).status).toBe(200);
    await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    replies = [
      rw("Rewritten new job 2"),
      NO_QUESTIONS,
      proposalOf(noJob(featureCheck("Fresh check two", 2)), Q1),
      verdictOf(reasonOf("Server greets", ROUTES_REASON, true)),
    ];
    expect((await post(`/v1/features/${id}/plan/approve`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 3, "new job 2 listed");
    const newJobId = f.jobs[2].id as string;
    const offered = await waitProposals(newJobId, 1);
    expect(offered.feature_checks.map((c: any) => c.name)).toEqual(["Fresh check two"]);
    expectRemoved(offered.proposals[0], [{ scenario: "Server greets", reason: ROUTES_REASON }], ["Fresh check two"]);
    featureStore.update(id, { state: "stopped" });
  }, 600000);
});
