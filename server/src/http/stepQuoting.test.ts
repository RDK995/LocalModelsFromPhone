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
import { NEW_STEP_PLAIN_WORDS_RULE } from "../jobs/scenarios";

/**
 * M63x / FR126 (AC124): a model-written new step holding ( ) { } / \ outside double quotes is quoted word by word by code, not refused:
 * in a job's proposal, in the feature checks call, its fix-up and a re-plan's checks call. A word that already holds a double quote
 * is still refused with the same reason.
 */

// ------------------------------------------------------------------ a job's proposal (section A)
{
  const base = mkdtempSync(join(tmpdir(), "step-quoting-prop-"));
  afterAll(() => rmSync(base, { recursive: true, force: true }));
  const replies: string[] = [];
  const requests: any[] = [];
  const fakeOllama = {
    chat: (request: any) => {
      requests.push(JSON.parse(JSON.stringify(request)));
      const content = replies.shift() ?? "{}";
      return (async function* () {
        yield { message: { role: "assistant", content }, done: true };
      })();
    },
  } as unknown as OllamaStateClient;
  const configFile = join(base, "projects.json");
  setValidToken("t");
  const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir: join(base, "worktrees") } });
  afterAll(() => server.stop(true));
  const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
  const post = (path: string, body?: unknown) =>
    fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
  const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });
  async function waitFor(id: string, state: string): Promise<any> {
    const deadline = Date.now() + 10000;
    for (;;) {
      const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
      if (job.state === state) return job;
      if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${state}`);
      await Bun.sleep(5);
    }
  }
  const noQuestions = JSON.stringify({ questions: [] });
  const proposalOf = (given: string, when: string, then: string) =>
    JSON.stringify({ feature: "Greeting", scenarios: [{ name: "Greet", given: [{ new_step: given }], when: [{ new_step: when }], then: [{ new_step: then }] }] });
  const proposalRequests = () => requests.filter((r) => r.format?.properties?.scenarios);
  async function run(project: string, ...scripted: string[]): Promise<any> {
    requests.length = 0;
    replies.length = 0;
    replies.push(noQuestions, ...scripted);
    return (await (await post("/v1/jobs", { project, request: "greet people" })).json()) as any;
  }

  describe("a job's proposal quotes special words instead of refusing (M63x, FR126)", () => {
    const project = "quoting";
    it("setup: a ready project", async () => {
      writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
      await createProject(configFile, { name: project, language: "typescript" });
    }, 240000);

    it("M63x-AC3: / ( ) { } and \\ words are wrapped in double quotes and the first reply is accepted; proposal and rendered feature hold the quoted text", async () => {
      const job = await run(
        project,
        proposalOf("the package @vitejs/plugin-react is installed", "I call  greet(name) with {count} items", "the path C:\\temp holds \"a (b)\" and (c)"),
      );
      const shown = await waitFor(job.id, "waiting_for_you");
      expect(proposalRequests()).toHaveLength(1);
      const p = shown.proposals[0];
      const sc = p.proposal.scenarios[0];
      expect(sc.given[0].new_step).toBe('the package "@vitejs/plugin-react" is installed');
      expect(sc.when[0].new_step).toBe('I call  "greet(name)" with "{count}" items');
      expect(sc.then[0].new_step).toBe('the path "C:\\temp" holds "a (b)" and "(c)"');
      expect(p.feature).toContain('Given the package "@vitejs/plugin-react" is installed');
      expect(p.feature).toContain('"greet(name)"');
      expect(p.feature).toContain('"{count}"');
      expect(p.feature).toContain('"C:\\temp"');
      expect(p.feature).not.toContain("the package @vitejs");
    });

    it("M63x-AC3: a word that already holds a double quote is still refused with today's reason", async () => {
      const job = await run(project, proposalOf("a name is set", 'I call farewell("Ken")', "the greeting is polite"), proposalOf("a name is set", 'I say farewell to "Ken"', "the greeting is polite"));
      const shown = await waitFor(job.id, "waiting_for_you");
      const rejected = shown.events.find((e: any) => e.kind === "proposal_rejected");
      expect(rejected.detail).toContain('I call farewell("Ken")');
      expect(rejected.detail).toContain('this new step contains the character "("');
      expect(rejected.detail).toContain(NEW_STEP_PLAIN_WORDS_RULE);
      expect(proposalRequests()).toHaveLength(2);
      expect(shown.proposals[0].proposal.scenarios[0].when[0].new_step).toBe('I say farewell to "Ken"');
    });
  });
}

// ------------------------------------------------------------------ the feature checks call, its fix-up and a re-plan (section B)
const base = mkdtempSync(join(tmpdir(), "step-quoting-feature-"));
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

const checkWith = (name: string, job: number, then: string) => ({
  name,
  job,
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: then }],
});
const checksWith = (list: Array<[string, number, string]>) => JSON.stringify({ feature: "Shout option", scenarios: list.map(([n, j, t]) => checkWith(n, j, t)) });
const PLAN2 = JSON.stringify({ too_big: false, title: "Shout option", jobs: [1, 2].map((i) => ({ title: `Job ${i}`, request: `Do the change number ${i}`, builds_on: i === 1 ? [] : [i - 1] })) });
const featureChecksCalls = () => fake.requests.filter((r) => r.path === "/api/chat" && String(r.body?.messages?.[0]?.content).includes("writing the feature checks"));
const stepsOf = (f: any): string[] => f.plan.checks.scenarios.map((s: any) => s.then[0].new_step);

async function newFeature(script: string[]): Promise<string> {
  replies = [...script];
  const res = await post("/v1/features", { project: "demo", description: "Add a shout option" });
  expect(res.status).toBe(201);
  return ((await res.json()) as any).id;
}
const plan = (id: string) => waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");

describe("the feature checks quote special words instead of refusing (M63x, FR126)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63x-AC3: the checks call accepts the first answer, with / ( ) { } \\ words quoted in the saved checks and the feature text", async () => {
    const before = featureChecksCalls().length;
    const id = await newFeature([ENOUGH, PLAN2, checksWith([["Plugin installed", 1, "the package @vitejs/plugin-react is installed"], ["Call checked", 2, "greet(name) shows {count} items at C:\\temp"]])]);
    const f = await plan(id);
    expect(featureChecksCalls().length - before).toBe(1);
    expect(stepsOf(f)).toEqual(['the package "@vitejs/plugin-react" is installed', '"greet(name)" shows "{count}" items at "C:\\temp"']);
    expect(f.plan.checks_feature).toContain('the package "@vitejs/plugin-react" is installed');
    expect(f.plan.checks_text).toContain('"greet(name)"');
    expect(f.checks_proposals[0].accepted).toBe(true);
    featureStore.update(id, { state: "stopped" });
  });

  it("M63x-AC3: the fix-up accepts a step with special words, quoted", async () => {
    const some = checksWith([["A one", 1, "the greeting is loud"], ["A two", 2, "the greeting is long"]]);
    const id = await newFeature([ENOUGH, PLAN3, some, some, some, checksWith([["A three", 3, "the dependency @vitejs/plugin-react (v4) is listed"]])]);
    const f = await plan(id);
    expect(f.checks_proposals.length).toBe(4);
    expect(f.checks_proposals.some((p: any) => p.fixup === true && p.accepted)).toBe(true);
    expect(stepsOf(f)[2]).toBe('the dependency "@vitejs/plugin-react" "(v4)" is listed');
    expect(f.plan.checks_feature).toContain('"@vitejs/plugin-react" "(v4)"');
    featureStore.update(id, { state: "stopped" });
  });

  it("M63x-AC3: a word that already holds a double quote is still refused in a checks answer, with today's reason, and the retry carries it", async () => {
    const before = featureChecksCalls().length;
    const id = await newFeature([
      ENOUGH,
      PLAN2,
      checksWith([["Plain one", 1, "the greeting is loud"], ["Call checked", 2, 'I call farewell("Ken")']]),
      checksWith([["Call checked", 2, 'I say farewell to "Ken"']]),
    ]);
    const f = await plan(id);
    const calls = featureChecksCalls().slice(before);
    expect(calls.length).toBe(2);
    const retry = calls[1].body.messages.map((m: any) => m.content).join("\n");
    expect(retry).toContain('this new step contains the character "("');
    expect(retry).toContain('I call farewell("Ken")');
    expect(retry).toContain(NEW_STEP_PLAIN_WORDS_RULE);
    expect(f.checks_proposals.map((p: any) => p.accepted)).toEqual([false, true]);
    expect(stepsOf(f)).toEqual(["the greeting is loud", 'I say farewell to "Ken"']);
    featureStore.update(id, { state: "stopped" });
  });

  it("M63x-AC3: a re-plan's checks call accepts and quotes special words; a refused one (word with a double quote) is asked again", async () => {
    const id = await pausedOnJob2(71);
    const calls = checksCalls().length;
    replies = [
      newList(1),
      checksWith([["New check two", 2, 'call greet("x") now'], ["New check three", 3, "the package @vitejs/plugin-react is installed"]]),
      checksWith([["New check two", 2, "the reply of greet(name) is loud"]]),
    ];
    expect((await post(`/v1/features/${id}/replan`)).status).toBe(200);
    const waiting = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(checksCalls().length - calls).toBe(2);
    expect(text(checksCalls()[calls + 1])).toContain('this new step contains the character "("');
    const scenarios = waiting.replan.proposed_checks.proposal.scenarios;
    expect(scenarios.map((s: any) => s.then[0].new_step)).toEqual(['the reply of "greet(name)" is loud', 'the package "@vitejs/plugin-react" is installed']);
    featureStore.update(id, { state: "stopped" });
  }, 600000);
});
