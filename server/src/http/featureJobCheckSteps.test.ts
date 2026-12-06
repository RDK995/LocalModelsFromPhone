import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { FEATURE_CHECK_STEPS_LEAD } from "../jobs/featureHandoff";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { FeatureStore } from "../jobs/featureStore";
import { createProject } from "../jobs/createProject";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M59-T3 / FR107: a feature job's scenario proposal is offered the feature checks' step phrases; a single job's is not. A scripted fake Ollama, the starter-kit project.
 */

const base = mkdtempSync(join(tmpdir(), "feature-check-steps-"));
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
const LIB_PHRASE = "the name {string}";
const NEW_A = "the greeting is in capital letters";
const NEW_B = "the greeting ends with an exclamation mark";
const featureCheck = (name: string) => ({
  name,
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: NEW_A }, { new_step: NEW_B }],
});
const planOf = (jobs: number) =>
  JSON.stringify({
    too_big: false,
    title: "Shout option",
    jobs: Array.from({ length: jobs }, (_, i) => ({ title: `Job ${i + 1}`, request: `Do the change number ${i + 1}`, builds_on: i === 0 ? [] : [i] })),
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
const settled = (j: any) => !["running", "queued", "clarifying"].includes(j.state);


const REWRITE_MARK = "Rewrite the planned job request";
const rewriteReply = (text: string) => JSON.stringify({ request: text });
const chats = () => fake.requests.filter((r) => r.path === "/api/chat");
const rewriteCalls = () => chats().filter((r) => String(r.body?.messages?.[0]?.content).includes(REWRITE_MARK));
const text = (r: { body: any }) => (r.body.messages as Array<{ content: string }>).map((m) => m.content).join("\n");


const proposalCalls = () => chats().filter((r) => r.body?.format?.properties?.scenarios !== undefined && !String(r.body?.messages?.[0]?.content).includes("You review"));
const REWRITE = JSON.stringify({ request: "Make greet() able to shout" });

describe("a feature job's proposal is offered the feature checks' steps (M59-T3, FR107)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M59-AC3: the feature job's proposal request holds the lead sentence and every check step; the job stores them", async () => {
    replies = [ENOUGH, ...planAndChecks(planOf(1))];
    const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
    const id = ((await made.json()) as any).id as string;
    await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    const p0 = proposalCalls().length;
    /** M63j / FR113: the job's proposal carries both of its own feature checks word for word, labelled new. */
    replies = [REWRITE, NO_QUESTIONS, JSON.stringify({ feature: "Greeting", scenarios: [featureCheck("Shout at Ann"), featureCheck("Shout at Bob")] })];
    expect((await post(`/v1/features/${id}/plan/approve`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
    const jobId = f.jobs[0].id as string;
    const job = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you" && j.proposals.length === 1, "proposal");
    expect(job.feature_check_steps).toEqual([LIB_PHRASE, "I greet them", NEW_A, NEW_B]);
    expect(job.feature).toEqual({ id, index: 1, total: 1, branch: expect.any(String) });
    const ps = proposalCalls().slice(p0);
    expect(ps.length).toBe(1);
    const t = text(ps[0]);
    expect(t).toContain(FEATURE_CHECK_STEPS_LEAD);
    for (const s of [LIB_PHRASE, "I greet them", NEW_A, NEW_B]) expect(t).toContain(s);
    expect(t.indexOf(FEATURE_CHECK_STEPS_LEAD)).toBeGreaterThan(t.indexOf("This job is one job of a larger feature."));
    featureStore.update(id, { state: "stopped" });
  }, 240000);

  it("a single job outside a feature does not get the lead sentence", async () => {
    for (const f of featureStore.list()) featureStore.update(f.id, { state: "stopped" });
    const p0 = proposalCalls().length;
    replies = [NO_QUESTIONS, scenariosN(2)];
    const res = await post("/v1/jobs", { project: "demo", request: "shout at people" });
    expect(res.status).toBe(201);
    const jobId = ((await res.json()) as any).id as string;
    const job = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you" && j.proposals.length === 1, "proposal");
    expect(job.feature).toBeUndefined();
    expect(job.feature_check_steps).toBeUndefined();
    const ps = proposalCalls().slice(p0);
    expect(ps.length).toBe(1);
    expect(text(ps[0])).not.toContain(FEATURE_CHECK_STEPS_LEAD);
  }, 240000);
});
