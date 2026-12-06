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
 * M63zzzb-T1 (FR172 (4), AC171 (d)): a menu job made from a feature whose saved feature check lists a Then menu step under When keeps the
 * check, with the step moved to the end of Then; the job's saved feature checks hold the corrected form, the put-in check in the
 * proposal is the corrected form, and the job records exactly one checks_menu_steps_moved event naming the step. A scripted fake
 * Ollama through the real routes (pattern: featureChecksPutInMenu.test.ts).
 */

const base = mkdtempSync(join(tmpdir(), "jobs-menu-moved-feature-checks-"));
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
const onStore = new FeatureStore(join(base, "features-on"));
afterAll(() => {
  on.stop(true);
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

const MOVED = {
  name: "Shout file",
  label: "new",
  given: [{ phrase: "the project folder has a package.json", args: [] }],
  when: [{ phrase: "I look at the project files", args: [] }, { phrase: "the file {string} exists", args: ["src/shout.ts"] }],
  then: [{ phrase: "package.json has the script {string}", args: ["typecheck"] }],
};
const CORRECTED = {
  ...MOVED,
  when: [{ phrase: "I look at the project files", args: [] }],
  then: [{ phrase: "package.json has the script {string}", args: ["typecheck"] }, { phrase: "the file {string} exists", args: ["src/shout.ts"] }],
};

describe("a saved feature check with a misplaced menu step is kept, corrected, with one event (M63zzzb-T1, FR172 (4))", () => {
  it("setup: a ready TypeScript project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("the saved check is kept with the step moved to Then; the job's feature checks hold the corrected form; one event names the step", async () => {
    for (const f of onStore.list()) onStore.update(f.id, { state: "stopped" });
    replies = [ENOUGH, PLAN, checksAnswer(KEPT)];
    const made = await post(on, "/v1/features", { project: "demo", description: "Add a shout option" });
    const featureId = ((await made.json()) as any).id as string;
    await waitFor(on, `/v1/features/${featureId}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    const plan = onStore.get(featureId)!.plan as any;
    onStore.update(featureId, { plan: { ...plan, checks: { ...plan.checks, scenarios: [MOVED] }, check_jobs: [1] } });
    const p0 = proposalCalls().length;
    replies = [REWRITE, NO_QUESTIONS, proposalOf(OWN)];
    expect((await post(on, `/v1/features/${featureId}/plan/approve`)).status).toBe(200);
    const f = await waitFor(on, `/v1/features/${featureId}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
    const job = await waitFor(on, `/v1/jobs/${f.jobs[0].id}`, (j) => j.state === "waiting_for_you" && j.proposals.length === 1, "proposal");
    onStore.update(featureId, { state: "stopped" });
    expect(proposalCalls().slice(p0)).toHaveLength(1);
    expect(job.events.filter((e: any) => e.kind === "feature_check_not_on_menu")).toEqual([]);
    const events = job.events.filter((e: any) => e.kind === "checks_menu_steps_moved");
    expect(events).toHaveLength(1);
    expect(events[0].detail).toContain('Then the file "src/shout.ts" exists');
    expect(events[0].detail).toContain('scenario "Shout file"');
    expect(events[0].detail).toContain("from When to Then");
    expect(job.feature_checks).toEqual([CORRECTED]);
    expect(job.proposals[0].proposal.scenarios.map((s: any) => s.name)).toEqual(["Shout file", "Own file"]);
    expect(job.proposals[0].proposal.scenarios[0]).toEqual(CORRECTED);
  }, 240000);

  it("a saved check whose move would empty its When group is still dropped with today's reason, and no move event appears", async () => {
    const ONLY_WHEN_IS_THEN = { ...MOVED, name: "Empty when", when: [{ phrase: "the file {string} exists", args: ["src/shout.ts"] }] };
    for (const f of onStore.list()) onStore.update(f.id, { state: "stopped" });
    replies = [ENOUGH, PLAN, checksAnswer(KEPT)];
    const made = await post(on, "/v1/features", { project: "demo", description: "Add a shout option" });
    const featureId = ((await made.json()) as any).id as string;
    await waitFor(on, `/v1/features/${featureId}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    const plan = onStore.get(featureId)!.plan as any;
    onStore.update(featureId, { plan: { ...plan, checks: { ...plan.checks, scenarios: [ONLY_WHEN_IS_THEN, KEPT] }, check_jobs: [1, 1] } });
    replies = [REWRITE, NO_QUESTIONS, proposalOf(OWN)];
    expect((await post(on, `/v1/features/${featureId}/plan/approve`)).status).toBe(200);
    const f = await waitFor(on, `/v1/features/${featureId}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
    const job = await waitFor(on, `/v1/jobs/${f.jobs[0].id}`, (j) => j.state === "waiting_for_you" && j.proposals.length === 1, "proposal");
    onStore.update(featureId, { state: "stopped" });
    expect(job.events.filter((e: any) => e.kind === "checks_menu_steps_moved")).toEqual([]);
    const dropped = job.events.filter((e: any) => e.kind === "feature_check_not_on_menu");
    expect(dropped).toHaveLength(1);
    expect(dropped[0].detail).toContain("Empty when");
    expect(dropped[0].detail).toContain("this is a Then step, so it belongs in the Then group, not When.");
    expect(job.feature_checks).toEqual([KEPT]);
  }, 240000);
});
