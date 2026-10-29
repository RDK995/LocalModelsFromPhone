import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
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
 * M63h / FR112: the feature model's two calls (plan, then checks) over HTTP, with a scripted fake Ollama, the real Ollama client and
 * model manager, and the job-model port on (as production runs).
 */

const base = mkdtempSync(join(tmpdir(), "feature-plan-checks-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const REVIEW = FAKE_REVIEW_MODEL;

const q = (n: number) => JSON.stringify({ enough: false, questions: [{ question: `Question ${n}?`, options: [{ label: "Yes", suggested: true }, { label: "No", suggested: false }] }] });
const ENOUGH = JSON.stringify({ enough: true });
const scenario = (name: string, jobNo: number | undefined) => ({
  name,
  ...(jobNo === undefined ? {} : { job: jobNo }),
  label: "new",
  given: [{ phrase: "the visitor {string} arrives", args: ["Ann"] }],
  when: [{ new_step: `the visitor asks for shout ${name}` }],
  then: [{ new_step: `the greeting is shouted ${name}` }],
});
const job = (title: string, builds_on: number[] = []) => ({ title, request: `Do the change called ${title}`, builds_on });
const PLAN = JSON.stringify({ too_big: false, title: "Shout option", jobs: [job("Add shout flag"), job("Use shout flag", [1])], checks: { feature: "stray", scenarios: [] } });
const PLAN2 = JSON.stringify({ too_big: false, title: "Shout option", jobs: [job("Brand new first job"), job("Brand new second job", [1]), job("Brand new third job", [2])] });
const TOO_BIG = JSON.stringify({ too_big: true, reason: "It needs eight jobs", suggested_split: ["Shout in the greeting", "Shout in the farewell"] });
const checksOf = (list: Array<[string, number | undefined]>) => JSON.stringify({ feature: "Shout option", scenarios: list.map(([n, j]) => scenario(n, j)) });
const GOOD = checksOf([["Flag exists", 1], ["Greeting shouts", 2]]);
const GOOD3 = checksOf([["A one", 1], ["A two", 2], ["A three", 3]]);
const NO_CHECK_FOR_2 = checksOf([["Only one", 1]]);
const THREE_FOR_1 = checksOf([["a", 1], ["b", 1], ["c", 1], ["d", 2]]);
const NO_JOB = checksOf([["a", 1], ["b", undefined], ["c", 2]]);
const UNKNOWN_JOB = checksOf([["a", 1], ["b", 9], ["c", 2]]);
const SAME_NAME = checksOf([["a", 1], ["a", 2]]);
const BAD_FORM = JSON.stringify({ feature: "F", scenarios: [{ name: "a", job: 1 }, scenario("b", 2)] });

let replies: string[] = [];
const fake = startFakeOllama({
  installed: [JOB],
  chatReply: () => ({ message: { role: "assistant", content: replies.shift() ?? q(99) } }),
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

const logLines: any[] = [];
const realLog = console.log;
console.log = (...args: unknown[]) => {
  try {
    const v = JSON.parse(String(args[0]));
    if (v?.event === "job_model_call") {
      logLines.push(v);
      return;
    }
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
const generations = new GenerationManager(ollama);
const server = createServer({
  ollama,
  manager: generations,
  models: new ModelManager(ollama, generations, { pollIntervalMs: 10, maxWaitMs: 5000 }),
  port: 0,
  projects: { configFile },
  jobs: {
    jobsDir: join(base, "jobs"),
    featuresDir,
    worktreesDir: join(base, "wt"),
    loadJobModel: true,
    featureQuestions: true,
    featurePlanning: true,
    jobModel: { ok: true, model: JOB, numCtx: 32768, reviewModel: REVIEW },
  },
});
afterAll(() => server.stop(true));
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });

async function waitFor(id: string, ok: (f: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 20000;
  for (;;) {
    const f = (await (await get(`/v1/features/${id}`)).json()) as any;
    if (ok(f)) return f;
    if (Date.now() > deadline) throw new Error(`feature stayed ${f.state}, wanted ${what}`);
    await Bun.sleep(20);
  }
}
const inState = (id: string, state: string) => waitFor(id, (f) => f.state === state, state);

const chatRequests = () => fake.requests.filter((r) => r.path === "/api/chat");

async function newFeature(script: string[], description = "Add a shout option to the greeting"): Promise<string> {
  replies = [...script];
  const res = await post("/v1/features", { project: "demo", description });
  expect(res.status).toBe(201);
  return ((await res.json()) as any).id;
}
const end = (id: string) => featureStore.update(id, { state: "stopped" });
let folder = "";
const git = (...args: string[]) => spawnSync("git", args, { cwd: folder, encoding: "utf-8" }).stdout;


describe("feature checks call (M63h, FR112)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    mkdirSync(join(folder, "src"), { recursive: true });
    mkdirSync(join(folder, "features", "steps"), { recursive: true });
    writeFileSync(join(folder, "src", "greet.ts"), "export function greetPerson(name: string): string {\n  return `Hello, ${name}!`;\n}\n");
    writeFileSync(join(folder, "features", "steps", "greet.steps.ts"), 'import { Given } from "@cucumber/cucumber";\nGiven("the visitor {string} arrives", (n: string) => {});\n');
    writeFileSync(join(folder, "features", "greet.feature"), 'Feature: Greeting\n  Scenario: Shout at Ann\n    Given the visitor "Ann" arrives\n');
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63h-AC1: a plan call without checks, then a checks call carrying everything, then a plan with checks naming their jobs", async () => {
    const logMark = logLines.length;
    const id = await newFeature([q(1), q(2), PLAN, GOOD]);
    await inState(id, "waiting_for_you");
    expect((await post(`/v1/features/${id}/answers`, { answer: "Yes" })).status).toBe(200);
    await waitFor(id, (x) => x.state === "waiting_for_you" && x.questions.length === 2, "second question");
    const before = chatRequests().length;
    expect((await post(`/v1/features/${id}/enough`)).status).toBe(200);
    const f = await inState(id, "waiting_for_plan_approval");
    await Bun.sleep(150);
    const reqs = chatRequests().slice(before);
    expect(reqs.length).toBe(2);
    const planBody = reqs[0].body;
    expect(planBody.format.properties.too_big).toBeDefined();
    expect(planBody.format.properties.checks).toBeUndefined();
    expect(planBody.messages[0].content).not.toContain("checks");
    const checksBody = reqs[1].body;
    expect(checksBody.model).toBe(REVIEW);
    expect(checksBody.messages[0].content).toContain("feature checks");
    expect(checksBody.messages[0].content).toContain('"job"');
    const user = checksBody.messages[1].content as string;
    expect(user).toContain("Add a shout option to the greeting");
    expect(user).toContain("Question 1?");
    expect(user).toContain("Answer: Yes");
    expect(user).toContain("src/greet.ts");
    expect(user).toContain("the visitor {string} arrives");
    expect(user).toContain("Shout at Ann");
    expect(user).toContain("The job list:");
    expect(user).toContain("1. Add shout flag: Do the change called Add shout flag (builds on: none)");
    expect(user).toContain("2. Use shout flag: Do the change called Use shout flag (builds on: 1)");
    expect(checksBody.format.properties.scenarios.items.properties.job).toBeDefined();
    expect(f.plan.jobs.length).toBe(2);
    expect(f.plan.checks.scenarios.length).toBe(2);
    expect(f.plan.check_jobs).toEqual([1, 2]);
    expect(f.plan.checks_feature.match(/^\s*Scenario:/gm)?.length).toBe(2);
    expect(f.plan.checks.scenarios[0].job).toBeUndefined();
    const lines = logLines.slice(logMark);
    expect(lines.filter((l) => l.step === "feature_plan").length).toBe(1);
    expect(lines.filter((l) => l.step === "feature_checks").length).toBe(1);
    end(id);
  });

  it("M63h-AC2: a too-big plan answer makes no checks call", async () => {
    const before = chatRequests().length;
    const id = await newFeature([ENOUGH, TOO_BIG, GOOD]);
    const f = await inState(id, "waiting_for_plan_approval");
    await Bun.sleep(200);
    expect(chatRequests().length - before).toBe(2);
    expect(f.plan.too_big).toBe(true);
    expect(f.checks_proposals ?? []).toEqual([]);
    expect((f.model_calls ?? []).filter((c: any) => c.line.step === "feature_checks").length).toBe(0);
    end(id);
  });

  it("M63h-AC3: each bad checks answer is asked again with the corrective note; a valid answer on attempt 2 is served", async () => {
    // FR119: a retry asks only for the jobs still without saved checks, so each retry answers only those. NO_JOB and
    // UNKNOWN_JOB are given here without a valid check for job 2, so a job is still missing and the retry happens.
    const NO_JOB_2_MISSING = checksOf([["a", 1], ["b", undefined]]);
    const UNKNOWN_JOB_2_MISSING = checksOf([["a", 1], ["b", 9]]);
    const only1 = checksOf([["Flag exists", 1]]);
    const only2 = checksOf([["Greeting shouts", 2]]);
    const cases: Array<[string, string, string, number[]]> = [
      [NO_CHECK_FOR_2, "job 2 has no feature check", only2, [2]],
      [THREE_FOR_1, "job 1 has 3 feature checks, more than 2", only1, [1]],
      [NO_JOB_2_MISSING, 'check "b" names no job', only2, [2]],
      [UNKNOWN_JOB_2_MISSING, 'check "b" names job 9, which is not a job in the plan (1 to 2)', only2, [2]],
      [SAME_NAME, "two feature checks have the same name", GOOD, [1, 2]],
      [BAD_FORM, "the feature checks do not fit the scenario form", only1, [1]],
    ];
    for (const [bad, words, retry, missing] of cases) {
      const before = chatRequests().length;
      const logMark = logLines.length;
      const id = await newFeature([ENOUGH, PLAN, bad, retry]);
      const f = await inState(id, "waiting_for_plan_approval");
      expect(f.plan.check_jobs).toEqual([1, 2]);
      const second = chatRequests()[before + 3].body;
      const text = second.messages.map((m: any) => m.content).join("\n");
      expect(text).toContain(words);
      expect(text).toContain("The last answer was turned down:");
      expect(text).toContain(`Write feature checks only for ${missing.length === 1 ? `job ${missing[0]}` : "jobs 1 and 2"}`);
      const lines = logLines.slice(logMark);
      expect(lines.filter((l) => l.step === "feature_plan").length).toBe(1);
      expect(lines.filter((l) => l.step === "feature_checks").map((l) => l.attempt)).toEqual([1, 2]);
      expect(f.checks_proposals.map((p: any) => p.accepted)).toEqual([false, true]);
      expect(f.checks_proposals[1].asked_jobs).toEqual(missing);
      end(id);
    }
  });

  it("M63h-AC3: three bad checks answers lead to a fix-up, and three bad fix-up answers pause the feature at the fix-up; the plan is not stored", async () => {
    // FR119: after attempt 1 saves job 1's check, attempts 2 and 3 ask only for job 2. These answers repeat a check for job 1,
    // which is refused and saves nothing, so job 2 stays missing and the fix-up runs.
    const JOB_1_AGAIN = checksOf([["Flag exists", 1]]);
    const before = chatRequests().length;
    const id = await newFeature([ENOUGH, PLAN, NO_CHECK_FOR_2, JOB_1_AGAIN, JOB_1_AGAIN, NO_CHECK_FOR_2, NO_CHECK_FOR_2, NO_CHECK_FOR_2]);
    const f = await inState(id, "paused");
    expect(f.pause_reason.startsWith("The checks fix-up (feature checks for ")).toBe(true);
    expect(f.pause_reason).toContain("did not fit the expected form 3 times");
    expect(f.pause_choices).toEqual(["try_again", "carry_on", "stop"]);
    expect(f.plan).toBeUndefined();
    await Bun.sleep(150);
    expect(chatRequests().length - before).toBe(8);
    expect(f.checks_proposals.length).toBe(6);
    expect(f.checks_proposals.slice(3).every((p: any) => p.fixup === true)).toBe(true);
    end(id);
  });

  it("M63h-AC4: rejecting a plan with a note runs both calls again and the checks call gets the new job list", async () => {
    const before = chatRequests().length;
    const id = await newFeature([ENOUGH, PLAN, GOOD, PLAN2, GOOD3]);
    await inState(id, "waiting_for_plan_approval");
    const res = await post(`/v1/features/${id}/plan/reject`, { note: "Check the shout more" });
    expect(res.status).toBe(200);
    const f = await waitFor(id, (x) => x.state === "waiting_for_plan_approval" && x.plan?.jobs?.length === 3, "second plan");
    await Bun.sleep(100);
    const reqs = chatRequests().slice(before);
    expect(reqs.length).toBe(5);
    const user = reqs[4].body.messages[1].content as string;
    expect(user).toContain("1. Brand new first job");
    expect(user).toContain("3. Brand new third job");
    expect(user).not.toContain("The job list:\n1. Add shout flag");
    expect(user).toContain("Check the shout more");
    expect(f.plan.check_jobs).toEqual([1, 2, 3]);
    end(id);
  });

  it("M63h-AC5: the record holds every checks call and every set of checks proposed, kept after a rejection", async () => {
    const JOB_2_ONLY = checksOf([["Greeting shouts", 2]]);
    const id = await newFeature([ENOUGH, PLAN, NO_CHECK_FOR_2, JOB_2_ONLY, PLAN2, GOOD3]);
    await inState(id, "waiting_for_plan_approval");
    await post(`/v1/features/${id}/plan/reject`, { note: "Change it" });
    const f = await waitFor(id, (x) => x.state === "waiting_for_plan_approval" && x.plan?.jobs?.length === 3, "second plan");
    const calls = f.model_calls.filter((c: any) => c.line.step === "feature_checks");
    expect(calls.length).toBe(3);
    expect(f.model_calls.filter((c: any) => c.line.step === "feature_plan").length).toBe(2);
    expect(f.checks_proposals.map((p: any) => [p.accepted, p.attempt])).toEqual([[false, 1], [true, 2], [true, 1]]);
    expect(f.checks_proposals[0].detail).toContain("job 2 has no feature check");
    expect(f.checks_proposals[0].jobs.length).toBe(2);
    expect(f.checks_proposals[2].jobs.length).toBe(3);
    expect(f.checks_proposals[0].answer.scenarios.length).toBe(1);
    expect(typeof f.checks_proposals[0].at).toBe("string");
    end(id);
  });
});
