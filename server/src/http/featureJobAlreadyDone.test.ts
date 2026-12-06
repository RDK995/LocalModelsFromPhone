import { describe, it, expect, afterAll, afterEach } from "bun:test";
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
 * M63zzzzt-T2 / FR216 (2): a feature job whose red gate finds every new scenario passing before the work, while the feature's check run
 * recorded after the previous job shows every one of the job's planned feature checks passing, ends as already done by earlier work:
 * no send-back, not stuck, no commit; the feature records "already_done" and moves on (done after the last job, else the next job is made).
 * Without that check run (missing, for another job, a check not passing) or for a job that is not a feature job, today's send-back and
 * stuck behaviour is unchanged. A scripted fake Ollama, the starter-kit project, the real feature routes.
 */

const base = mkdtempSync(join(tmpdir(), "feature-already-done-"));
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
const rw = (text: string) => JSON.stringify({ request: text });
const feature = async (id: string) => (await (await get(`/v1/features/${id}`)).json()) as any;
const job = async (id: string) => (await (await get(`/v1/jobs/${id}`)).json()) as any;
const chats = () => fake.requests.filter((r) => r.path === "/api/chat" && (r.body?.messages ?? []).length > 0);
const isProposalCall = (r: { body?: any }) => r.body?.format?.properties?.scenarios !== undefined;
const made: string[] = [];
afterEach(() => {
  for (const id of made.splice(0)) featureStore.update(id, { state: "stopped" });
});

/** A feature with `jobs` planned jobs; job 1 is built and approved at sign-off, then job 2 is made and waits for the owner's word. */
async function featureAtJob2(jobs: number, n: number): Promise<{ id: string; job1: string; job2: string }> {
  replies = [ENOUGH, ...planAndChecks(planOf(jobs, n))];
  const res = await post("/v1/features", { project: "demo", description: "Add a shout option" });
  expect(res.status).toBe(201);
  const id = ((await res.json()) as any).id as string;
  made.push(id);
  await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  replies = [rw("Rewritten job 1"), NO_QUESTIONS, proposalOfJob(1, n)];
  expect((await post(`/v1/features/${id}/plan/approve`)).status).toBe(200);
  const f1 = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
  const job1 = f1.jobs[0].id as string;
  await waitFor(`/v1/jobs/${job1}`, (j) => j.state === "waiting_for_you", "job 1 waiting_for_you");
  replies = [stepsN(n), GOOD_PLAN, FIX, FINISH];
  expect((await post(`/v1/jobs/${job1}/approve`)).status).toBe(200);
  expect((await post("/v1/jobs/run-queue")).status).toBe(200);
  const ready = await waitFor(`/v1/jobs/${job1}`, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "job 1 ready_for_sign_off");
  expect(ready.state).toBe("ready_for_sign_off");
  replies = [rw("Rewritten job 2"), NO_QUESTIONS, proposalOfJob(2, n)];
  expect((await post(`/v1/jobs/${job1}/sign-off/approve`)).status).toBe(200);
  const f2 = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 2, "job 2 listed");
  const job2 = f2.jobs[1].id as string;
  await waitFor(`/v1/jobs/${job2}`, (j) => j.state === "waiting_for_you", "job 2 waiting_for_you");
  return { id, job1, job2 };
}

/** Records a check run of the feature as the server would after job `afterJob`: the named checks with the given results. */
function recordCheckRun(id: string, afterJob: number, commit: string, results: Array<[string, "pass" | "fail" | "not_yet_runnable"]>): void {
  const passed = results.filter(([, r]) => r === "pass").length;
  featureStore.update(id, {
    check_runs: [
      {
        at: new Date().toISOString(),
        after_job: afterJob,
        commit,
        results: results.map(([name, result]) => ({ name, result })),
        passed,
        total: results.length,
        summary: `${passed} of ${results.length} feature checks pass`,
      },
    ],
  });
}

/** FR220 (1): the feature's base check run (after job 0), in which the named checks had the given results; an already-done job needs a planned check seen not passing in an earlier run. */
function recordBaseRun(id: string, commit: string, results: Array<[string, "pass" | "fail" | "not_yet_runnable"]>): void {
  const passed = results.filter(([, r]) => r === "pass").length;
  featureStore.update(id, {
    base_check_run: {
      at: new Date().toISOString(),
      after_job: 0,
      commit,
      results: results.map(([name, result]) => ({ name, result })),
      passed,
      total: results.length,
      summary: `${passed} of ${results.length} feature checks pass`,
    },
  });
}

/** Step definitions that all pass before the work: job 2's farewell check and the extra scenarios "passed before the work although marked new" (FR67). */
const passingSteps = (n: number) =>
  JSON.stringify({
    files: [
      {
        path: `features/steps/farewell${n}.steps.ts`,
        content:
          `${HEAD}Then("the farewell number ${n} for Ann reads {string}", (expected: string) => {\n  assert.ok(expected.length > 0);\n});\n` +
          `Then("the farewell for Bob number ${n} reads {string}", (expected: string) => {\n  assert.ok(expected.length > 0);\n});\n` +
          `Then("the farewell for Cara number ${n} reads {string}", (expected: string) => {\n  assert.ok(expected.length > 0);\n});\n`,
      },
    ],
  });
/** Job 2's feature check plus `extra` further new scenarios of the proposer's own (each settled one is relabelled, so a re-proposal needs a fresh new one). */
const withExtra = (n: number, extra: Array<"Bob" | "Cara">) =>
  JSON.stringify({
    feature: "Farewell",
    scenarios: [
      farewellCheck(n),
      ...extra.map((who) => ({
        name: `Say goodbye to ${who}`,
        label: "new",
        given: [{ phrase: "the name {string}", args: [who] }],
        when: [{ phrase: "I greet them", args: [] }],
        then: [{ new_step: `the farewell for ${who} number ${n} reads "Bye, ${who}"` }],
      })),
    ],
  });
const SIGN = "passed before the work although marked new";
const sentBackEvents = (j: any) => j.events.filter((e: any) => e.kind === "checks_sent_back").length;
const alreadyDone = (j: any) => j.events.filter((e: any) => e.kind === "already_done");

/** Runs the queued job `jobId` (approved checks that pass before the work) through MAX_MISLABEL_SEND_BACKS send-backs to stuck, as today. */
async function sendBacksThenStuck(jobId: string, n: number): Promise<void> {
  const bad = passingSteps(n);
  const from = chats().length;
  replies = [bad, bad, withExtra(n, ["Bob"])];
  expect((await post("/v1/jobs/run-queue")).status).toBe(200);
  const first = await waitFor(`/v1/jobs/${jobId}`, (j) => ["stuck", "approved"].includes(j.state) || (j.waiting_for === "approval" && j.proposals.length === 2), "its send-back offered");
  expect(first.state).toBe("waiting_for_you");
  expect(sentBackEvents(first)).toBe(1);
  expect(alreadyDone(first)).toEqual([]);
  const proposalCalls = chats().slice(from).filter(isProposalCall);
  expect(proposalCalls.length).toBe(1);
  const asked = JSON.stringify(proposalCalls[0].body.messages);
  expect(asked).toContain("a scenario's label did not match what the red gate saw");
  expect(asked).toContain("Say goodbye");
  expect(asked).toContain(SIGN);

  replies = [bad, bad, withExtra(n, ["Bob", "Cara"])];
  expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
  expect((await post("/v1/jobs/run-queue")).status).toBe(200);
  const second = await waitFor(`/v1/jobs/${jobId}`, (j) => ["stuck", "approved"].includes(j.state) || (j.waiting_for === "approval" && j.proposals.length === 3), "its second send-back offered");
  expect(second.state).toBe("waiting_for_you");
  expect(sentBackEvents(second)).toBe(2);

  replies = [bad, bad];
  expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
  expect((await post("/v1/jobs/run-queue")).status).toBe(200);
  const done = await waitFor(`/v1/jobs/${jobId}`, (j) => ["stuck", "approved"].includes(j.state) || (j.waiting_for === "approval" && j.proposals.length === 4), "stuck");
  expect(done.state).toBe("stuck");
  expect(done.stuck.failing_check).toBe("red_gate");
  expect(done.stuck.reason).toContain("sent back 2 times");
  expect(sentBackEvents(done)).toBe(2);
  expect(alreadyDone(done)).toEqual([]);
}

describe("a feature job whose planned checks already pass ends as already done (M63zzzzt-T2, FR216 (2))", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63zzzzt-AC4: the last job (2 of 2) ends as already done, adds no commit, and the feature is done", async () => {
    const { id, job2 } = await featureAtJob2(2, 11);
    const branch = (await feature(id)).branch as string;
    const tip = git("rev-parse", branch);
    recordCheckRun(id, 1, tip, [["Shout at Ann", "pass"], ["Say goodbye", "pass"]]);
    recordBaseRun(id, tip, [["Say goodbye", "fail"]]);
    const bad = passingSteps(11);
    const from = chats().length;
    replies = [bad, bad];
    expect((await post(`/v1/jobs/${job2}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const ended = await waitFor(`/v1/jobs/${job2}`, (j) => ["stuck", "approved", "stopped"].includes(j.state) || (j.waiting_for === "approval" && j.proposals.length === 2), "ended as already done");
    expect(ended.state).toBe("approved");
    expect(ended.stuck).toBeNull();
    expect(ended.sign_off).toBeNull();
    expect(sentBackEvents(ended)).toBe(0);
    const events = alreadyDone(ended);
    expect(events.length).toBe(1);
    expect(events[0].detail).toContain("after job 1");
    expect(events[0].detail).toContain(tip);
    expect(events[0].detail).toContain('"Say goodbye"');
    expect(chats().slice(from).filter(isProposalCall).length).toBe(0);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state !== "running", "the feature done");
    expect(f.state).toBe("done");
    expect(f.progress).toBe("job 2 of 2");
    expect(f.jobs.length).toBe(2);
    expect(f.jobs[1].id).toBe(job2);
    expect(f.jobs[1].outcome).toBe("already_done");
    expect(f.jobs[1].ended_at).toBeString();
    // no commit: the feature branch and the job's branch are at the check run's commit
    expect(git("rev-parse", branch)).toBe(tip);
    expect(git("rev-parse", `ken-code/${job2}`)).toBe(tip);
    expect(f.check_runs.length).toBe(1);
  }, 600000);

  it("M63zzzzt-AC4: job 2 of 3 ends as already done and the feature makes job 3", async () => {
    const { id, job2 } = await featureAtJob2(3, 12);
    const branch = (await feature(id)).branch as string;
    const tip = git("rev-parse", branch);
    recordCheckRun(id, 1, tip, [["Shout at Ann", "pass"], ["Say goodbye", "pass"], ["Shout at Ann (job 3)", "fail"]]);
    recordBaseRun(id, tip, [["Say goodbye", "fail"]]);
    const bad = passingSteps(12);
    replies = [bad, bad, rw("Rewritten job 3"), NO_QUESTIONS, proposalOfJob(3, 12)];
    expect((await post(`/v1/jobs/${job2}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const ended = await waitFor(`/v1/jobs/${job2}`, (j) => ["stuck", "approved", "stopped"].includes(j.state) || (j.waiting_for === "approval" && j.proposals.length === 2), "ended as already done");
    expect(ended.state).toBe("approved");
    expect(sentBackEvents(ended)).toBe(0);
    expect(alreadyDone(ended).length).toBe(1);
    const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 3, "job 3 made");
    expect(f.state).toBe("running");
    expect(f.current_job).toBe(3);
    expect(f.progress).toBe("job 3 of 3");
    expect(f.jobs[1].outcome).toBe("already_done");
    await waitFor(`/v1/jobs/${f.jobs[2].id}`, (j) => j.state === "waiting_for_you", "job 3 waiting_for_you");
    expect(git("rev-parse", branch)).toBe(tip);
  }, 600000);

  it("M63zzzzt-AC4: job 2's only new check is settled by the project's typecheck command (send-backs used up), it ends as already done", async () => {
    const typecheck = {
      name: "Typecheck passes",
      label: "new",
      given: [{ new_step: "the project has its source files" }],
      when: [{ new_step: "I run the project typecheck command" }],
      then: [{ new_step: "the typecheck succeeds" }],
    };
    const { id, job2 } = await featureAtJob2(2, 13);
    const branch = (await feature(id)).branch as string;
    const tip = git("rev-parse", branch);
    // two send-backs first (no check run recorded; MAX_MISLABEL_SEND_BACKS), as today, so the typecheck settling meets the cap
    const bad = passingSteps(13);
    const keeping = (c: any) => ({ ...c, label: "keeps_working" });
    const goodbyes = JSON.parse(withExtra(13, ["Bob"])).scenarios;
    for (const offered of [2, 3]) {
      const proposal =
        offered === 2
          ? withExtra(13, ["Bob"])
          : JSON.stringify({ feature: "Farewell", scenarios: [...goodbyes.map(keeping), typecheck] });
      replies = [bad, bad, proposal];
      expect((await post(`/v1/jobs/${job2}/approve`)).status).toBe(200);
      expect((await post("/v1/jobs/run-queue")).status).toBe(200);
      const sent = await waitFor(`/v1/jobs/${job2}`, (j) => ["stuck", "approved", "stopped"].includes(j.state) || (j.waiting_for === "approval" && j.proposals.length === offered), `proposal ${offered} offered`);
      expect(sent.state).toBe("waiting_for_you");
      expect(sentBackEvents(sent)).toBe(offered - 1);
      expect(alreadyDone(sent)).toEqual([]);
    }
    // now the check run after job 1 shows the planned check passing: the third approval ends the job as already done
    recordCheckRun(id, 1, tip, [["Shout at Ann", "pass"], ["Say goodbye", "pass"]]);
    recordBaseRun(id, tip, [["Say goodbye", "fail"]]);
    const from = chats().length;
    replies = [];
    expect((await post(`/v1/jobs/${job2}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const ended = await waitFor(`/v1/jobs/${job2}`, (j) => ["stuck", "approved", "stopped"].includes(j.state) || (j.waiting_for === "approval" && j.proposals.length === 4), "ended as already done");
    expect(ended.state).toBe("approved");
    expect(ended.stuck).toBeNull();
    expect(sentBackEvents(ended)).toBe(2);
    const events = alreadyDone(ended);
    expect(events.length).toBe(1);
    expect(events[0].detail).toContain("after job 1");
    expect(events[0].detail).toContain(tip);
    expect(events[0].detail).toContain('"Say goodbye"');
    expect(ended.events.some((e: any) => e.kind === "checks_settled_by_command")).toBe(false);
    expect(chats().slice(from).filter(isProposalCall).length).toBe(0);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state !== "running", "the feature done");
    expect(f.state).toBe("done");
    expect(f.jobs[1].outcome).toBe("already_done");
    expect(git("rev-parse", branch)).toBe(tip);
    expect(git("rev-parse", `ken-code/${job2}`)).toBe(tip);
  }, 600000);

  it("M63zzzzt-AC5: with no check run recorded, the checks are sent back and the job becomes stuck as today", async () => {
    const { id, job2 } = await featureAtJob2(2, 21);
    expect((await feature(id)).check_runs ?? []).toEqual([]);
    expect((await post(`/v1/jobs/${job2}/approve`)).status).toBe(200);
    await sendBacksThenStuck(job2, 21);
    expect((await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused")).jobs[1].outcome).toBe("stuck");
  }, 900000);

  it("M63zzzzt-AC5: with a check run recorded for another job (after job 0, after job 2), the send-back and stuck are as today", async () => {
    const { id, job2 } = await featureAtJob2(2, 22);
    const tip = git("rev-parse", (await feature(id)).branch);
    recordCheckRun(id, 0, tip, [["Shout at Ann", "pass"], ["Say goodbye", "pass"]]);
    const runs = (await feature(id)).check_runs;
    featureStore.update(id, { check_runs: [...runs, { ...runs[0], after_job: 2 }] });
    expect((await post(`/v1/jobs/${job2}/approve`)).status).toBe(200);
    await sendBacksThenStuck(job2, 22);
  }, 900000);

  it("M63zzzzt-AC5: with one of job 2's planned checks not passing in the run after job 1, the send-back and stuck are as today", async () => {
    const { id, job2 } = await featureAtJob2(2, 23);
    const tip = git("rev-parse", (await feature(id)).branch);
    recordCheckRun(id, 1, tip, [["Shout at Ann", "pass"], ["Say goodbye", "not_yet_runnable"]]);
    expect((await post(`/v1/jobs/${job2}/approve`)).status).toBe(200);
    await sendBacksThenStuck(job2, 23);
  }, 900000);

  it("M63zzzzt-AC5: a job that is not a feature job is sent back and becomes stuck as today", async () => {
    replies = [NO_QUESTIONS, proposalOfJob(2, 24)];
    const res = await post("/v1/jobs", { project: "demo", request: "say goodbye" });
    const single = ((await res.json()) as any).id as string;
    await waitFor(`/v1/jobs/${single}`, (j) => j.state === "waiting_for_you" && j.proposals.length === 1, "proposal 1");
    expect((await job(single)).feature).toBeUndefined();
    expect((await post(`/v1/jobs/${single}/approve`)).status).toBe(200);
    await sendBacksThenStuck(single, 24);
  }, 900000);
});
