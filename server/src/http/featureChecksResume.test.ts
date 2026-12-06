import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { FeatureStore, type FeaturePlan } from "../jobs/featureStore";
import { FEATURE_CHECKS_INSTRUCTION, FEATURE_PLAN_INSTRUCTION, FEATURE_REPLAN_CHECKS_INSTRUCTION, FEATURE_REPLAN_INSTRUCTION } from "../jobs/featurePlan";

/**
 * M63v / FR119: a feature writing checks carries on from the saved job list and saved checks after a Mac restart or try again,
 * without a new plan call; only a rejection with a note makes the plan again.
 */

const base = mkdtempSync(join(tmpdir(), "feature-checks-resume-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const MODEL = "m";
type Reply = string | (() => Promise<string>);
type Request = { system: string; user: string; messages: number };
const replies: Reply[] = [];
const requests: Request[] = [];
const fakeOllama = {
  chat: (request: { messages?: Array<{ role: string; content: string }> }) => {
    const messages = request.messages ?? [];
    requests.push({ system: messages[0]?.content ?? "", user: messages[1]?.content ?? "", messages: messages.length });
    const next = replies.shift();
    return (async function* () {
      const content = typeof next === "function" ? await next() : next ?? "{}";
      yield { message: { role: "assistant", content }, done: true };
    })();
  },
  tags: async () => ({ models: [{ name: MODEL, size: 1, details: {} }] }),
  ps: async () => ({ models: [{ name: MODEL }] }),
  load: async () => {},
  unload: async () => {},
  show: async () => ({ capabilities: ["completion", "tools"] }),
} as unknown as OllamaStateClient;

const realLog = console.log;
console.log = (...args: unknown[]) => {
  try {
    if (/^(job_model_call|deep_research_)/.test(String(JSON.parse(String(args[0]))?.event))) return;
  } catch {}
  realLog(...args);
};
afterAll(() => {
  console.log = realLog;
});

const configFile = join(base, "projects.json");
const featuresDir = join(base, "features");
const featureStore = new FeatureStore(featuresDir);
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const start = () =>
  createServer({
    ollama: fakeOllama,
    researchModel: MODEL,
    port: 0,
    projects: { configFile },
    jobs: {
      scenarioReview: false,
      stepDefinitionReview: false,
      jobsDir: join(base, "jobs"),
      worktreesDir: join(base, "wt"),
      featuresDir,
      featureQuestions: true,
      featurePlanning: true,
    },
  });
let server = start();
afterAll(() => server.stop(true));
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });
async function until<T>(read: () => Promise<T>, ok: (v: T) => boolean, what: string): Promise<T> {
  const deadline = Date.now() + 30000;
  for (;;) {
    const v = await read();
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}: ${JSON.stringify(v).slice(0, 400)}`);
    await Bun.sleep(20);
  }
}
const readFeature = (id: string) => async () => (await (await get(`/v1/features/${id}`)).json()) as any;
/** A reply that is never answered (the request a restart cuts off). */
const held = (): Reply => () => new Promise<string>(() => {});
const restart = () => {
  server.stop(true);
  server = start();
};
const count = (system: string) => requests.filter((r) => r.system === system).length;

const ENOUGH = JSON.stringify({ enough: true });
const jobsOf = (n: number, prefix = "Job") => Array.from({ length: n }, (_, i) => ({ title: `${prefix} ${i + 1}`, request: `Do the change number ${i + 1}`, builds_on: i === 0 ? [] : [i] }));
const planOf = (n: number) => JSON.stringify({ too_big: false, title: "Shout option", jobs: jobsOf(n) });
const check = (name: string) => ({
  name,
  label: "new",
  given: [{ new_step: "the visitor Ann arrives" }],
  when: [{ new_step: "the visitor asks for a shout" }],
  then: [{ new_step: "the greeting is in capital letters" }],
});
const checksOf = (list: Array<[string, number]>) => JSON.stringify({ feature: "Shout option", scenarios: list.map(([name, job]) => ({ ...check(name), job })) });

describe("a feature writing checks carries on from the saved job list (M63v, FR119)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 480000);

  it("M63v-AC4: a restart while the checks are being written asks only for the jobs still without checks, with no new plan call", async () => {
    replies.length = 0;
    requests.length = 0;
    replies.push(ENOUGH, planOf(3), checksOf([["Shout one", 1], ["Shout two", 2]]), held());
    const created = await post("/v1/features", { project: "demo", description: "Add a shout option" });
    const id = ((await created.json()) as any).id as string;
    await until(async () => requests.length, (n) => n === 4, "the held second checks call");
    expect(requests[3].system).toBe(FEATURE_CHECKS_INSTRUCTION);
    expect((await readFeature(id)()).job_list.checks.map((c: any) => c.job)).toEqual([1, 2]);

    const before = requests.length;
    replies.push(checksOf([["Shout three", 3]]));
    restart();
    const f = await until(readFeature(id), (x) => x.state === "waiting_for_plan_approval", "waiting for plan approval");
    const after = requests.slice(before);
    expect(after.length).toBe(1);
    expect(after[0].system).toBe(FEATURE_CHECKS_INSTRUCTION);
    expect(after[0].messages).toBe(2);
    expect(after[0].user).toContain("Shout one");
    expect(after[0].user).toContain("Shout two");
    expect(after[0].user).toContain("Write feature checks only for job 3");
    expect(after[0].user).not.toContain("turned down");
    expect(after.some((r) => r.system === FEATURE_PLAN_INSTRUCTION)).toBe(false);
    expect(f.plan.check_jobs).toEqual([1, 2, 3]);
    expect(f.plan.checks.scenarios.map((s: any) => s.name)).toEqual(["Shout one", "Shout two", "Shout three"]);
    featureStore.update(id, { state: "stopped" });
  }, 60000);

  it("M63v-AC4: a restart while a re-plan's checks are being written asks only for the new jobs still without checks, with no new re-plan call", async () => {
    replies.length = 0;
    requests.length = 0;
    const planJobs = jobsOf(3);
    const plan: FeaturePlan = {
      too_big: false,
      title: "Shout option",
      jobs: planJobs,
      checks: { feature: "Shout option", scenarios: [check("Kept one"), check("Old two"), check("Old three")] } as any,
      checks_feature: "",
      checks_text: "",
      check_jobs: [1, 2, 3],
    };
    const made = featureStore.create({ name: "demo", language: "typescript" }, "Add a shout option");
    featureStore.update(made.id, {
      state: "paused",
      plan,
      paused_job: { index: 2, job_id: "gone", outcome: "stuck" },
      pause_reason: "job 2 got stuck",
      pause_step: "job",
      pause_choices: ["try_again", "replan", "stop"],
    });
    const newList = JSON.stringify({ jobs: jobsOf(2, "New job").map((j) => ({ ...j, builds_on: j.builds_on.map((b) => b + 1) })) });
    replies.push(newList, checksOf([["New check two", 2]]), held());
    expect((await post(`/v1/features/${made.id}/replan`)).status).toBe(200);
    await until(async () => requests.length, (n) => n === 3, "the held second re-plan checks call");
    expect(requests[0].system).toBe(FEATURE_REPLAN_INSTRUCTION);
    expect(requests[1].system).toBe(FEATURE_REPLAN_CHECKS_INSTRUCTION);
    const saved = await readFeature(made.id)();
    expect(saved.replan.new_jobs.map((j: any) => j.title)).toEqual(["New job 1", "New job 2"]);
    expect(saved.job_list.checks.map((c: any) => c.job)).toEqual([2]);

    const before = requests.length;
    replies.push(checksOf([["New check three", 3]]));
    restart();
    const f = await until(readFeature(made.id), (x) => x.state === "waiting_for_plan_approval", "waiting for the new list's approval");
    const after = requests.slice(before);
    expect(after.length).toBe(1);
    expect(after[0].system).toBe(FEATURE_REPLAN_CHECKS_INSTRUCTION);
    expect(after[0].messages).toBe(2);
    expect(after[0].user).toContain("New check two");
    expect(after[0].user).toContain("Write feature checks only for job 3");
    expect(after.some((r) => r.system === FEATURE_REPLAN_INSTRUCTION)).toBe(false);
    expect(f.replan.proposed.map((j: any) => j.title)).toEqual(["New job 1", "New job 2"]);
    expect(f.replan.proposed_checks.check_jobs).toEqual([2, 3]);
    featureStore.update(made.id, { state: "stopped" });
  }, 60000);

  it("M63v-AC4: a plan rejected with a note makes the plan call again and its new list replaces the saved one", async () => {
    replies.length = 0;
    requests.length = 0;
    replies.push(ENOUGH, planOf(3), checksOf([["Shout one", 1], ["Shout two", 2], ["Shout three", 3]]));
    const created = await post("/v1/features", { project: "demo", description: "Add a shout option" });
    const id = ((await created.json()) as any).id as string;
    await until(readFeature(id), (x) => x.state === "waiting_for_plan_approval", "waiting for plan approval");
    expect(count(FEATURE_PLAN_INSTRUCTION)).toBe(1);
    expect((await readFeature(id)()).job_list.jobs.length).toBe(3);

    replies.push(planOf(2), checksOf([["Other one", 1], ["Other two", 2]]));
    expect((await post(`/v1/features/${id}/plan/reject`, { note: "Make it smaller" })).status).toBe(200);
    const f = await until(readFeature(id), (x) => x.state === "waiting_for_plan_approval" && x.plan?.jobs.length === 2, "the second plan");
    expect(count(FEATURE_PLAN_INSTRUCTION)).toBe(2);
    expect(f.job_list.jobs.length).toBe(2);
    expect(f.job_list.checks.map((c: any) => c.scenario.name)).toEqual(["Other one", "Other two"]);
    featureStore.update(id, { state: "stopped" });
  }, 60000);

  it("M63v-AC3: try again at a plan pause after the checks call threw resumes the checks call from the saved job list", async () => {
    replies.length = 0;
    requests.length = 0;
    replies.push(ENOUGH, planOf(2), () => Promise.reject(new Error("the checks call broke")));
    const created = await post("/v1/features", { project: "demo", description: "Add a shout option" });
    const id = ((await created.json()) as any).id as string;
    const paused = await until(readFeature(id), (x) => x.state === "paused", "paused");
    expect(paused.pause_step).toBe("plan");
    expect(paused.job_list.jobs.length).toBe(2);
    expect(count(FEATURE_PLAN_INSTRUCTION)).toBe(1);

    replies.push(checksOf([["Shout one", 1], ["Shout two", 2]]));
    expect((await post(`/v1/features/${id}/try-again`)).status).toBe(200);
    const f = await until(readFeature(id), (x) => x.state === "waiting_for_plan_approval", "waiting for plan approval");
    expect(count(FEATURE_PLAN_INSTRUCTION)).toBe(1);
    expect(count(FEATURE_CHECKS_INSTRUCTION)).toBe(2);
    expect(f.plan.jobs.length).toBe(2);
    expect(f.plan.check_jobs).toEqual([1, 2]);
    featureStore.update(id, { state: "stopped" });
  }, 60000);
});
