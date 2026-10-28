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
 * M60-T2 / FR106: stopping a feature at any time it has not ended: the branch is kept, the project is released, a running job is
 * stopped and thrown away. A scripted fake Ollama, the starter-kit project.
 */

const base = mkdtempSync(join(tmpdir(), "feature-stop-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const scenarioN = (n: number) => ({
  name: `Shout at Ann ${n}`,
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
/** Steps that need a new `shout` function, so a second job's red gate fails first. */
const shoutStepsN = (n: number) =>
  JSON.stringify({
    files: [
      {
        path: `features/steps/shout${n}.steps.ts`,
        content: `import * as greeting from "../../src/greet.ts";\n${HEAD}const shout = (greeting as unknown as { shout: (name: string) => string }).shout ?? (() => "");\nThen("the loud greeting number ${n} reads {string}", (expected: string) => {\n  assert.equal(shout("Ann"), expected);\n});\n`,
      },
    ],
  });
const goodPlanN = (n: number) => JSON.stringify({ tasks: [{ goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: [`Shout at Ann ${n}`] }] });
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const FIX = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const FIX_SHOUT = JSON.stringify({ action: "edit", path: "src/greet.ts", content: `${GREET_LOUD}export function shout(name: string): string {\n  return greet(name, true);\n}\n` });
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
/** A held model call: the next request of this kind waits until `release()`. */
let hold: { kind: "action" | "too_big"; arrived: boolean; release: () => void; gate: Promise<void> } | null = null;
function holdNext(kind: "action" | "too_big") {
  let release = () => {};
  const gate = new Promise<void>((r) => (release = r));
  const h = { kind, arrived: false, release, gate };
  hold = h;
  return h;
}
const ollama: OllamaStateClient = {
  chat: async function* (r: any, s: any, t: any) {
    const h = hold;
    if (h && !h.arrived && r.format?.properties && h.kind in r.format.properties) {
      h.arrived = true;
      hold = null;
      await h.gate;
    }
    yield* client.chat(r, s, t);
  } as OllamaStateClient["chat"],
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
  replies = [stepsN(n), goodPlanN(n), FINISH, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH, FINISH];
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


const TOO_BIG = JSON.stringify({ too_big: true, reason: "It needs eight jobs", suggested_split: ["Shout in the greeting", "Shout in the farewell"] });
const branchOf = (id: string) => `ken-code/feature-${id}`;
const branchExists = (id: string) => spawnSync("git", ["rev-parse", "--verify", "--quiet", `refs/heads/${branchOf(id)}`], { cwd: folder }).status === 0;
const eventually = async (ok: () => boolean, what: string) => {
  const deadline = Date.now() + 60000;
  while (!ok()) {
    if (Date.now() > deadline) throw new Error(`never ${what}`);
    await Bun.sleep(20);
  }
};

describe("stopping a feature (M60-T2, FR106)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M60-AC5: stop from paused keeps the branch at the same commit and releases the project", async () => {
    const { id, jobId } = await featureWithStuckJob(2, 21);
    const paused = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(paused.pause_choices).toBeDefined();
    const tip = git("rev-parse", branchOf(id));
    expect(tip).not.toBe("");
    // the project is held while the feature lives
    expect((await post("/v1/features", { project: "demo", description: "Another" })).status).toBe(409);

    const res = await post(`/v1/features/${id}/stop`);
    expect(res.status).toBe(200);
    const f = (await res.json()) as any;
    expect(f.state).toBe("stopped");
    expect(typeof f.stopped_at).toBe("string");
    expect(f.pause_choices).toBeUndefined();
    expect(f.paused_job).toEqual({ index: 1, job_id: jobId, outcome: "stuck" });
    expect(f.branch).toBe(branchOf(id));
    expect(branchExists(id)).toBe(true);
    expect(git("rev-parse", branchOf(id))).toBe(tip);
    expect((await feature(id)).state).toBe("stopped");

    // released: a single job, then a new feature, are accepted
    replies = [NO_QUESTIONS, scenariosN(22)];
    const single = await post("/v1/jobs", { project: "demo", request: "A lone change" });
    expect(single.status).toBe(201);
    expect((await post(`/v1/jobs/${((await single.json()) as any).id}/cancel`)).status).toBe(200);
    replies = [ENOUGH];
    const next = await post("/v1/features", { project: "demo", description: "A new feature" });
    expect(next.status).toBe(201);
    const nextId = ((await next.json()) as any).id as string;
    expect((await post(`/v1/features/${nextId}/stop`)).status).toBe(200);
    await Bun.sleep(500); // its question call finishes (and is dropped) before the next test scripts replies
    replies = [];
  }, 480000);

  it("M60-AC5: stop from a too-big plan stops it and releases the project", async () => {
    replies = [ENOUGH, TOO_BIG];
    const made = await post("/v1/features", { project: "demo", description: "A huge feature" });
    expect(made.status).toBe(201);
    const id = ((await made.json()) as any).id as string;
    const waiting = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(waiting.plan.too_big).toBe(true);
    const res = await post(`/v1/features/${id}/stop`);
    expect(res.status).toBe(200);
    const f = (await res.json()) as any;
    expect(f.state).toBe("stopped");
    expect(f.branch).toBeUndefined();
    replies = [ENOUGH, TOO_BIG];
    const again = await post("/v1/features", { project: "demo", description: "Smaller" });
    expect(again.status).toBe(201);
    expect((await post(`/v1/features/${((await again.json()) as any).id}/stop`)).status).toBe(200);
    await Bun.sleep(500);
    replies = [];
  }, 120000);

  it("M60-AC5: stop while a feature job runs stops and throws it away; the feature is stopped, not paused; earlier work stays", async () => {
    // job 1 approved, job 2 running
    const { id, jobId } = await featureWithJob(2, 23);
    replies = [stepsN(23), goodPlanN(23), FIX, FINISH];
    expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    replies = [NO_QUESTIONS, scenariosN(24)];
    expect((await post(`/v1/jobs/${jobId}/sign-off/approve`)).status).toBe(200);
    const two = await waitFor(`/v1/features/${id}`, (x) => x.jobs.length === 2, "job 2");
    const job2 = two.jobs[1].id as string;
    const job1Tip = git("rev-parse", `ken-code/${jobId}`);
    expect(git("rev-parse", branchOf(id))).toBe(job1Tip);
    await waitFor(`/v1/jobs/${job2}`, (j) => j.state === "waiting_for_you", "job 2 waiting_for_you");

    replies = [shoutStepsN(24), goodPlanN(24), FIX_SHOUT, FINISH];
    const held = holdNext("action");
    expect((await post(`/v1/jobs/${job2}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    await eventually(() => held.arrived, "reached the worker");
    const running = (await (await get(`/v1/jobs/${job2}`)).json()) as any;
    expect(running.state).toBe("running");
    const wt = running.worktree.path as string;
    expect(spawnSync("test", ["-d", wt]).status).toBe(0);

    const res = await post(`/v1/features/${id}/stop`);
    expect(res.status).toBe(200);
    const f = (await res.json()) as any;
    expect(f.state).toBe("stopped");
    held.release();
    const j = (await (await get(`/v1/jobs/${job2}`)).json()) as any;
    expect(j.state).toBe("thrown_away");
    expect(j.decisions.some((d: any) => d.kind === "stop")).toBe(true);
    const kinds = j.events.map((e: any) => e.kind);
    expect(kinds).toContain("stopped");
    expect(spawnSync("test", ["-d", wt]).status).not.toBe(0);
    expect(git("branch", "--list", `ken-code/${job2}`)).toBe("");
    await Bun.sleep(200);
    const after = await feature(id);
    expect(after.state).toBe("stopped");
    expect(after.paused_job).toBeUndefined();
    expect(after.jobs[1].outcome).toBe("thrown_away");
    expect(branchExists(id)).toBe(true);
    expect(git("rev-parse", branchOf(id))).toBe(job1Tip);
  }, 480000);

  it("M60-AC5: stop during planning; the plan reply that arrives later is dropped", async () => {
    replies = [ENOUGH, ...planAndChecks(planOf(1))];
    const held = holdNext("too_big");
    const made = await post("/v1/features", { project: "demo", description: "Plan me" });
    const id = ((await made.json()) as any).id as string;
    await eventually(() => held.arrived, "reached the plan call");
    expect((await feature(id)).state).toBe("planning");
    const res = await post(`/v1/features/${id}/stop`);
    expect(res.status).toBe(200);
    expect(((await res.json()) as any).state).toBe("stopped");
    held.release();
    await Bun.sleep(500);
    const f = await feature(id);
    expect(f.state).toBe("stopped");
    expect(f.plan).toBeUndefined();
  }, 120000);

  it("M60-AC1: a running feature whose running job is stopped and thrown away through the job routes is paused, not stopped", async () => {
    const { id, jobId } = await featureWithJob(2, 25);
    replies = [stepsN(25), goodPlanN(25), FIX, FINISH];
    const held = holdNext("action");
    expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    await eventually(() => held.arrived, "reached the worker");
    expect((await post(`/v1/jobs/${jobId}/stop`)).status).toBe(200);
    held.release();
    expect((await post(`/v1/jobs/${jobId}/throw-away`, { confirm: true })).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(f.paused_job).toEqual({ index: 1, job_id: jobId, outcome: "thrown_away" });
    expect(f.pause_choices).toEqual(["try_again", "replan", "stop"]);
    // and the feature stop then ends it, branch kept
    expect((await post(`/v1/features/${id}/stop`)).status).toBe(200);
    expect(branchExists(id)).toBe(true);
  }, 480000);

  it("stopping a stopped feature is refused; an unknown feature is not found", async () => {
    const list = ((await (await get("/v1/features")).json()) as any).features as any[];
    const stopped = list.find((f) => f.state === "stopped");
    const res = await post(`/v1/features/${stopped.id}/stop`);
    expect(res.status).toBe(409);
    expect(((await res.json()) as any).error).toBe("feature_ended");
    const none = await post("/v1/features/no-such-feature/stop");
    expect(none.status).toBe(404);
    expect(((await none.json()) as any).error).toBe("feature_not_found");
  }, 60000);
});
