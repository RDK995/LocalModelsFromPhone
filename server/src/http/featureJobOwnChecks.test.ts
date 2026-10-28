import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { FEATURE_CHECKS_LEAD } from "../jobs/featureHandoff";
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


/** M63j / FR113: a feature job's scenario proposal must hold the job's own feature checks word for word, labelled new. A scripted fake Ollama. */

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
const goodTask = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann", "Shout at Ann again"] };
const GOOD_PLAN = JSON.stringify({ tasks: [goodTask] });
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const FIX = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const FINISH = JSON.stringify({ action: "finish", summary: "done" });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
const LIB_PHRASE = "the name {string}";
const NEW_A = "the greeting is in capital letters";
const NEW_B = "the greeting ends with an exclamation mark";

const checkFor = (n: number, name: string) => ({
  name,
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: `the loud greeting number ${n} reads "HELLO, ANN!"` }],
});
const ANN = checkFor(1, "Shout at Ann");
const BOB = checkFor(2, "Shout at Bob");
const proposalOf = (...scenarios: unknown[]) => JSON.stringify({ feature: "Greeting", scenarios });
const planOf = () =>
  JSON.stringify({
    too_big: false,
    title: "Shout option",
    jobs: [1, 2].map((i) => ({ title: `Job ${i}`, request: `Do the change number ${i}`, builds_on: i === 1 ? [] : [1] })),
    checks: { feature: "Shout option", scenarios: [ANN, BOB] },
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


/** The feature checks block of a proposal request: from the lead to the next blank line. */
const checksBlock = (r: { body: any }): string => {
  const t = text(r);
  const at = t.indexOf(FEATURE_CHECKS_LEAD);
  if (at < 0) return "";
  const end = t.indexOf("\n\n", at);
  return t.slice(at, end < 0 ? undefined : end);
};

describe("a feature job's proposal must carry its own feature checks (M63j, FR113)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  let featureId = "";
  let job1 = "";

  it("M63j-AC1: a proposal that leaves a check out, or changes one, is refused and asked again; the first request holds the checks block", async () => {
    replies = [ENOUGH, ...planAndChecks(planOf())];
    const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
    featureId = ((await made.json()) as any).id as string;
    await waitFor(`/v1/features/${featureId}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    const p0 = proposalCalls().length;
    const missing = proposalOf({ ...ANN, name: "Shout at Ann again" });
    const changed = proposalOf({ ...ANN, then: [{ new_step: 'the loud greeting number 1 reads "HELLO, BOB!"' }] });
    const good = proposalOf(ANN, { ...ANN, name: "Shout at Ann again" });
    replies = [REWRITE, NO_QUESTIONS, missing, changed, good];
    expect((await post(`/v1/features/${featureId}/plan/approve`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${featureId}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
    job1 = f.jobs[0].id as string;
    const job = await waitFor(`/v1/jobs/${job1}`, (j) => j.state === "waiting_for_you" && j.proposals.length === 1, "proposal");
    const ps = proposalCalls().slice(p0);
    expect(ps.length).toBe(3);
    const block = checksBlock(ps[0]);
    expect(block).toContain(FEATURE_CHECKS_LEAD);
    expect(block).toContain("Shout at Ann");
    expect(block).toContain('the loud greeting number 1 reads "HELLO, ANN!"');
    expect(block).not.toContain("Shout at Bob");
    expect(text(ps[1])).toContain('The proposal leaves out the feature check "Shout at Ann". Include every feature check of this job word for word, labelled new.');
    expect(text(ps[2])).toContain('The proposal changes the feature check "Shout at Ann" (steps). Include it word for word, labelled new.');
    expect(job.model_calls.filter((c: any) => c.step === "proposal").map((c: any) => c.outcome)).toEqual(["invalid", "invalid", "ok"]);
  }, 240000);

  it("M63j-AC2: the accepted proposal carries the check word for word labelled new beside another scenario; job 2 is given only its own checks", async () => {
    const job = (await (await get(`/v1/jobs/${job1}`)).json()) as any;
    expect(job.feature_checks.map((s: any) => s.name)).toEqual(["Shout at Ann"]);
    const scenarios = job.proposals[0].proposal.scenarios as any[];
    expect(scenarios.map((s) => s.name)).toEqual(["Shout at Ann", "Shout at Ann again"]);
    expect(scenarios[0]).toEqual(ANN);
    expect(scenarios[0].label).toBe("new");

    const p0 = proposalCalls().length;
    replies = [stepsN(1), GOOD_PLAN, FIX, FINISH];
    expect((await post(`/v1/jobs/${job1}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const ready = await waitFor(`/v1/jobs/${job1}`, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(JSON.stringify(ready.stuck)).toBe("null");
    expect(ready.state).toBe("ready_for_sign_off");
    replies = [rewriteReply("Rewritten two"), NO_QUESTIONS, proposalOf(BOB)];
    expect((await post(`/v1/jobs/${job1}/sign-off/approve`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${featureId}`, (x) => (x.jobs ?? []).length === 2, "job 2 listed");
    const job2 = await waitFor(`/v1/jobs/${f.jobs[1].id}`, (j) => j.state === "waiting_for_you" && j.proposals.length === 1, "proposal 2");
    expect(job2.feature_checks.map((s: any) => s.name)).toEqual(["Shout at Bob"]);
    expect(job2.proposals[0].proposal.scenarios[0]).toEqual(BOB);
    const ps = proposalCalls().slice(p0);
    const block = checksBlock(ps[ps.length - 1]);
    expect(block).toContain("Shout at Bob");
    expect(block).not.toContain("Shout at Ann");
    featureStore.update(featureId, { state: "stopped" });
  }, 480000);

  it("M63j-AC1: a single job outside a feature is not given the block and needs no checks", async () => {
    for (const f of featureStore.list()) featureStore.update(f.id, { state: "stopped" });
    const p0 = proposalCalls().length;
    replies = [NO_QUESTIONS, proposalOf({ ...ANN, name: "Anything", then: [{ new_step: "the quiet greeting number 5 reads nothing" }] })];
    const res = await post("/v1/jobs", { project: "demo", request: "shout at people" });
    const jobId = ((await res.json()) as any).id as string;
    const job = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you" && j.proposals.length === 1, "proposal");
    expect(job.feature_checks).toBeUndefined();
    const ps = proposalCalls().slice(p0);
    expect(ps.length).toBe(1);
    expect(text(ps[0])).not.toContain(FEATURE_CHECKS_LEAD);
  }, 240000);
});
