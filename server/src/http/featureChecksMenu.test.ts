import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { FeatureStore } from "../jobs/featureStore";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M63zzr-T1 (FR164 (1), (4), AC162): with `checkMenu` on, the feature's checks call picks from the check menu, over HTTP with a
 * scripted fake Ollama. With it off the call is as before.
 */

const base = mkdtempSync(join(tmpdir(), "feature-checks-menu-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const job = (title: string, builds_on: number[] = []) => ({ title, request: `Do the change called ${title}`, builds_on });
const PLAN = JSON.stringify({ too_big: false, title: "Shout option", jobs: [job("Add shout flag"), job("Use shout flag", [1])] });

const pick = (name: string, jobNo: number, path = "src/shout.ts") => ({
  name,
  job: jobNo,
  label: "new",
  given: [{ phrase: "the project folder has a package.json", args: [] }],
  when: [{ phrase: "I look at the project files", args: [] }],
  then: [{ phrase: "the file {string} exists", args: [path] }],
});
const answerOf = (list: unknown[]) => JSON.stringify({ feature: "Shout option", scenarios: list });
const GOOD = answerOf([pick("Flag file", 1), pick("Use file", 2, "src/use.ts")]);
const NEW_STEP = answerOf([
  { ...pick("Flag file", 1), then: [{ new_step: "the flag is shouted" }] },
  pick("Use file", 2),
]);
const OFF_MENU = answerOf([
  { ...pick("Flag file", 1), then: [{ phrase: "the greeting is shouted", args: [] }] },
  pick("Use file", 2),
]);
// A valid check is kept at once (FR119), so the retries after OFF_MENU ask for job 1 only.
const BAD_BLANK = answerOf([pick("Flag file", 1, "../x")]);
const JOB1_GOOD = answerOf([pick("Flag file", 1)]);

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

const api = (server: ReturnType<typeof createServer>) => ({
  post: (path: string, body?: unknown) =>
    fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
  get: (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth }),
});
async function waitFor(server: ReturnType<typeof createServer>, id: string, ok: (f: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 20000;
  for (;;) {
    const f = (await (await api(server).get(`/v1/features/${id}`)).json()) as any;
    if (ok(f)) return f;
    if (Date.now() > deadline) throw new Error(`feature stayed ${f.state} ${f.pause_reason ?? ""}, wanted ${what}`);
    await Bun.sleep(20);
  }
}
async function newFeature(server: ReturnType<typeof createServer>, script: string[]): Promise<string> {
  replies = [...script];
  const res = await api(server).post("/v1/features", { project: "demo", description: "Add a shout option to the greeting" });
  expect(res.status).toBe(201);
  return ((await res.json()) as any).id;
}
const checksCalls = () => fake.requests.filter((r) => r.path === "/api/chat" && String(r.body?.messages?.[0]?.content).includes("writing the feature checks"));
const userText = (r: any) => String(r.body.messages[1].content);

describe("feature checks pick from the check menu (M63zzr-T1, FR164)", () => {
  it("setup: a ready TypeScript project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("AC1 (a): the checks call offers only menu phrases, has no new_step, requires job, and carries the menu block", async () => {
    const before = checksCalls().length;
    const id = await newFeature(on, [ENOUGH, PLAN, GOOD]);
    const f = await waitFor(on, id, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    const call = checksCalls()[before]!;
    const format = call.body.format;
    expect(JSON.stringify(format)).not.toContain("new_step");
    const item = format.properties.scenarios.items;
    expect(item.required).toContain("job");
    expect(item.properties.job).toEqual({ type: "integer" });
    expect(format.properties.not_checked).toBeUndefined();
    const phrases = item.properties.then.items.properties.phrase.enum as string[];
    expect(phrases).toContain("the file {string} contains {string}");
    expect(userText(call)).toContain("The check menu");
    expect(call.body.messages[0].content).not.toContain('("new_step")');
    expect(call.body.messages[0].content).toContain("there are no new steps");
    expect(f.plan.check_jobs).toEqual([1, 2]);
    onStore.update(id, { state: "stopped" });
  });

  it("AC1 (b): a new_step answer is refused with the menu pointer, then menu picks are accepted", async () => {
    const before = checksCalls().length;
    const id = await newFeature(on, [ENOUGH, PLAN, NEW_STEP, GOOD]);
    const f = await waitFor(on, id, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    const calls = checksCalls().slice(before);
    expect(calls.length).toBe(2);
    expect(userText(calls[1]!)).toContain("The last answer was turned down:");
    expect(userText(calls[1]!)).toContain("not a new step");
    expect(userText(calls[1]!)).toContain("Pick steps only from the check menu list in the request.");
    expect(f.plan.checks.scenarios.map((s: any) => s.name)).toEqual(["Flag file", "Use file"]);
    expect(f.plan.checks.scenarios[0].then[0]).toEqual({ phrase: "the file {string} exists", args: ["src/shout.ts"] });
    onStore.update(id, { state: "stopped" });
  });

  it("AC1 (c): an off-menu phrase and a bad blank are each refused naming the rule", async () => {
    const before = checksCalls().length;
    const id = await newFeature(on, [ENOUGH, PLAN, OFF_MENU, BAD_BLANK, JOB1_GOOD]);
    await waitFor(on, id, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    const calls = checksCalls().slice(before);
    expect(calls.length).toBe(3);
    expect(userText(calls[1]!)).toContain("this phrase is not on the menu");
    expect(userText(calls[2]!)).toContain("is not a project-relative path");
    onStore.update(id, { state: "stopped" });
  });

  it("AC1 (e): with checkMenu off the checks call still allows new_step", async () => {
    const before = checksCalls().length;
    const id = await newFeature(off, [ENOUGH, PLAN, GOOD]);
    await waitFor(off, id, (x) => x.state === "waiting_for_plan_approval" || x.state === "paused", "settled");
    const call = checksCalls()[before]!;
    expect(JSON.stringify(call.body.format)).toContain("new_step");
    expect(userText(call)).not.toContain("The check menu");
    expect(call.body.messages[0].content).toContain('("new_step")');
    offStore.update(id, { state: "stopped" });
  });
});
