import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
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

/** M63x-T2 / FR125: code puts a feature job's approved checks into its scenario proposal; the model need not copy them. A scripted fake Ollama through the real routes. */

const base = mkdtempSync(join(tmpdir(), "feature-checks-put-in-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
const REWRITE = JSON.stringify({ request: "Make greet() able to shout" });
const checkFor = (n: number, name: string) => ({
  name,
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: `the loud greeting number ${n} reads "HELLO, ANN!"` }],
});
const ANN = checkFor(1, "Shout at Ann");
const BOB = checkFor(2, "Shout at Bob");
const own = (name: string) => ({ ...checkFor(9, name), then: [{ new_step: `the quiet greeting number ${name.length} reads nothing` }] });
const proposalOf = (...scenarios: unknown[]) => JSON.stringify({ feature: "Greeting", scenarios });
const planOf = (checks: unknown[]) =>
  JSON.stringify({ too_big: false, title: "Shout option", jobs: [{ title: "Job 1", request: "Do the change number 1", builds_on: [] }], checks: { feature: "Shout option", scenarios: checks } });
/** M63h / FR112: a plan reply is followed by its checks call; with one job every check names job 1. */
const planAndChecks = (checks: unknown[]): string[] => [planOf(checks), JSON.stringify({ feature: "Shout option", scenarios: checks.map((c) => ({ ...(c as object), job: 1 })) })];
let replies: string[] = [];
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
    if (Date.now() > deadline) throw new Error(`stayed ${v.state}/${v.stage} ${v.pause_reason ?? ""}, wanted ${what}`);
    await Bun.sleep(20);
  }
}
const chats = () => fake.requests.filter((r) => r.path === "/api/chat");
const text = (r: { body: any }) => (r.body.messages as Array<{ content: string }>).map((m) => m.content).join("\n");
const proposalCalls = () => chats().filter((r) => r.body?.format?.properties?.scenarios !== undefined && !String(r.body?.messages?.[0]?.content).includes("You review"));
const names = (job: any): string[] => (job.proposals[0].proposal.scenarios as any[]).map((s) => s.name);

/** A feature of one job whose saved checks are `checks`; the job's proposal call is answered with `reply`. Answers the job (its proposal) and the proposal requests made for it. */
async function proposeFor(checks: unknown[], reply: string): Promise<{ job: any; calls: Array<{ body: any }> }> {
  for (const f of featureStore.list()) featureStore.update(f.id, { state: "stopped" });
  replies = [ENOUGH, ...planAndChecks(checks)];
  const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
  const featureId = ((await made.json()) as any).id as string;
  await waitFor(`/v1/features/${featureId}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  const p0 = proposalCalls().length;
  replies = [REWRITE, NO_QUESTIONS, reply];
  expect((await post(`/v1/features/${featureId}/plan/approve`)).status).toBe(200);
  const f = await waitFor(`/v1/features/${featureId}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
  const job = await waitFor(`/v1/jobs/${f.jobs[0].id}`, (j) => j.state === "waiting_for_you" && j.proposals.length === 1, "proposal");
  featureStore.update(featureId, { state: "stopped" });
  return { job, calls: proposalCalls().slice(p0) };
}
const refusals = (job: any): string[] => job.model_calls.map((c: any) => String(c.detail ?? "")).filter((d: string) => /leaves out the feature check|changes the feature check/.test(d));
const firstTry = (job: any, calls: unknown[]) => {
  expect(calls.length).toBe(1);
  expect(job.model_calls.filter((c: any) => c.step === "proposal").map((c: any) => c.outcome)).toEqual(["ok"]);
  expect(refusals(job)).toEqual([]);
};

describe("code puts a feature job's approved checks into its proposal (M63x, FR125)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63x-AC1: a model answer that leaves the approved check out still gets it, labelled new, on the first attempt", async () => {
    const { job, calls } = await proposeFor([ANN], proposalOf(own("Plain hello")));
    firstTry(job, calls);
    expect(names(job)).toEqual(["Shout at Ann", "Plain hello"]);
    expect(job.proposals[0].proposal.scenarios[0]).toEqual(ANN);
  }, 240000);

  it("M63x-AC1: a model answer that changes the approved check's Given step still gets the check as approved", async () => {
    const changed = { ...ANN, given: [{ phrase: "the name {string}", args: ["Bob"] }] };
    const { job, calls } = await proposeFor([ANN], proposalOf(changed));
    firstTry(job, calls);
    expect(job.proposals[0].proposal.scenarios).toEqual([ANN]);
  }, 240000);

  it("M63x-AC1: a model answer with no scenarios of its own gets just the approved checks", async () => {
    const { job, calls } = await proposeFor([ANN, BOB], proposalOf());
    firstTry(job, calls);
    expect(job.proposals[0].proposal.scenarios).toEqual([ANN, BOB]);
  }, 240000);

  it("M63x-AC1: a model scenario named like an approved check is dropped and the approved one kept; a differently named one is kept", async () => {
    const { job, calls } = await proposeFor([ANN], proposalOf({ ...own("Shout at Ann"), then: [{ new_step: "the greeting is whispered" }] }, own("Plain hello")));
    firstTry(job, calls);
    expect(names(job)).toEqual(["Shout at Ann", "Plain hello"]);
    expect(job.proposals[0].proposal.scenarios[0]).toEqual(ANN);
  }, 240000);

  it("M63x-AC1: with two approved checks and three model scenarios the proposal holds three", async () => {
    const { job, calls } = await proposeFor([ANN, BOB], proposalOf(own("Plain hello"), own("Polite hello"), own("Quiet hello")));
    firstTry(job, calls);
    expect(names(job)).toEqual(["Shout at Ann", "Shout at Bob", "Plain hello"]);
  }, 240000);

  it("M63x-AC2: the request shows the checks as already included, asks only for other scenarios, and allows 0 to 3 minus the checks", async () => {
    const { job, calls } = await proposeFor([ANN, BOB], proposalOf());
    const t = text(calls[0]!);
    expect(t).toContain(FEATURE_CHECKS_LEAD);
    expect(FEATURE_CHECKS_LEAD).toContain("already included");
    expect(FEATURE_CHECKS_LEAD).toContain("any other scenarios of your own");
    expect(t).toContain("Shout at Ann");
    expect(t).toContain("Shout at Bob");
    const scenarios = calls[0]!.body.format.properties.scenarios;
    expect([scenarios.minItems, scenarios.maxItems]).toEqual([0, 1]);
    expect(refusals(job)).toEqual([]);
  }, 240000);

  it("M63x-AC1: a job with no feature checks proposes as before: no checks block, one to three scenarios, the model's own", async () => {
    for (const f of featureStore.list()) featureStore.update(f.id, { state: "stopped" });
    const p0 = proposalCalls().length;
    replies = [NO_QUESTIONS, proposalOf({ ...own("Anything"), then: [{ new_step: "the quiet greeting number 5 reads nothing" }] })];
    const res = await post("/v1/jobs", { project: "demo", request: "shout at people" });
    const jobId = ((await res.json()) as any).id as string;
    const job = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you" && j.proposals.length === 1, "proposal");
    const ps = proposalCalls().slice(p0);
    expect(ps.length).toBe(1);
    expect(text(ps[0]!)).not.toContain(FEATURE_CHECKS_LEAD);
    const scenarios = ps[0]!.body.format.properties.scenarios;
    expect([scenarios.minItems, scenarios.maxItems]).toEqual([1, 3]);
    expect(names(job)).toEqual(["Anything"]);
  }, 240000);
});
