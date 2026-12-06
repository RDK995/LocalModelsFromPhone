import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { FeatureStore } from "../jobs/featureStore";
import { FEATURE_CHECKS_FIXUP_INSTRUCTION, FEATURE_PLAN_INSTRUCTION } from "../jobs/featurePlan";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M63v / FR119: the checks fix-up saves valid checks after every attempt, retries clean (a new conversation asking only for the jobs
 * still missing), and try again after the fix-up pause carries on from the saved job list and checks. Scripted fake Ollama over HTTP.
 */

const base = mkdtempSync(join(tmpdir(), "feature-checks-fixup-progress-"));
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
const PLAN3 = JSON.stringify({ too_big: false, title: "Shout option", jobs: [job("Job one"), job("Job two", [1]), job("Job three", [2])] });
const checksOf = (list: Array<[string, number | undefined]>) => JSON.stringify({ feature: "Shout option", scenarios: list.map(([n, j]) => scenario(n, j)) });
/** Valid checks for jobs 1 and 2, none for job 3. */
const MISSING3 = checksOf([["A one", 1], ["A two", 2]]);
const FIX3 = checksOf([["A three", 3]]);
const FIX_JOB2 = checksOf([["Again two", 2], ["A three", 3]]);
const FIX_KEPT_NAME = checksOf([["A one", 3]]);
const ALL3 = checksOf([["All one", 1], ["All two", 2], ["All three", 3]]);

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
    featureJobs: true,
    scenarioReview: false,
    stepDefinitionReview: false,
    queueMode: "run_on_my_word",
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
/** Stops a feature that made a job, and waits until that job has let go of the model (so the next test's calls are its own). */
async function stopAndSettle(id: string, jobId: string): Promise<void> {
  await post(`/v1/features/${id}/stop`);
  const deadline = Date.now() + 15000;
  for (;;) {
    const j = (await (await get(`/v1/jobs/${jobId}`)).json()) as any;
    if (!["clarifying", "queued", "running"].includes(j.state)) break;
    if (Date.now() > deadline) throw new Error(`job stayed ${j.state}`);
    await Bun.sleep(20);
  }
  await Bun.sleep(200);
}
const end = (id: string) => featureStore.update(id, { state: "stopped" });
let folder = "";
const git = (...args: string[]) => spawnSync("git", args, { cwd: folder, encoding: "utf-8" }).stdout;

const JUNK = "this is not json";
/** Valid checks for job 1 only: jobs 2 and 3 stay without. */
const ONLY1 = checksOf([["A one", 1]]);
const FIX_JOB2_ONLY = checksOf([["B two", 2]]);
const fixUpCalls = () => chatRequests().filter((r) => r.body?.messages?.[0]?.content === FEATURE_CHECKS_FIXUP_INSTRUCTION);
const planCalls = () => chatRequests().filter((r) => r.body?.messages?.[0]?.content === FEATURE_PLAN_INSTRUCTION);
const user = (r: any): string => r.body.messages[1].content;

describe("checks fix-up progress (M63v, FR119)", () => {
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

  it("M63v-AC2: a fix-up attempt that answers one of two missing jobs saves it; attempts 2 and 3 are clean [system, user] conversations asking only for the jobs still missing", async () => {
    const before = fixUpCalls().length;
    const id = await newFeature([ENOUGH, PLAN3, ONLY1, ONLY1, ONLY1, FIX_JOB2_ONLY, JUNK, FIX3]);
    const done = await inState(id, "waiting_for_plan_approval");
    const calls = fixUpCalls().slice(before);
    expect(calls.length).toBe(3);
    expect(calls[0].body.format.properties.scenarios.maxItems).toBe(4);
    expect(user(calls[0])).toContain("jobs 2 and 3");
    const detail1 = done.checks_proposals.filter((p: any) => p.fixup)[0].detail as string;
    const detail2 = done.checks_proposals.filter((p: any) => p.fixup)[1].detail as string;
    const turnedDown = [FIX_JOB2_ONLY, JUNK];
    [1, 2].forEach((k) => {
      const msgs = calls[k].body.messages as Array<{ role: string; content: string }>;
      expect(msgs.map((m) => m.role)).toEqual(["system", "user"]);
      expect(msgs[0].content).toBe(FEATURE_CHECKS_FIXUP_INSTRUCTION);
      const all = msgs.map((m) => m.content).join("\n");
      expect(all).not.toContain("Reply again");
      expect(all).not.toContain("That answer did not fit the form");
      expect(all).not.toContain(turnedDown[k - 1]);
      expect(calls[k].body.format.properties.scenarios.maxItems).toBe(2);
      expect(user(calls[k])).toContain("Write feature checks only for job 3.");
      expect(user(calls[k])).not.toContain("jobs 2 and 3");
      expect(user(calls[k])).toContain("A one");
      expect(user(calls[k])).toContain("B two");
    });
    expect(user(calls[1]).split("\n").pop()).toBe(`The last answer was turned down: ${detail1}.`);
    expect(user(calls[2]).split("\n").pop()).toBe(`The last answer was turned down: ${detail2}.`);
    expect(done.plan.checks.scenarios.map((s: any) => s.name)).toEqual(["A one", "B two", "A three"]);
    expect(done.plan.check_jobs).toEqual([1, 2, 3]);
    expect(done.checks_fixup).toBeUndefined();
    end(id);
  });

  it("M63v-AC2: when a fix-up attempt leaves nothing missing, the plan from the kept checks waits for approval at once", async () => {
    const before = fixUpCalls().length;
    const id = await newFeature([ENOUGH, PLAN3, ONLY1, ONLY1, ONLY1, FIX_JOB2_ONLY, FIX3]);
    const done = await inState(id, "waiting_for_plan_approval");
    expect(fixUpCalls().length - before).toBe(2);
    expect(done.plan.checks.scenarios.map((s: any) => s.name)).toEqual(["A one", "B two", "A three"]);
    end(id);
  });

  it("M63v-AC3: three failed fix-up attempts pause as before, keeping the saved checks in the fix-up record and the job list", async () => {
    const id = await newFeature([ENOUGH, PLAN3, ONLY1, ONLY1, ONLY1, FIX_JOB2_ONLY, JUNK, JUNK]);
    const f = await inState(id, "paused");
    expect(f.pause_step).toBe("checks_fixup");
    expect(f.pause_choices).toEqual(["try_again", "carry_on", "stop"]);
    expect(f.pause_suggested).toBe("try_again");
    expect(f.pause_reason).toContain("checks fix-up");
    expect(f.pause_reason).toContain("job 3");
    expect(f.checks_fixup.missing).toEqual([3]);
    expect(f.checks_fixup.kept.map((k: any) => [k.scenario.name, k.job])).toEqual([["A one", 1], ["B two", 2]]);
    const stored = featureStore.get(id)!;
    expect(stored.job_list!.checks!.map((c) => [c.scenario.name, c.job])).toEqual([["A one", 1], ["B two", 2]]);
    end(id);
  });

  it("M63v-AC3: after 3 checks and 3 fix-up attempts fail, try again carries on from the saved checks with no new plan call", async () => {
    const before = planCalls().length;
    const id = await newFeature([ENOUGH, PLAN3, MISSING3, MISSING3, MISSING3, JUNK, JUNK, JUNK]);
    const paused = await inState(id, "paused");
    expect(paused.pause_step).toBe("checks_fixup");
    expect(paused.pause_choices).toEqual(["try_again", "carry_on", "stop"]);
    expect(paused.pause_suggested).toBe("try_again");
    expect(paused.checks_fixup.missing).toEqual([3]);
    await Bun.sleep(100);
    const sofar = chatRequests().length;
    replies = [FIX3];
    expect((await post(`/v1/features/${id}/try-again`)).status).toBe(200);
    const done = await inState(id, "waiting_for_plan_approval");
    await Bun.sleep(100);
    const after = chatRequests().slice(sofar);
    expect(after.length).toBe(1);
    expect(after[0].body.messages[0].content).toBe(FEATURE_CHECKS_FIXUP_INSTRUCTION);
    expect(after[0].body.messages.length).toBe(2);
    expect(after[0].body.format.properties.scenarios.maxItems).toBe(2);
    expect(user(after[0])).toContain("Write feature checks only for job 3.");
    expect(user(after[0])).toContain("A one");
    expect(user(after[0])).toContain("A two");
    expect(planCalls().length - before).toBe(1);
    expect(done.plan.checks.scenarios.map((s: any) => s.name)).toEqual(["A one", "A two", "A three"]);
    expect(done.plan.check_jobs).toEqual([1, 2, 3]);
    expect(done.plan.no_check_jobs).toBeUndefined();
    end(id);
  });

  it("M63v-AC3: carry on without it uses the saved checks", async () => {
    const id = await newFeature([ENOUGH, PLAN3, ONLY1, ONLY1, ONLY1, FIX_JOB2_ONLY, JUNK, JUNK]);
    await inState(id, "paused");
    expect((await post(`/v1/features/${id}/carry-on`)).status).toBe(200);
    const f = (await (await get(`/v1/features/${id}`)).json()) as any;
    expect(f.state).toBe("waiting_for_plan_approval");
    expect(f.plan.checks.scenarios.map((s: any) => s.name)).toEqual(["A one", "B two"]);
    expect(f.plan.no_check_jobs).toEqual([3]);
    end(id);
  });
});
