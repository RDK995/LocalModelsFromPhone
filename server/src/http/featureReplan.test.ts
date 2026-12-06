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
 * M60-T4 / FR106: a paused feature is re-planned: a new list for the jobs not yet approved, approved or rejected as a plan is. A scripted fake Ollama, the starter-kit project.
 */

const base = mkdtempSync(join(tmpdir(), "feature-replan-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const scenarioN = (n: number) => ({
  name: "Shout at Ann",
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
const goodTask = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] };
const GOOD_PLAN = JSON.stringify({ tasks: [goodTask] });
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const FIX = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const FINISH = JSON.stringify({ action: "finish", summary: "done" });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
/** M63j / FR113: job 1's own feature check is `scenarioN(n)` and job 2's is `farewellOf(n)`, word for word, so their proposals carry them. */
const planOf = (jobs: number, n: number, independent = false) =>
  JSON.stringify({
    too_big: false,
    title: "Shout option",
    jobs: Array.from({ length: jobs }, (_, i) => ({ title: `Job ${i + 1}`, request: `Do the change number ${i + 1}`, builds_on: i === 0 || independent ? [] : [i] })),
    checks: { feature: "Shout option", scenarios: [scenarioN(n), farewellOf(n)] },
  });

let replies: string[] = [];

/** M63h / FR112: a plan reply is followed by its checks call; the checks reply is the plan's old `checks`, each check naming its job (round-robin over the jobs). */
const planAndChecks = (plan: string): string[] => {
  const { checks, jobs } = JSON.parse(plan);
  const n = jobs.length;
  const perJob = new Array<number>(n + 1).fill(0);
  const scenarios: any[] = [];
  const put = (s: any, job: number) => {
    if (perJob[job] < 2) {
      perJob[job]++;
      scenarios.push({ ...s, job });
    }
  };
  checks.scenarios.forEach((s: any, i: number) => put(s, (i % n) + 1));
  for (let j = 1; j <= n; j++) if (perJob[j] === 0) put({ ...checks.scenarios[0], name: `${checks.scenarios[0].name} (job ${j})` }, j);
  return [plan, JSON.stringify({ feature: checks.feature, scenarios })];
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
const farewellOf = (n: number, name = "Say goodbye") => ({
  name,
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: `the farewell number ${n} for Ann reads "Bye, Ann"` }],
});
const farewellScenarios = (n: number, name = "Say goodbye") => JSON.stringify({ feature: "Farewell", scenarios: [farewellOf(n, name)] });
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
  replies = [rw("Rewritten job 1"), NO_QUESTIONS, scenariosN(n)];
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

/** A feature whose job 1 was approved at sign-off and whose job 2 went stuck: paused on job 2. */
async function pausedOnJob2(jobs: number, n: number): Promise<{ id: string; job1: string; job2: string }> {
  const { id, jobId } = await featureWithJob(jobs, n);
  await runJob(jobId, [stepsN(n), GOOD_PLAN, FIX, FINISH], "ready_for_sign_off");
  replies = [rw("Rewritten job 2"), NO_QUESTIONS, farewellScenarios(n)];
  expect((await post(`/v1/jobs/${jobId}/sign-off/approve`)).status).toBe(200);
  const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 2, "job 2 listed");
  const job2 = f.jobs[1].id as string;
  await waitFor(`/v1/jobs/${job2}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
  await runJob(job2, [farewellSteps(n), farewellPlan, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH], "stuck");
  const p = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
  expect(p.paused_job).toEqual({ index: 2, job_id: job2, outcome: "stuck" });
  return { id, job1: jobId, job2 };
}

const newList = (n: number) => JSON.stringify({ jobs: [{ title: `New job ${n}`, request: `Do the new change ${n}`, builds_on: [1] }, { title: `New job ${n}b`, request: `Do the other new change ${n}`, builds_on: [1, 2] }] });
/** M63i / FR112: the checks reply to a re-plan: one check for each new job from..from+count-1, named with `tag` so it is unique. */
const newChecks = (from: number, count: number, tag: string, n: number) =>
  JSON.stringify({
    feature: "Shout option",
    scenarios: Array.from({ length: count }, (_, i) => ({ ...farewellOf(n, `New check ${tag} for job ${from + i}`), job: from + i })),
  });
const replanCalls = () => fake.requests.filter((r) => r.path === "/api/chat" && String(r.body?.messages?.[0]?.content).includes("re-planning part of a feature"));

describe("a paused feature is re-planned (M60-T4, FR106)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("unknown feature is 404; a feature that is not paused is 409 feature_not_paused", async () => {
    const res = await post("/v1/features/no-such-feature/replan");
    expect(res.status).toBe(404);
    expect(((await res.json()) as any).error).toBe("feature_not_found");
    const { id } = await featureWithJob(2, 50);
    const again = await post(`/v1/features/${id}/replan`);
    expect(again.status).toBe(409);
    expect(((await again.json()) as any).error).toBe("feature_not_paused");
    expect((await feature(id)).state).toBe("running");
    featureStore.update(id, { state: "stopped" });
  }, 480000);

  it("M60-AC4: re-plan asks for a new list with the handoff note and reason; approving keeps the branch and checks and makes the new job 2", async () => {
    const { id, job1, job2 } = await pausedOnJob2(3, 51);
    const before = await feature(id);
    const tip = git("rev-parse", `ken-code/feature-${id}`);
    expect(tip).toBe(git("rev-parse", `ken-code/${job1}`));
    const calls = replanCalls().length;
    replies = [newList(1), newChecks(2, 2, "1", 51)];
    const res = await post(`/v1/features/${id}/replan`);
    expect(res.status).toBe(200);
    const answer = (await res.json()) as any;
    expect(answer.state).toBe("planning");
    expect(answer.pause_choices).toBeUndefined();
    expect(answer.paused_job).toEqual(before.paused_job);
    expect(answer.replan.from_index).toBe(2);

    const waiting = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(waiting.replan.proposed.length).toBe(2);
    expect(waiting.plan.checks).toEqual(before.plan.checks);
    expect(waiting.plan.jobs).toEqual(before.plan.jobs);
    expect(replanCalls().length - calls).toBe(1);
    const asked = replanCalls()[replanCalls().length - 1];
    const text = asked.body.messages.map((m: any) => m.content).join("\n");
    expect(text).toContain(waiting.replan.handoff_note);
    expect(waiting.replan.handoff_note).toContain("approved");
    expect(waiting.replan.handoff_note).toContain("stuck");
    expect(text).toContain(before.pause_reason);
    expect(text).toContain("not yet approved");

    replies = [rw("Rewritten new job 2"), NO_QUESTIONS, farewellScenarios(51, "New check 1 for job 2")];
    const approved = await post(`/v1/features/${id}/plan/approve`);
    expect(approved.status).toBe(200);
    const ok = (await approved.json()) as any;
    expect(ok.state).toBe("running");
    expect(ok.current_job).toBe(2);
    expect(ok.progress).toBe("job 2 of 3");
    expect(ok.branch).toBe(before.branch);
    expect(ok.base_commit).toBe(before.base_commit);
    // FR112: the kept jobs' checks (job 1's) stay as they were, then the checks scripted for the new jobs 2 and 3
    const kept = before.plan.checks.scenarios.filter((_: any, i: number) => before.plan.check_jobs[i] < 2);
    expect(ok.plan.checks.scenarios.slice(0, kept.length)).toEqual(kept);
    expect(ok.plan.checks.scenarios.map((s: any) => s.name)).toEqual([...kept.map((s: any) => s.name), "New check 1 for job 2", "New check 1 for job 3"]);
    expect(ok.plan.check_jobs).toEqual([...before.plan.check_jobs.filter((j: number) => j < 2), 2, 3]);
    expect(ok.plan.jobs).toEqual([before.plan.jobs[0], ...waiting.replan.proposed]);
    expect(ok.replan).toBeUndefined();
    expect(ok.paused_job).toBeUndefined();
    expect(ok.replans.length).toBe(1);
    expect(ok.replans[0].from_index).toBe(2);
    expect(ok.replans[0].replaced).toEqual(before.plan.jobs.slice(1));
    expect(ok.replans[0].with).toEqual(waiting.replan.proposed);
    expect(git("rev-parse", `ken-code/feature-${id}`)).toBe(tip);

    const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 3, "new job 2 listed");
    expect(f.jobs[2].id).not.toBe(job2);
    expect(f.jobs[2].index).toBe(2);
    expect(f.jobs[2].title).toBe("New job 1");
    const made = await waitFor(`/v1/jobs/${f.jobs[2].id}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
    expect(made.request).toBe("Rewritten new job 2");
    const after = await waitFor(`/v1/features/${id}`, () => true, "re-read feature");
    const entry = after.job_requests.filter((r: any) => r.index === 2);
    expect(entry[entry.length - 1].planned_request).toBe("Do the new change 1");
    featureStore.update(id, { state: "stopped" });
  }, 600000);

  it("M60-AC4: the 3rd rejected re-planned list returns the feature to paused, not to not agreed", async () => {
    const { id } = await pausedOnJob2(3, 52);
    const before = await feature(id);
    replies = [newList(1), newChecks(2, 2, "1", 52)];
    expect((await post(`/v1/features/${id}/replan`)).status).toBe(200);
    for (let k = 1; k <= 3; k++) {
      const w = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
      expect(w.replan.rejections.length).toBe(k - 1);
      replies = [newList(k + 1), newChecks(2, 2, String(k + 1), 52)];
      const rej = await post(`/v1/features/${id}/plan/reject`, { note: `Not that, try ${k}` });
      expect(rej.status).toBe(200);
      const body = (await rej.json()) as any;
      if (k < 3) {
        expect(body.state).toBe("planning");
        expect(body.replan.rejections.length).toBe(k);
        expect(body.replan.rejections[k - 1].note).toBe(`Not that, try ${k}`);
      } else {
        expect(body.state).toBe("paused");
        expect(body.pause_choices).toEqual(["try_again", "stop"]);
        expect(body.pause_step).toBe("re_plan");
        expect(body.paused_job).toEqual(before.paused_job);
        expect(body.replan).toBeUndefined();
      }
    }
    const last = replanCalls()[replanCalls().length - 1];
    expect(last.body.messages.map((m: any) => m.content).join("\n")).toContain("Not that, try 2");
    const after = await feature(id);
    expect(after.state).toBe("paused");
    expect(after.plan).toEqual(before.plan);
    featureStore.update(id, { state: "stopped" });
  }, 600000);

  it("a re-plan whose reply never fits pauses the feature again with its choices", async () => {
    const { id } = await pausedOnJob2(3, 53);
    const before = await feature(id);
    replies = ["{}", "{}", "{}"];
    expect((await post(`/v1/features/${id}/replan`)).status).toBe(200);
    const p = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(p.pause_choices).toEqual(["try_again", "stop"]);
    expect(p.pause_step).toBe("re_plan");
    expect(p.replan).toBeUndefined();
    expect(p.paused_job).toEqual(before.paused_job);
    featureStore.update(id, { state: "stopped" });
  }, 600000);
});
