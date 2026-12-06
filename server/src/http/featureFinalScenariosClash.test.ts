import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M63zzzzzzq-AC2 / FR254 (2), (3): a feature job whose final_scenarios fail only on an earlier job's frozen "does not contain" file step
 * on a file the job was allowed to change is stuck with a planning-clash reason and the feature pauses without "try again" (replan
 * suggested); a final_scenarios failure on any other step keeps today's reason and pause. Route level: a scripted fake Ollama, the
 * starter-kit project, real checks.
 */

const base = mkdtempSync(join(tmpdir(), "feature-final-clash-"));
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

const ABSENT = "Greeting keeps no plain helper";
const ABSENT_STEP = 'the file "src/greet.ts" does not contain "string): string"';
const absentScenario = { name: ABSENT, label: "new", given: [{ phrase: "the name {string}", args: ["Ann"] }], when: [{ phrase: "I greet them", args: [] }], then: [{ new_step: ABSENT_STEP }] };
const absentSteps = JSON.stringify({
  files: [
    JSON.parse(stepsN(1)).files[0],
    {
      path: "features/steps/absent.steps.ts",
      content: `import { readFileSync } from "node:fs";\n${HEAD}Then("the file {string} does not contain {string}", (path: string, text: string) => {\n  assert.equal(readFileSync(path, "utf-8").includes(text), false, "the file contains it");\n});\n`,
    },
  ],
});
const BYE = "Question for Bob";
const bobScenario = {
  name: BYE,
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Bob"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: 'the greeting number 2 ending in a question mark reads "Hello, Bob?"' }],
};
const scenarios2 = JSON.stringify({ feature: "Ending mark", scenarios: [bobScenario] });
const steps2 = JSON.stringify({
  files: [
    {
      path: "features/steps/ending2.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const marked = greet as (name: string, loud?: boolean, mark?: string) => string;\nThen("the greeting number 2 ending in a question mark reads {string}", (expected: string) => {\n  assert.equal(marked("Bob", false, "?"), expected);\n});\n`,
    },
  ],
});
const task2 = { goal: "end the greeting with a chosen mark", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: [BYE] };
// job 2 keeps the loud greeting (job 1's first scenario) but adds a mark option and a helper, so src/greet.ts contains "string): string" again
const ADDS_MARK = "export function greet(name: string, loud = false, mark = \"!\"): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}${mark}`;\n}\nexport function plain(name: string): string {\n  return name;\n}\n";
// job 2 takes the loud greeting away, which job 1's scenario "Shout at Ann" checks
const BREAKS_JOB_1 = "export function greet(name: string, loud = false, mark = \"!\"): string {\n  return loud ? `Hello, ${name}!` : `Hello, ${name}${mark}`;\n}\n";
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const FIX = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const FINISH = JSON.stringify({ action: "finish", summary: "done" });
const NO_QUESTIONS = JSON.stringify({ questions: [] });

let replies: string[] = [];
const checksReply = (job1: any[]) => JSON.stringify({ feature: "Shout option", scenarios: [...job1.map((s) => ({ ...s, job: 1 })), { ...bobScenario, job: 2 }] });
const planReply = JSON.stringify({
  too_big: false,
  title: "Shout option",
  jobs: [1, 2].map((n) => ({ title: `Job ${n}`, request: `Do the change number ${n}`, builds_on: n === 1 ? [] : [1] })),
  checks: { feature: "Shout option", scenarios: [] },
});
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


/** A two-job feature whose first job (with `job1Checks` and its step files) has reached ready_for_sign_off. */
async function featureWithJobReady(project: string, job1Checks: any[], steps: string, task1Scenarios: string[]): Promise<{ id: string; jobId: string }> {
  replies = [ENOUGH, planReply, checksReply(job1Checks)];
  const made = await post("/v1/features", { project, description: "Add a shout option" });
  expect(made.status).toBe(201);
  const id = ((await made.json()) as any).id as string;
  await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  replies = [NO_QUESTIONS, JSON.stringify({ feature: "Greeting", scenarios: job1Checks })];
  const approved = (await (await post(`/v1/features/${id}/plan/approve`)).json()) as any;
  expect(approved.progress).toBe("job 1 of 2");
  const jobId = approved.jobs[0].id as string;
  await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
  const task1 = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: task1Scenarios };
  replies = [steps, JSON.stringify({ tasks: [task1] }), FIX, FINISH];
  expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
  expect((await post("/v1/jobs/run-queue")).status).toBe(200);
  const ready = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
  expect(ready.state).toBe("ready_for_sign_off");
  return { id, jobId };
}

/** Signs job 1 off and runs job 2 (its edit `edit`) to its end; returns the feature and job 2's record. */
async function runJob2(ready: { id: string; jobId: string }, edit: string): Promise<{ feature: any; job: any }> {
  replies = [NO_QUESTIONS, scenarios2];
  expect((await post(`/v1/jobs/${ready.jobId}/sign-off/approve`)).status).toBe(200);
  const f = (await (await get(`/v1/features/${ready.id}`)).json()) as any;
  const job2 = f.jobs[1].id as string;
  await waitFor(`/v1/jobs/${job2}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
  expect((await post(`/v1/jobs/${job2}/approve`)).status).toBe(200);
  replies = [steps2, JSON.stringify({ tasks: [task2] }), JSON.stringify({ action: "edit", path: "src/greet.ts", content: edit }), FINISH];
  expect((await post("/v1/jobs/run-queue")).status).toBe(200);
  const job = await waitFor(`/v1/jobs/${job2}`, settled, "job 2 over");
  const feature = await waitFor(`/v1/features/${ready.id}`, (x) => x.state === "paused", "paused");
  return { feature, job };
}

describe("a feature job's final scenarios clash with an earlier job's absent check (M63zzzzzzq-AC2, FR254 (2), (3))", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    await createProject(configFile, { name: "demo2", language: "typescript" });
    for (const p of JSON.parse(readFileSync(configFile, "utf-8")).projects as Array<{ folder: string }>) {
      if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: p.folder }).status !== 0) spawnSync("git", ["init"], { cwd: p.folder });
      spawnSync("git", ["add", "-A"], { cwd: p.folder });
      spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: p.folder });
    }
  }, 180000);

  it("a failure only on job 1's does-not-contain step on a file job 2 changed: planning-clash reason, no try again, replan suggested", async () => {
    const ready = await featureWithJobReady("demo", [scenarioN(1), absentScenario], absentSteps, ["Shout at Ann", ABSENT]);
    const { feature, job } = await runJob2(ready, ADDS_MARK);
    const finalScenarios = job.checks.find((c: any) => c.check === "final_scenarios");
    expect(finalScenarios.exit_status).not.toBe(0);
    expect(job.state).toBe("stuck");
    expect(job.stuck.reason.startsWith("Planning clash:")).toBe(true);
    expect(job.stuck.reason).toContain(ABSENT);
    expect(job.stuck.reason).toContain(ABSENT_STEP);
    expect(job.stuck.reason).toContain("src/greet.ts");
    expect(feature.pause_choices).not.toContain("try_again");
    expect(feature.pause_choices).toContain("replan");
    expect(feature.pause_suggested).toBe("replan");
  }, 480000);

  it("a failure on any other step keeps today's reason and pause choices", async () => {
    const ready = await featureWithJobReady("demo2", [scenarioN(1)], stepsN(1), ["Shout at Ann"]);
    const { feature, job } = await runJob2(ready, BREAKS_JOB_1);
    expect(job.state).toBe("stuck");
    expect(job.stuck.reason.startsWith("The final_scenarios check failed")).toBe(true);
    expect(job.stuck.reason).toContain("Shout at Ann");
    expect(feature.pause_choices).toContain("try_again");
    expect(feature.pause_suggested).toBe("try_again");
  }, 480000);
});
