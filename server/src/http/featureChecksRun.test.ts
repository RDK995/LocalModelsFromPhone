import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { FeatureStore, type FeaturePlan } from "../jobs/featureStore";
import { createProject } from "../jobs/createProject";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M59-T2 / FR107: after each approved feature job the feature's checks run on the feature branch in the background and are recorded
 * on the feature (never stopping or pausing it). A scripted fake Ollama, the starter-kit project, real checks.
 */

const base = mkdtempSync(join(tmpdir(), "feature-checks-run-"));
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

const BYE = "Question for Bob";
const scenarios2 = JSON.stringify({
  feature: "Ending mark",
  scenarios: [
    {
      name: BYE,
      given: [{ phrase: "the name {string}", args: ["Bob"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: 'the greeting number 2 ending in a question mark reads "Hello, Bob?"' }],
    },
  ],
});
const steps2 = JSON.stringify({
  files: [
    {
      path: "features/steps/ending2.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const marked = greet as (name: string, loud?: boolean, mark?: string) => string;\nThen("the greeting number 2 ending in a question mark reads {string}", (expected: string) => {\n  assert.equal(marked("Bob", false, "?"), expected);\n});\n`,
    },
  ],
});
const task2 = { goal: "end the greeting with a chosen mark", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: [BYE] };
const GREET_V2 = "export function greet(name: string, loud = false, mark = \"!\"): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}${mark}`;\n}\n";
const goodTask = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] };
const GOOD_PLAN = JSON.stringify({ tasks: [goodTask] });
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const FIX = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const FIX2 = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_V2 });
const FINISH = JSON.stringify({ action: "finish", summary: "done" });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
const checkOf = (name: string, then: string) => ({
  name,
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: then }],
});
const PASSING = "Loud greeting works";
const UNDEFINED = "Capital letters wanted";
const FAILING = "Wrong loud greeting";
const planOf = (jobs: number) =>
  JSON.stringify({
    too_big: false,
    title: "Shout option",
    jobs: Array.from({ length: jobs }, (_, i) => ({ title: `Job ${i + 1}`, request: `Do the change number ${i + 1}`, builds_on: i === 0 ? [] : [i] })),
    checks: {
      feature: "Shout option",
      scenarios: [
        checkOf(PASSING, 'the loud greeting number 1 reads "HELLO, ANN!"'),
        checkOf(UNDEFINED, "the greeting is in capital letters"),
        checkOf(FAILING, 'the loud greeting number 1 reads "WRONG"'),
      ],
    },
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
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const generations = new GenerationManager(ollama);
const makeServer = (dir: string, featureChecks: boolean) =>
  createServer({
    ollama,
    manager: generations,
    models: new ModelManager(ollama, generations, { pollIntervalMs: 10, maxWaitMs: 5000 }),
    port: 0,
    projects: { configFile },
    jobs: {
      jobsDir: join(base, dir, "jobs"),
      featuresDir: join(base, dir, "features"),
      worktreesDir: join(base, dir, "wt"),
      loadJobModel: true,
      featureQuestions: true,
      featurePlanning: true,
      featureJobs: true,
      featureChecks,
      scenarioReview: false,
      stepDefinitionReview: false,
      queueMode: "run_on_my_word",
      jobModel: { ok: true, model: JOB, numCtx: 32768, reviewModel: FAKE_REVIEW_MODEL },
    },
  });
let server = makeServer("on", true);
let featureStore = new FeatureStore(join(base, "on", "features"));
const extra: Array<{ stop: (force?: boolean) => unknown }> = [server];
afterAll(() => extra.forEach((s) => s.stop(true)));
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });
async function waitFor(path: string, ok: (v: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 120000;
  for (;;) {
    const v = (await (await get(path)).json()) as any;
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`stayed ${v.state}/${v.stage} ${v.pause_reason ?? ""} ${JSON.stringify(v.stuck ?? v.events?.slice(-3))}, wanted ${what}`);
    await Bun.sleep(50);
  }
}
let folder = "";
const git = (...args: string[]) => spawnSync("git", args, { cwd: folder, encoding: "utf-8" }).stdout.trim();

/** A feature with `jobs` planned jobs whose first job (written as shout step number `n`) has reached ready_for_sign_off. */
async function featureWithJobReady(jobs: number, n: number): Promise<{ id: string; jobId: string }> {
  replies = [ENOUGH, ...planAndChecks(planOf(jobs))];
  const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
  expect(made.status).toBe(201);
  const id = ((await made.json()) as any).id as string;
  await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  // M63j / FR113: this test's checks include one built to fail and one that cannot run yet (FR107: progress never blocks), so no job can own them.
  // The plan is stored as a plan made before FR112 is (no check_jobs): its jobs have no checks of their own and all its checks stay progress.
  const stored = featureStore.get(id)!;
  const { check_jobs: _checkJobs, ...legacyPlan } = stored.plan as FeaturePlan;
  featureStore.update(id, { plan: legacyPlan });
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

const names = (run: any) => run.results.map((r: any) => [r.name, r.result]);
const EXPECTED_RESULTS = [
  [PASSING, "pass"],
  [UNDEFINED, "not_yet_runnable"],
  [FAILING, "fail"],
];
const seen: { id: string; afterFirst?: any; afterLast?: any; tip1?: string; tip2?: string } = { id: "" };

function projectFiles(dir: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === ".git" || e.name === "node_modules") continue;
    if (e.isDirectory()) out.push(...projectFiles(join(dir, e.name)));
    else out.push(e.name);
  }
  return out;
}

describe("feature checks run after each approved feature job (M59-T2, FR107)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M59-AC1: each approval records a run on the branch tip; the last approval's run is the final result", async () => {
    const { id, jobId } = await featureWithJobReady(2, 1);
    seen.id = id;
    const branch = `ken-code/feature-${id}`;
    replies = [NO_QUESTIONS, scenarios2];
    expect((await post(`/v1/jobs/${jobId}/sign-off/approve`)).status).toBe(200);
    seen.tip1 = git("rev-parse", branch);
    // the next job is made without waiting for the checks
    const moved = (await (await get(`/v1/features/${id}`)).json()) as any;
    seen.afterFirst = moved;
    const first = await waitFor(`/v1/features/${id}`, (f) => (f.check_runs ?? []).length >= 1, "the first check run");
    expect(first.check_runs.length).toBe(1);
    const run1 = first.check_runs[0];
    expect(run1.after_job).toBe(1);
    expect(run1.commit).toBe(seen.tip1);
    expect(names(run1)).toEqual(EXPECTED_RESULTS);
    expect(run1.passed).toBe(1);
    expect(run1.total).toBe(3);
    expect(run1.summary).toBe("1 of 3 feature checks pass");
    expect(first.checks_progress).toBe("1 of 3 feature checks pass");
    expect(first.jobs.length).toBe(2);

    const job2 = first.jobs[1].id as string;
    await waitFor(`/v1/jobs/${job2}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
    expect((await post(`/v1/jobs/${job2}/approve`)).status).toBe(200);
    replies = [steps2, JSON.stringify({ tasks: [task2] }), FIX2, FINISH];
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const ready = await waitFor(`/v1/jobs/${job2}`, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "job 2 ready");
    expect(ready.state).toBe("ready_for_sign_off");
    expect((await post(`/v1/jobs/${job2}/sign-off/approve`)).status).toBe(200);
    seen.tip2 = git("rev-parse", branch);
    expect(seen.tip2).not.toBe(seen.tip1);
    const last = await waitFor(`/v1/features/${id}`, (f) => (f.check_runs ?? []).length >= 2, "the second check run");
    seen.afterLast = last;
    expect(last.state).toBe("done");
    expect(last.check_runs.length).toBe(2);
    expect(last.check_runs[0]).toEqual(run1);
    const run2 = last.check_runs[1];
    expect(run2.after_job).toBe(2);
    expect(run2.commit).toBe(seen.tip2);
    expect(names(run2)).toEqual(EXPECTED_RESULTS);
    expect(last.checks_progress).toBe("1 of 3 feature checks pass");
  }, 600000);

  it("M59-AC2: failing and not-yet-runnable checks never stop the feature, and no checks file is left in the project or branch", () => {
    expect(seen.afterFirst.state).toBe("running");
    expect(seen.afterFirst.progress).toBe("job 2 of 2");
    expect(seen.afterFirst.pause_reason).toBeUndefined();
    expect(seen.afterLast.state).toBe("done");
    expect(seen.afterLast.progress).toBe("job 2 of 2");
    expect(seen.afterLast.pause_reason).toBeUndefined();
    expect(projectFiles(folder).filter((f) => f.includes("feature-checks"))).toEqual([]);
    const tree = git("ls-tree", "-r", "--name-only", `ken-code/feature-${seen.id}`).split("\n");
    expect(tree.filter((f) => f.includes("feature-checks"))).toEqual([]);
    expect(tree.some((f) => f.includes("shout1.steps.ts"))).toBe(true);
  });

  it("with featureChecks off an approval records no check runs", async () => {
    server = makeServer("off", false);
    featureStore = new FeatureStore(join(base, "off", "features"));
    extra.push(server);
    const { id, jobId } = await featureWithJobReady(1, 5);
    expect((await post(`/v1/jobs/${jobId}/sign-off/approve`)).status).toBe(200);
    await Bun.sleep(1500);
    const f = (await (await get(`/v1/features/${id}`)).json()) as any;
    expect(f.state).toBe("done");
    expect(f.check_runs).toBeUndefined();
    expect(f.checks_progress).toBeUndefined();
  }, 600000);
});
