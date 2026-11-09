import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "../http/server";
import { FeatureStore } from "./featureStore";
import { createProject } from "./createProject";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";
import { validateFeatureChecks } from "./featurePlan";
import { menuFor } from "./checkMenu";
import { TYPESCRIPT_COMMANDS } from "./createProject";

/**
 * M63zzzb-T1 (FR172 (4), AC171 (d)): a menu feature's checks answer (the plan's checks call and the checks fix-up) that lists a Then menu
 * step under When is accepted with the step moved to Then; validateFeatureChecks reports the moves, and the feature records them as
 * `moved_steps` on that answer's checks_proposals entry (the feature's record of each checks answer). A scripted fake Ollama through the
 * real routes (pattern: featureChecksPutInMenu.test.ts, featureChecksFixUp.test.ts).
 */

const base = mkdtempSync(join(tmpdir(), "feature-plan-moved-steps-"));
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

const MOVED = (name: string) => ({
  name,
  label: "new",
  given: [{ phrase: "the project folder has a package.json", args: [] }],
  when: [{ phrase: "I look at the project files", args: [] }, { phrase: "the file {string} exists", args: ["src/shout.ts"] }],
  then: [{ phrase: "package.json has the script {string}", args: ["typecheck"] }],
});
const corrected = (name: string) => ({
  ...MOVED(name),
  when: [{ phrase: "I look at the project files", args: [] }],
  then: [{ phrase: "package.json has the script {string}", args: ["typecheck"] }, { phrase: "the file {string} exists", args: ["src/shout.ts"] }],
});
const PLAN2 = JSON.stringify({
  too_big: false,
  title: "Shout option",
  jobs: [
    { title: "Job 1", request: "Do the change number 1", builds_on: [] },
    { title: "Job 2", request: "Do the change number 2", builds_on: [1] },
  ],
});
const answerOf = (...list: Array<[unknown, number]>) => JSON.stringify({ feature: "Shout option", scenarios: list.map(([s, job]) => ({ ...(s as object), job })) });
const tsMenu = () => {
  const menu = menuFor("typescript")!;
  return { menu, commands: TYPESCRIPT_COMMANDS };
};

describe("validateFeatureChecks reports moved menu steps (M63zzzb-T1, FR172 (4))", () => {
  const jobs = [{ title: "Job 1", request: "Do the change number 1", builds_on: [] }];
  it("a misplaced menu step is moved and reported; the rendered checks have it under Then", () => {
    const reply = validateFeatureChecks(JSON.parse(answerOf([MOVED("Shout file"), 1])), jobs as any, [], undefined, undefined, undefined, tsMenu() as any);
    expect(reply.ok).toBe(true);
    if (!reply.ok) return;
    expect(reply.proposal.scenarios[0]).toEqual(corrected("Shout file") as any);
    expect(reply.moved).toEqual([{ scenario: "Shout file", step: 'Then the file "src/shout.ts" exists', from: "When", to: "Then" }]);
    expect(reply.checks_feature).toMatch(/Then package\.json has the script "typecheck"\n\s*And the file "src\/shout\.ts" exists/);
  });
  it("nothing moved: no moved field", () => {
    const reply = validateFeatureChecks(JSON.parse(answerOf([corrected("Shout file"), 1])), jobs as any, [], undefined, undefined, undefined, tsMenu() as any);
    expect(reply.ok).toBe(true);
    expect("moved" in reply).toBe(false);
  });
});

describe("the feature records moved menu steps on its checks answers (M63zzzb-T1, FR172 (4))", () => {
  it("setup: a ready TypeScript project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("the plan's checks answer: accepted, the saved check is corrected and the entry carries moved_steps naming the step", async () => {
    for (const f of onStore.list()) onStore.update(f.id, { state: "stopped" });
    replies = [ENOUGH, PLAN, answerOf([MOVED("Shout file"), 1])];
    const made = await post(on, "/v1/features", { project: "demo", description: "Add a shout option" });
    const featureId = ((await made.json()) as any).id as string;
    await waitFor(on, `/v1/features/${featureId}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    const f = onStore.get(featureId)! as any;
    onStore.update(featureId, { state: "stopped" });
    expect(f.checks_proposals).toHaveLength(1);
    const entry = f.checks_proposals[0];
    expect(entry.accepted).toBe(true);
    expect(entry.moved_steps).toContain('Then the file "src/shout.ts" exists');
    expect(entry.moved_steps).toContain('scenario "Shout file"');
    expect(entry.moved_steps).toContain("from When to Then");
    expect(f.plan.checks.scenarios).toEqual([corrected("Shout file")]);
  }, 240000);

  it("an answer with nothing moved carries no moved_steps", async () => {
    for (const f of onStore.list()) onStore.update(f.id, { state: "stopped" });
    replies = [ENOUGH, PLAN, checksAnswer(KEPT)];
    const made = await post(on, "/v1/features", { project: "demo", description: "Add a shout option" });
    const featureId = ((await made.json()) as any).id as string;
    await waitFor(on, `/v1/features/${featureId}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    const f = onStore.get(featureId)! as any;
    onStore.update(featureId, { state: "stopped" });
    expect(f.checks_proposals).toHaveLength(1);
    expect(f.checks_proposals[0].accepted).toBe(true);
    expect("moved_steps" in f.checks_proposals[0]).toBe(false);
  }, 240000);

  it("the checks fix-up answer: accepted, the added check is corrected and the fix-up entry carries moved_steps", async () => {
    for (const f of onStore.list()) onStore.update(f.id, { state: "stopped" });
    const missing2 = checksAnswer(KEPT);
    replies = [ENOUGH, PLAN2, missing2, missing2, missing2, answerOf([MOVED("Fix two"), 2])];
    const made = await post(on, "/v1/features", { project: "demo", description: "Add a shout option" });
    const featureId = ((await made.json()) as any).id as string;
    await waitFor(on, `/v1/features/${featureId}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    const f = onStore.get(featureId)! as any;
    onStore.update(featureId, { state: "stopped" });
    const fix = f.checks_proposals.filter((p: any) => p.fixup === true);
    expect(fix).toHaveLength(1);
    expect(fix[0].accepted).toBe(true);
    expect(fix[0].moved_steps).toContain('Then the file "src/shout.ts" exists');
    expect(fix[0].moved_steps).toContain('scenario "Fix two"');
    expect(f.checks_proposals.filter((p: any) => p.fixup === undefined).every((p: any) => !("moved_steps" in p))).toBe(true);
    expect(f.plan.checks.scenarios.map((s: any) => s.name)).toEqual(["Shout file", "Fix two"]);
    expect(f.plan.checks.scenarios[1]).toEqual(corrected("Fix two"));
  }, 240000);
});
