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
 * M55 / FR103: the feature model's planning call over HTTP, with a scripted fake Ollama, the real Ollama client and
 * model manager, and the job-model port on (as production runs).
 */

const base = mkdtempSync(join(tmpdir(), "feature-plan-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const REVIEW = FAKE_REVIEW_MODEL;

const ENOUGH = JSON.stringify({ enough: true });
const q = (n: number) => JSON.stringify({ enough: false, questions: [{ question: `Question ${n}?`, options: [{ label: "Yes", suggested: true }, { label: "No", suggested: false }] }] });
const scenario = (name: string) => ({
  name,
  label: "new",
  given: [{ phrase: "the visitor {string} arrives", args: ["Ann"] }],
  when: [{ new_step: "the visitor asks for a shout" }],
  then: [{ new_step: "the greeting is in capital letters" }],
});
const job = (n: number, builds_on: number[] = []) => ({ title: `Job ${n}`, request: `Do the change number ${n}`, builds_on });
const planObj = (over: Record<string, unknown> = {}) => ({
  too_big: false,
  title: "Shout option",
  jobs: [job(1), job(2, [1])],
  checks: { feature: "Shout option", scenarios: [scenario("Shout at Ann"), scenario("Shout at Bob")] },
  ...over,
});
const PLAN = JSON.stringify(planObj());
const SEVEN = JSON.stringify(planObj({ jobs: Array.from({ length: 7 }, (_, i) => job(i + 1)) }));
const LATER = JSON.stringify(planObj({ jobs: [job(1), job(2, [3]), job(3)] }));
const UNKNOWN = JSON.stringify(planObj({ jobs: [job(1), job(2, [9])] }));
const TOO_BIG = JSON.stringify({ too_big: true, reason: "It needs eight jobs", suggested_split: ["Shout in the greeting", "Shout in the farewell"] });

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

describe("feature planning (M55, FR103)", () => {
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

  it("M55-AC1: after 'That's enough' one planning call is made; a valid plan is served and the project folder is untouched", async () => {
    const statusBefore = git("status", "--porcelain");
    const headBefore = git("rev-parse", "HEAD");
    const logMark = logLines.length;
    const id = await newFeature([q(1), q(2), ...planAndChecks(PLAN), q(98)]);
    await inState(id, "waiting_for_you");
    expect((await post(`/v1/features/${id}/answers`, { answer: "Yes" })).status).toBe(200);
    await waitFor(id, (x) => x.state === "waiting_for_you" && x.questions.length === 2, "second question");
    const before = chatRequests().length;
    expect((await post(`/v1/features/${id}/enough`)).status).toBe(200);
    const f = await inState(id, "waiting_for_plan_approval");
    await Bun.sleep(200);
    expect(chatRequests().length - before).toBe(2);
    const body = chatRequests()[chatRequests().length - 2].body;
    expect(body).toMatchObject({ model: REVIEW, think: true });
    expect(body.options.num_ctx).toBe(32768);
    expect(body.format.properties.too_big).toBeDefined();
    expect(body.messages[0].role).toBe("system");
    expect(body.messages[0].content).toContain("one or two files");
    expect(body.messages[0].content).toContain("3-4 jobs");
    expect(body.messages[0].content).toContain("more than 6");
    expect(body.messages[0].content).toContain("too big");
    expect(body.messages[1].content).toContain("Question 1?");
    expect(body.messages[1].content).toContain("Answer: Yes");
    expect(body.messages[1].content).toContain("src/greet.ts");

    const lines = logLines.slice(logMark).filter((l) => l.step === "feature_plan");
    expect(lines.length).toBe(1);
    expect(lines[0]).toMatchObject({ model: REVIEW, think: true, attempt: 1, outcome: "ok" });

    expect(f.title).toBe("Shout option");
    expect(f.plan.too_big).toBe(false);
    expect(f.plan.jobs).toEqual([job(1), job(2, [1])]);
    expect(f.plan.checks_feature.startsWith("Feature:")).toBe(true);
    expect(f.plan.checks_feature.match(/^\s*Scenario:/gm)?.length).toBe(2);
    expect(f.plan.checks_feature).toMatch(/Given /);
    expect(f.plan.checks_feature).toMatch(/When /);
    expect(f.plan.checks_feature).toMatch(/Then /);
    const listed = (await (await get("/v1/features")).json()) as any;
    expect(listed.features.find((x: any) => x.id === id).plan.jobs.length).toBe(2);

    expect(git("status", "--porcelain")).toBe(statusBefore);
    expect(git("rev-parse", "HEAD")).toBe(headBefore);
    end(id);
  });

  it("M55-AC1: after the model's enough reply exactly one planning call follows", async () => {
    const before = chatRequests().length;
    const logMark = logLines.length;
    const id = await newFeature([ENOUGH, ...planAndChecks(PLAN), q(98)]);
    const f = await inState(id, "waiting_for_plan_approval");
    await Bun.sleep(200);
    expect(chatRequests().length - before).toBe(3);
    expect(f.plan.jobs.length).toBe(2);
    expect(logLines.slice(logMark).filter((l) => l.step === "feature_plan").length).toBe(1);
    end(id);
  });

  it("M55-AC1: after the 8th answer one planning call follows", async () => {
    const before = chatRequests().length;
    const id = await newFeature([...Array.from({ length: 3 }, (_, n) => q(n + 1)), ...planAndChecks(PLAN)]);
    for (let n = 1; n <= 3; n++) {
      await waitFor(id, (x) => x.state === "waiting_for_you" && x.questions.length === n, `question ${n}`);
      expect((await post(`/v1/features/${id}/answers`, { answer: "Yes" })).status).toBe(200);
    }
    await inState(id, "waiting_for_plan_approval");
    expect(chatRequests().length - before).toBe(5);
    end(id);
  });

  it("M55-AC2: each bad plan is asked again with the corrective note; a valid answer on attempt 2 or 3 is served", async () => {
    const cases: Array<[string, string, string]> = [
      [SEVEN, "there are 7 jobs, more than 6", "7 jobs"],
      [LATER, "job 2 builds on job 3, which is not an earlier job", "later"],
      [UNKNOWN, "job 2 builds on job 9", "unknown"],
    ];
    for (const [badReply, words] of cases) {
      const logMark = logLines.length;
      const before = chatRequests().length;
      const id = await newFeature([ENOUGH, badReply, ...planAndChecks(PLAN)]);
      const f = await inState(id, "waiting_for_plan_approval");
      expect(f.plan.jobs.length).toBe(2);
      const second = chatRequests()[before + 2].body;
      expect(second.messages.map((m: any) => m.content).join("\n")).toContain(words);
      expect(logLines.slice(logMark).filter((l) => l.step === "feature_plan").map((l) => l.attempt)).toEqual([1, 2]);
      end(id);
    }
    const logMark = logLines.length;
    const id = await newFeature([ENOUGH, SEVEN, "not json", ...planAndChecks(PLAN)]);
    await inState(id, "waiting_for_plan_approval");
    expect(logLines.slice(logMark).filter((l) => l.step === "feature_plan").map((l) => l.attempt)).toEqual([1, 2, 3]);
    end(id);
  });

  it("M55-AC2: three bad plans pause the feature with the problem in words", async () => {
    const before = chatRequests().length;
    const id = await newFeature([ENOUGH, SEVEN, LATER, UNKNOWN, PLAN]);
    const f = await inState(id, "paused");
    expect(f.pause_reason).toContain("3 times");
    expect(f.pause_reason).toContain("job 2 builds on job 9");
    expect(f.plan).toBeUndefined();
    await Bun.sleep(150);
    expect(chatRequests().length - before).toBe(4);
    end(id);
  });

  it("M55-AC3: a too-big answer is served with its reason and split", async () => {
    const id = await newFeature([ENOUGH, TOO_BIG]);
    const f = await inState(id, "waiting_for_plan_approval");
    expect(f.plan).toEqual({ too_big: true, reason: "It needs eight jobs", suggested_split: ["Shout in the greeting", "Shout in the farewell"] });
    expect(f.title).toBe("Add a shout option to the greeting");
    end(id);
  });
});
