import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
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
 * M57-T2 / FR104: approving a feature job at sign-off moves the feature branch on (fast-forward only) and makes the next job at once,
 * pauses the feature when it cannot, or finishes it after the last job. A scripted fake Ollama, the starter-kit project.
 */

const base = mkdtempSync(join(tmpdir(), "feature-jobs-approve-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const scenarioN = (n: number, name = "Shout at Ann") => ({
  name,
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: `the loud greeting number ${n} reads "HELLO, ANN!"` }],
});
const scenariosN = (n: number, name = "Shout at Ann") => JSON.stringify({ feature: "Greeting", scenarios: [scenarioN(n, name)] });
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
// M63j / FR113: job 1's own feature check is the very scenario its scripted proposal carries (step number n); job 2's is "Shout at Bob" (step number 2)
const planOf = (jobs: number, n: number) =>
  JSON.stringify({
    too_big: false,
    title: "Shout option",
    jobs: Array.from({ length: jobs }, (_, i) => ({ title: `Job ${i + 1}`, request: `Do the change number ${i + 1}`, builds_on: i === 0 ? [] : [i] })),
    checks: { feature: "Shout option", scenarios: jobs === 1 ? [scenarioN(n)] : [scenarioN(n), scenarioN(2, "Shout at Bob")] },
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

/** A feature with `jobs` planned jobs whose first job (written as shout step number `n`) has reached ready_for_sign_off. */
async function featureWithJobReady(jobs: number, n: number): Promise<{ id: string; jobId: string }> {
  replies = [ENOUGH, ...planAndChecks(planOf(jobs, n))];
  const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
  expect(made.status).toBe(201);
  const id = ((await made.json()) as any).id as string;
  await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  replies = [NO_QUESTIONS, scenariosN(n)];
  const approved = (await (await post(`/v1/features/${id}/plan/approve`)).json()) as any;
  expect(approved.progress).toBe(`job 1 of ${jobs}`);
  const jobId = approved.jobs[0].id as string;
  await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies = [stepsN(n), GOOD_PLAN, FIX, FINISH];
  expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
  expect((await post("/v1/jobs/run-queue")).status).toBe(200);
  const ready = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
  expect(ready.state).toBe("ready_for_sign_off");
  return { id, jobId };
}

describe("a feature job's sign-off approval moves the feature on (M57-T2, FR104)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M57-AC2: the branch fast-forwards to the job's final commit, the job branch stays, and job 2 is made at once from it", async () => {
    const { id, jobId } = await featureWithJobReady(2, 1);
    const jobBranch = `ken-code/${jobId}`;
    const tip = git("rev-parse", jobBranch);
    expect(git("rev-parse", `ken-code/feature-${id}`)).not.toBe(tip);

    replies = [NO_QUESTIONS, scenariosN(2, "Shout at Bob")];
    const res = await post(`/v1/jobs/${jobId}/sign-off/approve`);
    expect(res.status).toBe(200);
    expect(((await res.json()) as any).state).toBe("approved");
    expect(git("rev-parse", `ken-code/feature-${id}`)).toBe(tip);
    expect(spawnSync("git", ["rev-parse", "--verify", jobBranch], { cwd: folder }).status).toBe(0);

    const f = (await (await get(`/v1/features/${id}`)).json()) as any;
    expect(f.state).toBe("running");
    expect(f.progress).toBe("job 2 of 2");
    expect(f.current_job).toBe(2);
    expect(f.jobs.length).toBe(2);
    expect(f.jobs[1].title).toBe("Job 2");
    const job2 = f.jobs[1].id as string;
    const waiting = await waitFor(`/v1/jobs/${job2}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
    expect(waiting.request).toBe("Do the change number 2");
    expect(waiting.feature).toEqual({ id, index: 2, total: 2, branch: `ken-code/feature-${id}` });

    expect((await post(`/v1/jobs/${job2}/approve`)).status).toBe(200);
    expect(((await (await get(`/v1/jobs/${job2}`)).json()) as any).state).toBe("queued");
    replies = [];
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const started = await waitFor(`/v1/jobs/${job2}`, (j) => j.worktree !== null || j.state === "stuck", "worktree");
    expect(started.worktree.base_commit).toBe(tip);
    expect(existsSync(join(started.worktree.path, "features", "steps", "shout1.steps.ts"))).toBe(true);
    await waitFor(`/v1/jobs/${job2}`, settled, "job 2 over");
    featureStore.update(id, { state: "stopped" });
  }, 480000);

  it("M57-AC4: a fast-forward that is not possible pauses the feature in words and makes no next job", async () => {
    const { id, jobId } = await featureWithJobReady(2, 3);
    // the feature branch moves to a new unrelated commit (no parent) before the approval
    const empty = git("hash-object", "-t", "tree", "/dev/null");
    const stray = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit-tree", empty, "-m", "unrelated"], { cwd: folder, encoding: "utf-8" }).stdout.trim();
    git("update-ref", `refs/heads/ken-code/feature-${id}`, stray);

    const res = await post(`/v1/jobs/${jobId}/sign-off/approve`);
    expect(res.status).toBe(200);
    expect(((await res.json()) as any).state).toBe("approved");
    const f = (await (await get(`/v1/features/${id}`)).json()) as any;
    expect(f.state).toBe("paused");
    expect(f.pause_reason).toContain("job 1");
    expect(f.pause_reason).toContain("could not be moved on");
    expect(f.jobs.length).toBe(1);
    expect(git("rev-parse", `ken-code/feature-${id}`)).toBe(stray);
    featureStore.update(id, { state: "stopped" });
  }, 480000);

  it("M57-AC5 (first half): approving the last job makes the feature done on its branch; nothing is merged or pushed", async () => {
    const { id, jobId } = await featureWithJobReady(1, 5);
    const tip = git("rev-parse", `ken-code/${jobId}`);
    const projectHead = git("rev-parse", "HEAD");
    const projectBranch = git("rev-parse", "--abbrev-ref", "HEAD");
    const projectBranchTip = git("rev-parse", `refs/heads/${projectBranch}`);

    const res = await post(`/v1/jobs/${jobId}/sign-off/approve`);
    expect(res.status).toBe(200);
    const f = (await (await get(`/v1/features/${id}`)).json()) as any;
    expect(f.state).toBe("done");
    expect(f.branch).toBe(`ken-code/feature-${id}`);
    expect(typeof f.done_at).toBe("string");
    expect(Number.isNaN(Date.parse(f.done_at))).toBe(false);
    expect(f.jobs.length).toBe(1);
    expect(git("rev-parse", `ken-code/feature-${id}`)).toBe(tip);
    expect(git("rev-parse", "HEAD")).toBe(projectHead);
    expect(git("rev-parse", `refs/heads/${projectBranch}`)).toBe(projectBranchTip);
    expect(git("remote")).toBe("");
    expect(git("rev-parse", `ken-code/feature-${id}`)).not.toBe(projectBranchTip);
  }, 480000);
});
