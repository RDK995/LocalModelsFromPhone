import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { FeatureStore } from "../jobs/featureStore";
import { featureChecksOfJob, replaceFeatureChecksOfJob } from "../jobs/featureJobs";
import { createProject } from "../jobs/createProject";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M63ze-T2 / FR131 / FR112: when the owner approves a feature job's rewritten checks after the untestable send-back, the feature's
 * saved checks for that job are replaced by the rewrite. A real feature of two jobs through the real routes, with a scripted fake Ollama.
 */

const base = mkdtempSync(join(tmpdir(), "feature-checks-rewritten-"));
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
    featureChecks: true,
    scenarioReview: false,
    stepDefinitionReview: false,
    queueMode: "start_at_once",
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

/** A feature of two jobs saved with checks ANN (job 1) and BOB (job 2); job 1 is made and waits for approval of its proposal 1. */
async function featureWithJobOne(): Promise<{ featureId: string; jobId: string }> {
  for (const f of featureStore.list()) featureStore.update(f.id, { state: "stopped" });
  replies = [ENOUGH, planReply, checksReply];
  const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
  const featureId = ((await made.json()) as any).id as string;
  await waitFor(`/v1/features/${featureId}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  replies = [REWRITE, NO_QUESTIONS, proposalOf(checkFor("Plain hello", "the quiet greeting reads nothing"))];
  expect((await post(`/v1/features/${featureId}/plan/approve`)).status).toBe(200);
  const f = await waitFor(`/v1/features/${featureId}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
  const jobId = f.jobs[0].id as string;
  await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you" && j.proposals.length === 1, "proposal 1");
  return { featureId, jobId };
}
/** Approve proposal 1, let all four step-definition attempts fail, and wait for the rewrite offered as proposal 2. */
async function sendBackWith(jobId: string, rewrite: string): Promise<any> {
  replies = [unusable, unusable, unusable, unusable, rewrite];
  expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
  return waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you" && j.proposals.length === 2, "proposal 2 (the rewrite)");
}

describe("M63ze: an approved rewrite replaces the feature's saved check for the job (FR131)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63ze-AC3: approving the rewrite replaces job 1's saved check, leaves job 2's, and the later steps use the new one", async () => {
    const { featureId, jobId } = await featureWithJobOne();
    const before = (await (await get(`/v1/features/${featureId}`)).json()) as any;
    expect(before.plan.checks.scenarios.map((s: any) => s.name)).toEqual(["Shout at Ann", "Shout at Bob"]);
    expect(before.plan.check_jobs).toEqual([1, 2]);

    const offered = await sendBackWith(jobId, proposalOf(ANN_REWRITTEN, checkFor("Plain hello", "the quiet greeting reads nothing")));
    expect(offered.proposals[0].untestable_sent_back.feature_checks[0].name).toBe("Shout at Ann");
    // Offering the rewrite changes nothing yet.
    const offeredFeature = (await (await get(`/v1/features/${featureId}`)).json()) as any;
    expect(offeredFeature.plan.checks.scenarios[0].name).toBe("Shout at Ann");

    expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
    const job = (await (await get(`/v1/jobs/${jobId}`)).json()) as any;
    expect(job.feature_checks).toEqual([ANN_REWRITTEN]);

    const feature = (await (await get(`/v1/features/${featureId}`)).json()) as any;
    expect(feature.plan.checks.scenarios).toEqual([ANN_REWRITTEN, BOB]);
    expect(feature.plan.check_jobs).toEqual([1, 2]);
    expect(feature.plan.checks_text).toContain("Shout loudly at Ann");
    expect(feature.plan.checks_text).not.toContain("Shout at Ann");
    expect(feature.plan.checks_text).toContain("Shout at Bob");
    expect(feature.plan.checks_feature).toContain("Shout loudly at Ann");
    expect(feature.plan.checks_feature).not.toContain("Scenario: Shout at Ann");
    // FR113 / FR107: the later steps read the plan through featureChecksOfJob (runFeatureChecks and the next job's own checks).
    expect(featureChecksOfJob(feature.plan, 1)).toEqual([ANN_REWRITTEN]);
    expect(featureChecksOfJob(feature.plan, 2)).toEqual([BOB]);
    featureStore.update(featureId, { state: "stopped" });
    await settle(jobId);
  }, 480000);

  it("M63ze-AC3: a rewrite approved for a single (non-feature) job leaves every feature plan unchanged", async () => {
    const { featureId, jobId } = await featureWithJobOne();
    // The feature job is left waiting; a separate single job is sent back and its rewrite approved.
    const planBefore = ((await (await get(`/v1/features/${featureId}`)).json()) as any).plan;
    featureStore.update(featureId, { state: "stopped" });
    replies = [NO_QUESTIONS, proposalOf(ANN_REWRITTEN)];
    const res = await post("/v1/jobs", { project: "demo", request: "shout at people" });
    const single = ((await res.json()) as any).id as string;
    await waitFor(`/v1/jobs/${single}`, (j) => j.state === "waiting_for_you" && j.proposals.length === 1, "proposal 1");
    await sendBackWith(single, proposalOf(checkFor("Quiet one", "the quiet greeting for Bob reads nothing")));
    expect((await post(`/v1/jobs/${single}/approve`)).status).toBe(200);
    const job = (await (await get(`/v1/jobs/${single}`)).json()) as any;
    expect(job.feature_checks).toBeUndefined();
    expect(((await (await get(`/v1/features/${featureId}`)).json()) as any).plan).toEqual(planBefore);
    await settle(single);
  }, 480000);

  it("M63ze-AC3: a feature job approved with no open send-back leaves the feature's plan unchanged", async () => {
    const { featureId, jobId } = await featureWithJobOne();
    const planBefore = ((await (await get(`/v1/features/${featureId}`)).json()) as any).plan;
    replies = [];
    expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
    const job = (await (await get(`/v1/jobs/${jobId}`)).json()) as any;
    expect(job.feature_checks.map((s: any) => s.name)).toEqual(["Shout at Ann"]);
    expect(((await (await get(`/v1/features/${featureId}`)).json()) as any).plan).toEqual(planBefore);
    featureStore.update(featureId, { state: "stopped" });
    await settle(jobId);
  }, 480000);

  // Last of the server tests: job 1's signed-off step definition joins the project's step library, so it must not precede tests that propose the rewrite.
  it("M63ze-AC3: after the approved rewrite, job 1's sign-off approval runs the feature's checks (FR113 / FR107) with the rewrite, not the old check", async () => {
    const { featureId, jobId } = await featureWithJobOne();
    await sendBackWith(jobId, proposalOf(ANN_REWRITTEN));
    // The rewrite is approved; its step definition is written, the job is planned and coded, and it waits for sign-off.
    replies = [REWRITTEN_STEPS, REWRITTEN_PLAN, FIX, FINISH];
    expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
    const ready = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(ready.state).toBe("ready_for_sign_off");
    expect(ready.feature_checks).toEqual([ANN_REWRITTEN]);
    // Job 2 is made next (scripted to its first proposal, then cancelled so it takes no later test's replies).
    replies = [REWRITE, NO_QUESTIONS, proposalOf(checkFor("Plain hello", "the quiet greeting reads nothing"))];
    expect((await post(`/v1/jobs/${jobId}/sign-off/approve`)).status).toBe(200);
    const checked = await waitFor(`/v1/features/${featureId}`, (f) => (f.check_runs ?? []).length >= 1, "the feature checks run after job 1");
    const run = checked.check_runs[0];
    expect(run.after_job).toBe(1);
    // The run is given the replaced check: it runs the rewrite (and it passes on job 1's code), never the old "Shout at Ann".
    expect(run.results.map((r: any) => r.name)).toEqual(["Shout loudly at Ann", "Shout at Bob"]);
    expect(run.results[0].result).toBe("pass");
    expect(run.results[1].result).toBe("not_yet_runnable");
    const withJob2 = await waitFor(`/v1/features/${featureId}`, (f) => (f.jobs ?? []).length === 2, "job 2 listed");
    featureStore.update(featureId, { state: "stopped" });
    const job2 = withJob2.jobs[1].id as string;
    await waitFor(`/v1/jobs/${job2}`, (j) => j.state === "waiting_for_you" && j.proposals.length === 1, "job 2 proposal 1");
    expect((await post(`/v1/jobs/${job2}/cancel`)).status).toBe(200);
  }, 600000);

  it("M63ze-AC3: replaceFeatureChecksOfJob puts several new checks at the first old one's place and does nothing without check_jobs", () => {
    const store = new FeatureStore(join(base, "unit-features"));
    const feature = store.create({ name: "demo", language: "typescript" }, "unit");
    const plan = {
      too_big: false as const,
      title: "t",
      jobs: planJobs,
      checks: { feature: "F", scenarios: [BOB, ANN, checkFor("Another for job 2", "the other reads nothing")] },
      checks_feature: "",
      checks_text: "",
      check_jobs: [2, 1, 2],
    };
    store.update(feature.id, { plan });
    replaceFeatureChecksOfJob(store, feature.id, 1, [ANN_REWRITTEN, checkFor("Extra", "the extra reads nothing")]);
    const after = store.get(feature.id)!.plan as any;
    expect(after.checks.scenarios.map((s: any) => s.name)).toEqual(["Shout at Bob", "Shout loudly at Ann", "Extra", "Another for job 2"]);
    expect(after.check_jobs).toEqual([2, 1, 1, 2]);
    const old = { ...plan, check_jobs: undefined };
    store.update(feature.id, { plan: old });
    const untouched = store.get(feature.id)!.plan;
    replaceFeatureChecksOfJob(store, feature.id, 1, [ANN_REWRITTEN]);
    expect(store.get(feature.id)!.plan).toEqual(untouched);
  });
});
