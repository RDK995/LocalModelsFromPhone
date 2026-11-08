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
 * M63zzr-T2 (FR164 (1), AC162): a menu job made from a feature puts in only the saved feature checks that are on the menu; a saved check
 * holding a new step, an off-menu phrase or a broken blank is dropped once with a `feature_check_not_on_menu` event. With `checkMenu` off
 * nothing changes. A scripted fake Ollama through the real routes.
 */

const base = mkdtempSync(join(tmpdir(), "feature-checks-put-in-menu-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
const REWRITE = JSON.stringify({ request: "Make greet() able to shout" });
const PLAN = JSON.stringify({ too_big: false, title: "Shout option", jobs: [{ title: "Job 1", request: "Do the change number 1", builds_on: [] }] });

const menuCheck = (name: string, path = "src/shout.ts") => ({
  name,
  label: "new",
  given: [{ phrase: "the project folder has a package.json", args: [] }],
  when: [{ phrase: "I look at the project files", args: [] }],
  then: [{ phrase: "the file {string} exists", args: [path] }],
});
const withThen = (name: string, then: unknown) => ({ ...menuCheck(name), then: [then] });
const NEW_STEP = withThen("Loud greeting", { new_step: 'the loud greeting reads "HELLO, ANN!"' });
const OFF_MENU = withThen("Shouted greeting", { phrase: "the greeting is shouted", args: [] });
/** The same kind of saved check as a feature without the menu makes: library Given and When, a new Then step. */
const LOUD = {
  name: "Loud greeting",
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: 'the loud greeting reads "HELLO, ANN!"' }],
};
const KEPT = menuCheck("Shout file");
const OWN = menuCheck("Own file", "src/own.ts");
const proposalOf = (...scenarios: unknown[]) => JSON.stringify({ feature: "Shout option", scenarios });
const checksAnswer = (...scenarios: unknown[]) => JSON.stringify({ feature: "Shout option", scenarios: scenarios.map((s) => ({ ...(s as object), job: 1 })) });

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
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const generations = new GenerationManager(ollama);
const serverFor = (name: string, checkMenu: boolean) =>
  createServer({
    ollama,
    manager: generations,
    models: new ModelManager(ollama, generations, { pollIntervalMs: 10, maxWaitMs: 5000 }),
    port: 0,
    projects: { configFile },
    jobs: {
      jobsDir: join(base, `jobs-${name}`),
      featuresDir: join(base, `features-${name}`),
      worktreesDir: join(base, `wt-${name}`),
      loadJobModel: true,
      featureQuestions: true,
      featurePlanning: true,
      featureJobs: true,
      featureRewrite: true,
      scenarioReview: false,
      stepDefinitionReview: false,
      queueMode: "run_on_my_word",
      checkMenu,
      jobModel: { ok: true, model: JOB, numCtx: 32768, reviewModel: FAKE_REVIEW_MODEL },
    },
  });
const on = serverFor("on", true);
const off = serverFor("off", false);
const onStore = new FeatureStore(join(base, "features-on"));
const offStore = new FeatureStore(join(base, "features-off"));
afterAll(() => {
  on.stop(true);
  off.stop(true);
});
const post = (server: ReturnType<typeof createServer>, path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (server: ReturnType<typeof createServer>, path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });
async function waitFor(server: ReturnType<typeof createServer>, path: string, ok: (v: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 60000;
  for (;;) {
    const v = (await (await get(server, path)).json()) as any;
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`stayed ${v.state}/${v.stage} ${v.pause_reason ?? ""}, wanted ${what}`);
    await Bun.sleep(20);
  }
}
const proposalCalls = () => fake.requests.filter((r) => r.path === "/api/chat" && r.body?.format?.properties?.scenarios !== undefined && !String(r.body?.messages?.[0]?.content).includes("You review") && !String(r.body?.messages?.[0]?.content).includes("writing the feature checks"));
const names = (job: any): string[] => (job.proposals[0].proposal.scenarios as any[]).map((s) => s.name);
const notOnMenu = (job: any): any[] => job.events.filter((e: any) => e.kind === "feature_check_not_on_menu");

/**
 * A feature of one job. The plan is made with `planned` (what the checks call answers); then the saved checks are set to `saved`
 * (so a menu server can hold a check saved before the switch), and the job's proposal call is answered with `reply`.
 */
async function proposeFor(server: ReturnType<typeof createServer>, store: FeatureStore, planned: unknown[], saved: unknown[], reply: string): Promise<{ job: any; calls: Array<{ body: any }> }> {
  for (const f of store.list()) store.update(f.id, { state: "stopped" });
  replies = [ENOUGH, PLAN, checksAnswer(...planned)];
  const made = await post(server, "/v1/features", { project: "demo", description: "Add a shout option" });
  const featureId = ((await made.json()) as any).id as string;
  const planned0 = await waitFor(server, `/v1/features/${featureId}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  const plan = store.get(featureId)!.plan as any;
  store.update(featureId, { plan: { ...plan, checks: { ...plan.checks, scenarios: saved }, check_jobs: saved.map(() => 1) } });
  expect(planned0.id).toBe(featureId);
  const p0 = proposalCalls().length;
  replies = [REWRITE, NO_QUESTIONS, reply];
  expect((await post(server, `/v1/features/${featureId}/plan/approve`)).status).toBe(200);
  const f = await waitFor(server, `/v1/features/${featureId}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
  const job = await waitFor(server, `/v1/jobs/${f.jobs[0].id}`, (j) => j.state === "waiting_for_you" && j.proposals.length === 1, "proposal");
  store.update(featureId, { state: "stopped" });
  return { job, calls: proposalCalls().slice(p0) };
}
const bounds = (call: { body: any }) => {
  const s = call.body.format.properties.scenarios;
  return [s.minItems, s.maxItems];
};

describe("a menu job puts in only the saved feature checks on the menu (M63zzr-T2, FR164 (1))", () => {
  it("setup: a ready TypeScript project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("AC1 (a): a saved new_step check is dropped once with an event naming it; the schema leaves room for two own scenarios; the kept menu check comes first", async () => {
    const { job, calls } = await proposeFor(on, onStore, [KEPT], [KEPT, NEW_STEP], proposalOf(OWN));
    const events = notOnMenu(job);
    expect(events).toHaveLength(1);
    expect(events[0].detail).toContain("Loud greeting");
    expect(events[0].detail).toContain("new step");
    expect(calls).toHaveLength(1);
    expect(bounds(calls[0]!)).toEqual([0, 2]);
    expect(names(job)).toEqual(["Shout file", "Own file"]);
    expect(job.proposals[0].proposal.scenarios[0]).toEqual(KEPT);
  }, 240000);

  it("AC1 (b): a saved check using an off-menu phrase that is no library phrase is dropped the same way, with the reason", async () => {
    const { job, calls } = await proposeFor(on, onStore, [KEPT], [OFF_MENU, KEPT], proposalOf(OWN));
    const events = notOnMenu(job);
    expect(events).toHaveLength(1);
    expect(events[0].detail).toContain("Shouted greeting");
    expect(events[0].detail).toContain("this phrase is not on the menu");
    expect(bounds(calls[0]!)).toEqual([0, 2]);
    expect(names(job)).toEqual(["Shout file", "Own file"]);
  }, 240000);

  it("AC1 (c): when every saved check is dropped the request has the no-put-in form and the job proceeds", async () => {
    const { job, calls } = await proposeFor(on, onStore, [KEPT], [NEW_STEP, OFF_MENU], proposalOf(OWN));
    expect(notOnMenu(job)).toHaveLength(2);
    expect(calls).toHaveLength(1);
    expect(bounds(calls[0]!)).toEqual([1, 3]);
    expect(names(job)).toEqual(["Own file"]);
  }, 240000);

  it("AC1 (d): with checkMenu off the saved new_step check is put in as before and no event appears", async () => {
    const { job, calls } = await proposeFor(off, offStore, [LOUD], [LOUD], proposalOf());
    expect(notOnMenu(job)).toEqual([]);
    expect(bounds(calls[0]!)).toEqual([0, 2]);
    expect(job.proposals[0].proposal.scenarios[0]).toEqual(LOUD);
  }, 240000);
});
