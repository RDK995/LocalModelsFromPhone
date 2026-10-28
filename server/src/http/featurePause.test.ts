import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { FeatureStore } from "../jobs/featureStore";
import { pauseChoices } from "../jobs/featureJobs";
import { createProject } from "../jobs/createProject";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M60-T1 / FR106: a feature job that becomes stuck, not agreed or thrown away pauses its feature, and the record says which job
 * paused it and which choices it offers. A scripted fake Ollama, the starter-kit project.
 */

const base = mkdtempSync(join(tmpdir(), "feature-pause-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const scenarioN = (n: number) => ({
  name: "Shout at Ann",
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
const featureCheck = (name: string) => ({
  name,
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: "the greeting is in capital letters" }],
});
const planOf = (jobs: number, independent = false) =>
  JSON.stringify({
    too_big: false,
    title: "Shout option",
    jobs: Array.from({ length: jobs }, (_, i) => ({ title: `Job ${i + 1}`, request: `Do the change number ${i + 1}`, builds_on: i === 0 || independent ? [] : [i] })),
    checks: { feature: "Shout option", scenarios: [featureCheck("Shout at Ann"), featureCheck("Shout at Bob")] },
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
const settled = (j: any) => !["running", "queued", "clarifying"].includes(j.state);

/** A feature with `jobs` planned jobs whose first job is made and waits for the owner's word (waiting_for_you). */
async function featureWithJob(jobs: number, n: number, independent = false): Promise<{ id: string; jobId: string }> {
  replies = [ENOUGH, ...planAndChecks(planOf(jobs, independent))];
  const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
  expect(made.status).toBe(201);
  const id = ((await made.json()) as any).id as string;
  await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  replies = [NO_QUESTIONS, scenariosN(n)];
  const approved = (await (await post(`/v1/features/${id}/plan/approve`)).json()) as any;
  const jobId = approved.jobs[0].id as string;
  await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
  return { id, jobId };
}

/** The same, with job 1 run until it is stuck (the model finishes without making the change). */
async function featureWithStuckJob(jobs: number, n: number): Promise<{ id: string; jobId: string }> {
  const made = await featureWithJob(jobs, n);
  replies = [stepsN(n), GOOD_PLAN, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH];
  expect((await post(`/v1/jobs/${made.jobId}/approve`)).status).toBe(200);
  expect((await post("/v1/jobs/run-queue")).status).toBe(200);
  // the job asks what to do about the failing task; "Stop the job" makes it stuck
  const asked = await waitFor(`/v1/jobs/${made.jobId}`, (j) => j.state === "stuck" || (j.state === "waiting_for_you" && j.waiting_for === "task_question"), "stuck or asking");
  if (asked.state !== "stuck") {
    const stop = (asked.task_question.options as string[]).findIndex((o) => o.startsWith("Stop"));
    expect(stop).toBeGreaterThanOrEqual(0);
    expect((await post(`/v1/jobs/${made.jobId}/task-question`, { choice: stop })).status).toBe(200);
    await waitFor(`/v1/jobs/${made.jobId}`, (j) => j.state === "stuck", "stuck");
  }
  return made;
}
const feature = async (id: string) => (await (await get(`/v1/features/${id}`)).json()) as any;
const featureFiles = () => readdirSync(join(base, "features")).sort().map((f) => `${f}:${readFileSync(join(base, "features", f), "utf-8")}`);

describe("a feature job that does not finish pauses its feature (M60-T1, FR106)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("pauseChoices: skip only when no later job builds on the paused one", () => {
    const plan = { jobs: [{ builds_on: [] }, { builds_on: [1] }, { builds_on: [] }] } as any;
    expect(pauseChoices(plan, 1)).toEqual(["try_again", "replan", "stop"]);
    expect(pauseChoices(plan, 2)).toEqual(["try_again", "skip", "replan", "stop"]);
    expect(pauseChoices(plan, 3)).toEqual(["try_again", "skip", "replan", "stop"]);
  });

  it("M60-AC1: a stuck job pauses the feature, with the job, its outcome and the choices", async () => {
    const { id, jobId } = await featureWithStuckJob(3, 11);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(f.pause_reason).toContain("Job 1 (Job 1) is stuck");
    expect(f.paused_job).toEqual({ index: 1, job_id: jobId, outcome: "stuck" });
    expect(f.pause_choices).toEqual(["try_again", "replan", "stop"]);
    expect(f.jobs[0].outcome).toBe("stuck");
    expect(typeof f.jobs[0].ended_at).toBe("string");

    // thrown away afterwards: the first pause stays, the job's outcome becomes thrown_away
    expect((await post(`/v1/jobs/${jobId}/throw-away`, { confirm: true })).status).toBe(200);
    const g = await waitFor(`/v1/features/${id}`, (x) => x.jobs[0].outcome === "thrown_away", "thrown_away outcome");
    expect(g.state).toBe("paused");
    expect(g.paused_job).toEqual({ index: 1, job_id: jobId, outcome: "stuck" });
    expect(g.pause_reason).toBe(f.pause_reason);
    featureStore.update(id, { state: "stopped" });
  }, 480000);

  it("M60-AC1: a job rejected three times is not agreed and pauses the feature", async () => {
    const { id, jobId } = await featureWithJob(2, 12);
    for (let i = 0; i < 3; i++) {
      const res = await post(`/v1/jobs/${jobId}/reject`, { note: "no" });
      expect(res.status).toBe(200);
      if (i < 2) {
        replies = [NO_QUESTIONS, scenariosN(12)];
        await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
      }
    }
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(f.pause_reason).toContain("was not agreed");
    expect(f.paused_job).toEqual({ index: 1, job_id: jobId, outcome: "not_agreed" });
    expect(f.pause_choices).toEqual(["try_again", "replan", "stop"]);
    expect(f.jobs[0].outcome).toBe("not_agreed");
    expect(typeof f.jobs[0].ended_at).toBe("string");
    featureStore.update(id, { state: "stopped" });
  }, 480000);

  it("M60-AC1: a not-started job cancelled pauses the feature, and skip is offered when nothing builds on it", async () => {
    const { id, jobId } = await featureWithJob(2, 13, true);
    expect((await post(`/v1/jobs/${jobId}/cancel`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(f.pause_reason).toContain("was thrown away");
    expect(f.paused_job).toEqual({ index: 1, job_id: jobId, outcome: "thrown_away" });
    expect(f.pause_choices).toEqual(["try_again", "skip", "replan", "stop"]);
    expect(f.jobs[0].outcome).toBe("thrown_away");
    featureStore.update(id, { state: "stopped" });
  }, 480000);

  it("a job thrown away by a feature that was stopped leaves the feature stopped", async () => {
    const { id, jobId } = await featureWithJob(2, 14);
    featureStore.update(id, { state: "stopped" });
    expect((await post(`/v1/jobs/${jobId}/cancel`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.jobs[0].outcome === "thrown_away", "outcome");
    expect(f.state).toBe("stopped");
    expect(f.paused_job).toBeUndefined();
  }, 480000);

  it("M60: a job approved at sign-off whose feature is stopped does not move the feature branch", async () => {
    const { id, jobId } = await featureWithJob(2, 15);
    replies = [stepsN(15), GOOD_PLAN, FIX, FINISH];
    expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    featureStore.update(id, { state: "stopped" });
    const before = git("rev-parse", `ken-code/feature-${id}`);
    expect((await post(`/v1/jobs/${jobId}/sign-off/approve`)).status).toBe(200);
    expect(git("rev-parse", `ken-code/feature-${id}`)).toBe(before);
    expect(before).not.toBe(git("rev-parse", `ken-code/${jobId}`));
    const f = await feature(id);
    expect(f.state).toBe("stopped");
    expect(f.jobs.length).toBe(1);
    expect(f.jobs[0].outcome).toBe("approved");
  }, 480000);

  it("a single job outside a feature that is cancelled changes no feature record", async () => {
    const files = featureFiles();
    const res = await post("/v1/jobs", { project: "demo", request: "Do a lone change" });
    expect(res.status).toBe(201);
    const lone = ((await res.json()) as any).id as string;
    expect((await post(`/v1/jobs/${lone}/cancel`)).status).toBe(200);
    await Bun.sleep(100);
    expect(((await (await get(`/v1/jobs/${lone}`)).json()) as any).state).toBe("thrown_away");
    expect(featureFiles()).toEqual(files);
  }, 60000);
});
