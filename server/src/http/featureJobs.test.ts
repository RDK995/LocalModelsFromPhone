import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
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
 * M57-T1 / FR104: approving a feature's plan makes its first job on the feature branch's latest commit; a single job still starts
 * from the project's current commit. A scripted fake Ollama, the starter-kit project, the run-on-my-word queue.
 */

const base = mkdtempSync(join(tmpdir(), "feature-jobs-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const scenario = (name: string) => ({
  name,
  label: "new",
  given: [{ phrase: "the visitor {string} arrives", args: ["Ann"] }],
  when: [{ new_step: "the visitor asks for a shout" }],
  then: [{ new_step: "the greeting is in capital letters" }],
});
const PLAN = JSON.stringify({
  too_big: false,
  title: "Shout option",
  jobs: [
    { title: "Job 1", request: "Do the change number 1", builds_on: [] },
    { title: "Job 2", request: "Do the change number 2", builds_on: [1] },
    { title: "Job 3", request: "Do the change number 3", builds_on: [2] },
  ],
  checks: { feature: "Shout option", scenarios: [scenario("Shout at Ann"), scenario("Shout at Bob")] },
});
const JOB_SCENARIOS = JSON.stringify({ feature: "Greeting", scenarios: [scenario("Shout at Ann")] });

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

describe("a feature's first job (M57-T1, FR104)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    mkdirSync(join(folder, "src"), { recursive: true });
    writeFileSync(join(folder, "src", "greet.ts"), "export function greet(name: string): string {\n  return `Hello, ${name}!`;\n}\n");
    mkdirSync(join(folder, "features", "steps"), { recursive: true });
    writeFileSync(join(folder, "features", "steps", "greet.steps.ts"), 'import { Given } from "@cucumber/cucumber";\nGiven("the visitor {string} arrives", (n: string) => {});\n');
    writeFileSync(join(folder, "features", "greet.feature"), 'Feature: Greeting\n  Scenario: Shout at Ann\n    Given the visitor "Ann" arrives\n');
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  let projectHead = "";
  let featureTip = "";

  it("M57-AC1: approving the plan makes job 1 of 3; its worktree starts from the feature branch's latest commit", async () => {
    replies = [ENOUGH, ...planAndChecks(PLAN)];
    const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
    expect(made.status).toBe(201);
    const id = ((await made.json()) as any).id as string;
    await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    projectHead = git("rev-parse", "HEAD");

    replies = [JSON.stringify({ questions: [] }), JOB_SCENARIOS];
    const res = await post(`/v1/features/${id}/plan/approve`);
    expect(res.status).toBe(200);
    const f = (await res.json()) as any;
    expect(f.state).toBe("running");
    expect(f.progress).toBe("job 1 of 3");
    expect(f.current_job).toBe(1);
    expect(f.jobs.length).toBe(1);
    expect(f.jobs[0].title).toBe("Job 1");
    const jobId = f.jobs[0].id as string;
    const read = (await (await get(`/v1/features/${id}`)).json()) as any;
    expect(read.progress).toBe("job 1 of 3");
    expect(read.jobs).toEqual([{ id: jobId, title: "Job 1" }]);

    const job = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
    expect(job.project).toBe("demo");
    expect(job.request).toBe("Do the change number 1");
    expect(job.feature).toEqual({ id, index: 1, total: 3, branch: `ken-code/feature-${id}` });

    // the feature branch moves on (a commit made without touching the owner's folder) before the job's worktree is made
    const tree = git("rev-parse", `ken-code/feature-${id}^{tree}`);
    featureTip = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit-tree", tree, "-p", `ken-code/feature-${id}`, "-m", "feature work"], {
      cwd: folder,
      encoding: "utf-8",
    }).stdout.trim();
    git("update-ref", `refs/heads/ken-code/feature-${id}`, featureTip);
    expect(featureTip).not.toBe(projectHead);

    expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
    const queued = (await (await get(`/v1/jobs/${jobId}`)).json()) as any;
    expect(queued.state).toBe("queued");
    expect(queued.worktree).toBeNull();

    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const started = await waitFor(`/v1/jobs/${jobId}`, (j) => j.worktree !== null || j.state === "stuck", "worktree");
    expect(started.worktree).not.toBeNull();
    expect(started.worktree.base_commit).toBe(featureTip);
    expect(started.worktree.branch).toBe(`ken-code/${jobId}`);
    expect(git("rev-parse", `ken-code/${jobId}`)).toBe(featureTip);
    expect(git("rev-parse", "HEAD")).toBe(projectHead);
    // let the job's model calls finish (they fail on the empty script) so the slot is free for the next test
    await waitFor(`/v1/jobs/${jobId}`, (j) => !["running", "queued", "clarifying"].includes(j.state), "job over");
    featureStore.update(id, { state: "stopped" });
  }, 240000);

  it("M57-AC5 (second half): a single job outside a feature still starts its worktree from the project's current commit", async () => {
    // end any feature still holding the project, so a single job is allowed
    for (const f of featureStore.list()) featureStore.update(f.id, { state: "stopped" });
    replies = [JSON.stringify({ questions: [] }), JOB_SCENARIOS];
    const res = await post("/v1/jobs", { project: "demo", request: "shout at people" });
    expect(res.status).toBe(201);
    const jobId = ((await res.json()) as any).id as string;
    const waiting = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
    expect(waiting.feature).toBeUndefined();
    expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const started = await waitFor(`/v1/jobs/${jobId}`, (j) => j.worktree !== null || j.state === "stuck", "worktree");
    expect(started.worktree.base_commit).toBe(git("rev-parse", "HEAD"));
    expect(started.worktree.base_commit).toBe(projectHead);
    expect(started.worktree.base_commit).not.toBe(featureTip);
    await waitFor(`/v1/jobs/${jobId}`, (j) => !["running", "queued", "clarifying"].includes(j.state), "job over");
  }, 240000);
});
