import { describe, it, expect, afterAll, afterEach } from "bun:test";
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
import { MAX_FEATURE_PLAN_ATTEMPTS } from "../jobs/featurePlan";

/**
 * M63zzzzzzk-AC2 / FR248: a feature-model call that hits the time limit or the length cap is one turned-down attempt that is retried;
 * after the last attempt the feature pauses with the plain reason. Over HTTP with a scripted chat that can hang, be cut off or throw.
 */

const base = mkdtempSync(join(tmpdir(), "feature-call-limit-http-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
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
const q1 = JSON.stringify({ enough: false, questions: [{ question: "Which greeting?", options: [{ label: "Yes", suggested: true }, { label: "No", suggested: false }] }] });
const ALL3 = checksOf([["All one", 1], ["All two", 2], ["All three", 3]]);
const MISSING3 = checksOf([["A one", 1], ["A two", 2]]);
const FIX3 = checksOf([["A three", 3]]);

/** What the next chat call does: a reply text, a reply cut off by the length cap, a call that never ends, or an error. */
type Step = string | { hang: true } | { length: string } | { error: string };
const HANG: Step = { hang: true };
let script: Step[] = [];
let chatCalls = 0;
const fake = startFakeOllama({ installed: [JOB] });
afterAll(() => fake.stop());
const client = new OllamaClient(fake.url);
const ollama: OllamaStateClient = {
  chat: ((request: unknown, schema: unknown, tools: unknown) => {
    const step = script.shift() ?? "{}";
    chatCalls++;
    if (typeof step === "string") return (async function* () { yield { message: { role: "assistant", content: step }, done: true, done_reason: "stop" }; })();
    if ("hang" in step) return (async function* () { await new Promise(() => {}); })();
    if ("length" in step) return (async function* () { yield { message: { role: "assistant", content: step.length }, done: true, done_reason: "length" }; })();
    return (async function* () { throw new Error(step.error); })();
  }) as unknown as OllamaStateClient["chat"],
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
    taskLimits: { featureCallWallMs: 150 },
  },
});
afterAll(() => server.stop(true));
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });
async function waitFor(path: string, ok: (v: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 20000;
  for (;;) {
    const v = (await (await get(path)).json()) as any;
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`stayed ${v.state}/${v.stage} ${v.pause_reason ?? ""}, wanted ${what}`);
    await Bun.sleep(20);
  }
}
const stopFeature = (id: string) => featureStore.update(id, { state: "stopped" });
const startFeature = async (steps: Step[]): Promise<string> => {
  script = [...steps];
  chatCalls = 0;
  const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
  if (made.status !== 201) throw new Error(`${made.status} ${await made.text()}`);
  return ((await made.json()) as any).id as string;
};
/** Whatever a test leaves running is stopped, so the next test can start its own feature. */
afterEach(() => {
  for (const f of featureStore.list()) if (f.state !== "stopped") featureStore.update(f.id, { state: "stopped" });
});
const WAITING_PLAN = (x: any) => x.state === "waiting_for_plan_approval";
const timedOut = (e: any) => String(e.reason).startsWith("The feature model's reply did not finish within");

describe("feature-model calls that hit a limit are turned down and retried (M63zzzzzzk, FR248)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("(a) a checks call that times out once is turned down with the time reason, retried, and the valid reply is used", async () => {
    const id = await startFeature([ENOUGH, PLAN3, HANG, ALL3]);
    const f = await waitFor(`/v1/features/${id}`, WAITING_PLAN, "waiting_for_plan_approval");
    const checks = f.turned_down.filter((e: any) => e.step === "checks");
    expect(checks.length).toBe(1);
    expect(checks[0].attempt).toBe(1);
    expect(timedOut(checks[0])).toBe(true);
    expect(f.model_calls.some((c: any) => c.line.outcome === "timeout")).toBe(true);
    expect(f.plan.check_jobs).toEqual([1, 2, 3]);
    stopFeature(id);
  }, 30000);

  it("(b) a checks call that times out on every attempt is turned down each time, then the feature pauses with that reason", async () => {
    const id = await startFeature([ENOUGH, PLAN3, ...Array.from({ length: MAX_FEATURE_PLAN_ATTEMPTS }, () => HANG)]);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(f.turned_down.filter((e: any) => e.step === "checks").length).toBe(MAX_FEATURE_PLAN_ATTEMPTS);
    expect(f.pause_reason).toContain("did not finish within");
    expect(f.model_calls.filter((c: any) => c.line.outcome === "timeout").length).toBe(MAX_FEATURE_PLAN_ATTEMPTS);
    stopFeature(id);
  }, 30000);

  it("(c) a checks reply cut off by the length cap is turned down with the length reason and retried", async () => {
    const id = await startFeature([ENOUGH, PLAN3, { length: '{"feature":"Shout' }, ALL3]);
    const f = await waitFor(`/v1/features/${id}`, WAITING_PLAN, "waiting_for_plan_approval");
    const checks = f.turned_down.filter((e: any) => e.step === "checks");
    expect(checks.length).toBe(1);
    expect(String(checks[0].reason)).toContain("cut off at the length limit");
    expect(f.model_calls.some((c: any) => c.line.outcome === "length")).toBe(true);
    stopFeature(id);
  }, 30000);

  it("(d) a question call that times out once is retried and the next valid reply is used", async () => {
    const id = await startFeature([HANG, q1]);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_you", "waiting_for_you");
    expect(f.turned_down.length).toBe(1);
    expect(f.turned_down[0].step).toBe("questions");
    expect(timedOut(f.turned_down[0])).toBe(true);
    expect(f.questions.length).toBe(1);
    stopFeature(id);
  }, 30000);

  it("(d2) a question call that times out on every attempt pauses the feature with the time reason", async () => {
    const id = await startFeature([HANG, HANG, HANG, HANG, HANG]);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(f.pause_step).toBe("questions");
    expect(f.pause_reason).toContain("did not finish within");
    stopFeature(id);
  }, 30000);

  it("(e) a plan call that times out once is retried and the next valid reply is used", async () => {
    const id = await startFeature([ENOUGH, HANG, PLAN3, ALL3]);
    const f = await waitFor(`/v1/features/${id}`, WAITING_PLAN, "waiting_for_plan_approval");
    expect(f.turned_down.map((e: any) => [e.step, e.attempt])).toEqual([["plan", 1]]);
    expect(timedOut(f.turned_down[0])).toBe(true);
    expect(f.plan.jobs.length).toBe(3);
    stopFeature(id);
  }, 30000);

  it("(f) a checks fix-up call that times out is retried and the next valid reply is used", async () => {
    const id = await startFeature([ENOUGH, PLAN3, MISSING3, MISSING3, MISSING3, HANG, FIX3]);
    const f = await waitFor(`/v1/features/${id}`, WAITING_PLAN, "waiting_for_plan_approval");
    const fix = f.turned_down.filter((e: any) => e.step === "fixup");
    expect(fix.length).toBe(1);
    expect(fix[0].attempt).toBe(1);
    expect(timedOut(fix[0])).toBe(true);
    expect(f.plan.check_jobs).toEqual([1, 2, 3]);
    stopFeature(id);
  }, 30000);

  it("(g) a call that fails for another reason keeps today's pause reason and records no turned-down attempt", async () => {
    const id = await startFeature([ENOUGH, PLAN3, { error: "model exploded" }]);
    const f = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(f.pause_reason).toContain("model exploded");
    expect(f.pause_reason).not.toContain("did not finish within");
    expect((f.turned_down ?? []).length).toBe(0);
    stopFeature(id);
  }, 30000);
});
