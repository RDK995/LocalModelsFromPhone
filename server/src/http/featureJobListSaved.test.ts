import { describe, it, expect, afterAll } from "bun:test";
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
 * M63u / FR119: the job list is saved in the feature record before the checks call runs (first plan and re-plan), over HTTP with a scripted fake Ollama.
 */

const base = mkdtempSync(join(tmpdir(), "feature-job-list-saved-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
/** M63j / FR113: job 1's own feature check ("Kept check one") and job 2's ("Old check two") are the scenarios their proposals carry, word for word, labelled new. */
const scenarioN = (n: number) => ({
  name: "Kept check one",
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
const goodTask = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Kept check one"] };
const GOOD_PLAN = JSON.stringify({ tasks: [goodTask] });
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const FIX = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const FINISH = JSON.stringify({ action: "finish", summary: "done" });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
const featureCheck = (name: string, job: number) => ({
  name,
  job,
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: "the greeting is in capital letters" }],
});
const checksOf = (list: Array<[string, number]>) => JSON.stringify({ feature: "Shout option", scenarios: list.map(([n, j]) => featureCheck(n, j)) });
const PLAN3 = JSON.stringify({
  too_big: false,
  title: "Shout option",
  jobs: [1, 2, 3].map((i) => ({ title: `Job ${i}`, request: `Do the change number ${i}`, builds_on: i === 1 ? [] : [i - 1] })),
});
const CHECKS3 = (n: number) => JSON.stringify({ feature: "Shout option", scenarios: [{ ...scenarioN(n), job: 1 }, { ...farewellOf(n), job: 2 }, featureCheck("Old check three", 3)] });
/** The proposal of a re-planned new job 2: its own check (job 2's entry of the scripted checks reply), word for word. */
const newJob2Proposal = (name: string) => JSON.stringify({ feature: "Farewell", scenarios: [(({ job, ...c }) => c)(featureCheck(name, 2))] });

let replies: string[] = [];
const seen: Array<{ job_list: any; plan: any; proposed: any }> = [];
const fake = startFakeOllama({
  installed: [JOB],
  chatReply: (req: any) => {
    const sys = String(req?.messages?.[0]?.content ?? "");
    if (sys.includes("writing the feature checks")) {
      // read the record from a fresh store over the same file: what is persisted when the checks call arrives
      const f = new FeatureStore(join(base, "features")).list()[0];
      seen.push({ job_list: f?.job_list, plan: f?.plan, proposed: f?.replan?.proposed });
    }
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

const jobsOf = (n: number, prefix = "Job") => [1, 2, 3].slice(0, n).map((i) => ({ title: `${prefix} ${i}`, request: `Do the change number ${i}`, builds_on: i === 1 ? [] : [i - 1] }));

let folder = "";

describe("the job list is saved before the checks call (M63u, FR119)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
  }, 180000);

  it("M63u-AC3: a first plan's job list is in the persisted record when the checks call arrives, before plan is set, and a failed checks call keeps it", async () => {
    seen.length = 0;
    replies = [ENOUGH, PLAN3, "{}", "{}", "{}", "{}"];
    const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
    expect(made.status).toBe(201);
    const id = ((await made.json()) as any).id as string;
    await waitFor(`/v1/features/${id}`, (f) => f.state === "paused", "paused");
    expect(seen.length).toBeGreaterThanOrEqual(1);
    expect(seen[0].job_list).toEqual({ at: expect.any(String), title: "Shout option", jobs: jobsOf(3) });
    expect(seen[0].job_list.replan_from).toBeUndefined();
    expect(seen[0].plan).toBeUndefined();
    // a fresh store over the same file still holds it after the failure
    expect(new FeatureStore(join(base, "features")).get(id)?.job_list?.jobs).toEqual(jobsOf(3));
    featureStore.update(id, { state: "stopped" });
  }, 120000);

  it("M63u-AC3: a re-plan saves the whole kept+new list with replan_from before its checks call", async () => {
    seen.length = 0;
    const mk = await post("/v1/features", { project: "demo", description: "Another" });
    const mkBody = (await mk.json()) as any;
    expect([mk.status, mkBody.error ?? ""]).toEqual([201, ""]);
    const id = mkBody.id as string;
    // stop the planning that creation started, then set up a feature paused on job 2 with an approved plan
    await waitFor(`/v1/features/${id}`, (f) => f.state !== "planning" || f.waiting_for_mac === undefined, "settled");
    featureStore.update(id, { state: "stopped" });
    await Bun.sleep(200);
    const plan = { too_big: false, title: "Shout option", jobs: jobsOf(3), checks: JSON.parse(checksOf([["Kept check one", 1], ["Old check two", 2], ["Old check three", 3]])), checks_feature: "x", checks_text: "x", check_jobs: [1, 2, 3] };
    featureStore.update(id, {
      state: "paused",
      plan,
      title: "Shout option",
      paused_job: { index: 2, job_id: "j2", outcome: "stuck" },
      pause_choices: ["replan", "stop"],
      pause_reason: "Job 2 is stuck",
    } as any);
    seen.length = 0;
    const newJobs = [{ title: "New job 1", request: "Do the new change 1", builds_on: [1] }, { title: "New job 1b", request: "Do the other new change 1", builds_on: [1, 2] }];
    replies = [JSON.stringify({ jobs: newJobs }), checksOf([["Fresh check two", 2], ["Fresh check three", 3]])];
    expect((await post(`/v1/features/${id}/replan`)).status).toBe(200);
    const waiting = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(seen.length).toBe(1);
    expect(seen[0].job_list).toEqual({ at: expect.any(String), title: "Shout option", jobs: [...jobsOf(3).slice(0, 1), ...newJobs], replan_from: 2 });
    expect(seen[0].proposed).toBeUndefined();
    expect(seen[0].plan.jobs).toEqual(jobsOf(3));
    expect(waiting.replan.proposed).toEqual(newJobs);
    expect(waiting.job_list.replan_from).toBe(2);
    featureStore.update(id, { state: "stopped" });
  }, 120000);
});
