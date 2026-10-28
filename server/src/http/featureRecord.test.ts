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
 * M59-T4 / FR108 / AC102: the feature's record on the Mac (its JSON file) holds the description, the questions with answers, the
 * rejected plan with its note, the approved plan with its time, each job's handoff note and requests, each job's outcome, every check
 * run and every feature-model call's log line. A scripted fake Ollama, the starter-kit project.
 */

const base = mkdtempSync(join(tmpdir(), "feature-record-"));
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
const planOf = (title: string, jobs: number) =>
  JSON.stringify({
    too_big: false,
    title,
    jobs: Array.from({ length: jobs }, (_, i) => ({ title: `Job ${i + 1}`, request: `Do the change number ${i + 1}`, builds_on: i === 0 ? [] : [i] })),
    checks: { feature: title, scenarios: [checkOf(PASSING, 'the loud greeting number 1 reads "HELLO, ANN!"'), checkOf("Capital letters wanted", "the greeting is in capital letters")] },
  });
const QUESTION = JSON.stringify({
  enough: false,
  question: "Should the shout be optional?",
  options: [
    { label: "Yes, a flag", suggested: true },
    { label: "No, always", suggested: false },
  ],
});
const rewriteReply = (text: string) => JSON.stringify({ request: text });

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
let featureCalls = 0;
const fake = startFakeOllama({
  installed: [JOB],
  chatReply: (req) => {
    if (req?.model === FAKE_REVIEW_MODEL) featureCalls++;
    return { message: { role: "assistant", content: replies.shift() ?? "{}" } };
  },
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
    featureRewrite: true,
    featureChecks: true,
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
  const deadline = Date.now() + 120000;
  for (;;) {
    const v = (await (await get(path)).json()) as any;
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`stayed ${v.state}/${v.stage} ${v.pause_reason ?? ""} ${JSON.stringify(v.stuck ?? v.events?.slice(-3))}, wanted ${what}`);
    await Bun.sleep(50);
  }
}
let folder = "";
const readRecord = (id: string): any => JSON.parse(readFileSync(join(base, "features", `${id}.json`), "utf-8"));

describe("the feature's record on the Mac (M59-T4, FR108 / AC102)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M59-AC4: a finished two-job feature's JSON file holds every part FR108 lists", async () => {
    const DESCRIPTION = "Add a shout option";
    replies = [QUESTION];
    const made = await post("/v1/features", { project: "demo", description: DESCRIPTION });
    expect(made.status).toBe(201);
    const id = ((await made.json()) as any).id as string;
    const path = `/v1/features/${id}`;
    await waitFor(path, (f) => f.state === "waiting_for_you", "waiting_for_you");
    replies = [ENOUGH, ...planAndChecks(planOf("Plan A", 1))];
    expect((await post(`${path}/answers`, { answer: "Yes, a flag" })).status).toBe(200);
    await waitFor(path, (f) => f.state === "waiting_for_plan_approval", "plan A");
    replies = [...planAndChecks(planOf("Plan B", 2))];
    expect((await post(`${path}/plan/reject`, { note: "Make it two jobs" })).status).toBe(200);
    await waitFor(path, (f) => f.state === "waiting_for_plan_approval" && f.plan.title === "Plan B", "plan B");

    replies = [rewriteReply("Rewritten one"), NO_QUESTIONS, scenariosN(1)];
    expect((await post(`${path}/plan/approve`)).status).toBe(200);
    const first = await waitFor(path, (f) => (f.jobs ?? []).length >= 1, "job 1 made");
    const job1 = first.jobs[0].id as string;
    await waitFor(`/v1/jobs/${job1}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
    replies = [stepsN(1), GOOD_PLAN, FIX, FINISH];
    expect((await post(`/v1/jobs/${job1}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const ready1 = await waitFor(`/v1/jobs/${job1}`, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(ready1.state).toBe("ready_for_sign_off");

    replies = [rewriteReply("Rewritten two"), NO_QUESTIONS, scenarios2];
    expect((await post(`/v1/jobs/${job1}/sign-off/approve`)).status).toBe(200);
    const second = await waitFor(path, (f) => (f.jobs ?? []).length >= 2, "job 2 made");
    const job2 = second.jobs[1].id as string;
    await waitFor(`/v1/jobs/${job2}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
    replies = [steps2, JSON.stringify({ tasks: [task2] }), FIX2, FINISH];
    expect((await post(`/v1/jobs/${job2}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const ready2 = await waitFor(`/v1/jobs/${job2}`, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "job 2 ready");
    expect(ready2.state).toBe("ready_for_sign_off");
    expect((await post(`/v1/jobs/${job2}/sign-off/approve`)).status).toBe(200);
    await waitFor(path, (f) => f.state === "done" && (f.check_runs ?? []).length >= 2, "done with two check runs");

    // read the file on disk, not the HTTP view
    const rec = readRecord(id);
    const isTime = (t: unknown) => typeof t === "string" && !Number.isNaN(Date.parse(t));
    expect(rec.description).toBe(DESCRIPTION);
    expect(rec.state).toBe("done");
    for (const t of [rec.created_at, rec.updated_at, rec.done_at]) expect(isTime(t)).toBe(true);

    expect(rec.questions.length).toBe(1);
    expect(rec.questions[0].question).toBe("Should the shout be optional?");
    expect(rec.questions[0].answer).toBe("Yes, a flag");

    expect(rec.plan_rejections.length).toBe(1);
    expect(rec.plan_rejections[0].note).toBe("Make it two jobs");
    expect(rec.plan_rejections[0].plan.title).toBe("Plan A");
    expect(isTime(rec.plan_rejections[0].at)).toBe(true);
    expect(rec.plan.title).toBe("Plan B");
    expect(rec.plan.jobs.length).toBe(2);
    expect(isTime(rec.plan_approved_at)).toBe(true);

    expect(rec.job_requests.length).toBe(2);
    expect(rec.job_requests.map((r: any) => [r.index, r.job_id])).toEqual([
      [1, job1],
      [2, job2],
    ]);
    expect(rec.job_requests.map((r: any) => r.planned_request)).toEqual(["Do the change number 1", "Do the change number 2"]);
    expect(rec.job_requests.map((r: any) => r.rewritten_request)).toEqual(["Rewritten one", "Rewritten two"]);
    const jobViews = [
      (await (await get(`/v1/jobs/${job1}`)).json()) as any,
      (await (await get(`/v1/jobs/${job2}`)).json()) as any,
    ];
    expect(jobViews.map((j) => j.request)).toEqual(["Rewritten one", "Rewritten two"]);
    rec.job_requests.forEach((r: any, i: number) => {
      expect(r.request_rewrite).toEqual({ outcome: "rewritten" });
      expect(typeof r.handoff_note).toBe("string");
      // the note on the record is the very note the job was given
      expect(r.handoff_note).toBe(jobViews[i].handoff_note);
      expect(r.handoff_note).toContain(DESCRIPTION);
      expect(r.handoff_note).toContain("Should the shout be optional?");
      expect(isTime(r.at)).toBe(true);
    });
    expect(rec.job_requests[0].handoff_note).toContain("This is the feature's first job.");
    expect(rec.job_requests[1].handoff_note).toContain("Job 1 (");

    expect(rec.jobs.map((j: any) => [j.id, j.outcome])).toEqual([
      [job1, "approved"],
      [job2, "approved"],
    ]);
    for (const j of rec.jobs) expect(isTime(j.ended_at)).toBe(true);

    expect(rec.check_runs.length).toBe(2);
    for (const run of rec.check_runs) {
      expect(isTime(run.at)).toBe(true);
      expect(run.results.length).toBe(2);
    }
    expect(rec.check_runs.map((r: any) => r.after_job)).toEqual([1, 2]);

    // one entry per feature-model call: 1 question, 1 "enough", 2 plans, 2 checks (M63h / FR112), 2 rewrites
    expect(featureCalls).toBe(8);
    expect(rec.model_calls.length).toBe(featureCalls);
    expect(rec.model_calls.map((c: any) => c.line.step)).toEqual([
      "feature_question",
      "feature_question",
      "feature_plan",
      "feature_checks",
      "feature_plan",
      "feature_checks",
      "feature_rewrite",
      "feature_rewrite",
    ]);
    for (const c of rec.model_calls) {
      expect(isTime(c.at)).toBe(true);
      expect(c.line.attempt).toBe(1);
      expect(c.line.outcome).toBe("ok");
      expect(c.line.model).toBe(FAKE_REVIEW_MODEL);
      expect(typeof c.line.wall_ms).toBe("number");
    }
  }, 600000);
});
