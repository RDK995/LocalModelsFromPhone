import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { FeatureStore } from "../jobs/featureStore";
import { featureChecksOfJob, startFeatureJob } from "../jobs/featureJobs";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M63n / FR116: the pause after a failed checks fix-up over HTTP, with a scripted fake Ollama, the real Ollama client and model manager, and the
 * job-model port on (as production runs).
 */

const base = mkdtempSync(join(tmpdir(), "feature-checks-fixup-pause-"));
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



const BAD = FIX_JOB2;
const FAILED = [ENOUGH, PLAN3, MISSING3, MISSING3, MISSING3, BAD, BAD, BAD];
const REASON_PART = 'check "Again two" names job 2, which is not one of the jobs asked for (3).';

describe("checks fix-up pause (M63n, FR116)", () => {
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

  it("M63n-AC3: a failed fix-up pauses naming the step and why, offering try again (suggested), carry on without it and stop", async () => {
    const id = await newFeature(FAILED);
    const f = await inState(id, "paused");
    expect(f.pause_reason).toContain("checks fix-up");
    expect(f.pause_reason).toContain("job 3");
    expect(f.pause_reason).toContain(REASON_PART);
    expect(f.pause_step).toBe("checks_fixup");
    expect(f.pause_choices).toEqual(["try_again", "carry_on", "stop"]);
    expect(f.pause_suggested).toBe("try_again");
    end(id);
  });

  it("M63n-AC3: try again re-runs only the fix-up with 3 fresh attempts; a second failure pauses again with the same choices; a third round is served on its 3rd attempt", async () => {
    const id = await newFeature(FAILED);
    await inState(id, "paused");
    await Bun.sleep(100);
    const before = chatRequests().length;
    replies = [BAD, BAD, BAD, BAD, BAD, FIX3];
    const res = await post(`/v1/features/${id}/try-again`);
    expect(res.status).toBe(200);
    const moving = (await res.json()) as any;
    expect(moving.state).toBe("planning");
    expect(moving.pause_reason).toBeUndefined();
    expect(moving.pause_choices).toBeUndefined();
    expect(moving.pause_step).toBeUndefined();
    expect(moving.pause_suggested).toBeUndefined();
    const again = await inState(id, "paused");
    expect(again.pause_step).toBe("checks_fixup");
    expect(again.pause_choices).toEqual(["try_again", "carry_on", "stop"]);
    expect(again.pause_suggested).toBe("try_again");
    expect(again.pause_decisions.map((d: any) => [d.step, d.choice])).toEqual([["checks_fixup", "try_again"]]);
    await Bun.sleep(100);
    expect(chatRequests().length - before).toBe(3);
    const second = await post(`/v1/features/${id}/try-again`);
    expect(second.status).toBe(200);
    const done = await inState(id, "waiting_for_plan_approval");
    await Bun.sleep(100);
    // 3 fresh attempts each time: 2 bad then the good one; the plan call and the full checks call are not made again.
    expect(chatRequests().length - before).toBe(3 + 3);
    expect(done.plan.check_jobs).toEqual([1, 2, 3]);
    expect(done.plan.checks.scenarios.map((s: any) => s.name)).toEqual(["A one", "A two", "A three"]);
    expect(done.plan.no_check_jobs).toBeUndefined();
    expect(done.checks_fixup).toBeUndefined();
    expect(done.pause_decisions.map((d: any) => d.choice)).toEqual(["try_again", "try_again"]);
    expect(done.checks_proposals.filter((p: any) => p.fixup).length).toBe(3 + 3 + 3);
    expect(done.checks_proposals.filter((p: any) => !p.fixup).length).toBe(3);
    end(id);
  });

  it("M63n-AC4: featureChecksOfJob is empty for a job in no_check_jobs, even if the plan holds checks naming it", () => {
    const plan: any = {
      too_big: false,
      title: "t",
      jobs: [],
      checks: { feature: "f", scenarios: [{ name: "x" }, { name: "y" }] },
      checks_feature: "",
      checks_text: "",
      check_jobs: [1, 3],
      no_check_jobs: [3],
    };
    expect(featureChecksOfJob(plan, 1).map((s) => s.name)).toEqual(["x"]);
    expect(featureChecksOfJob(plan, 3)).toEqual([]);
  });

  it("M63n-AC4: carry on is refused when the feature is not paused at the fix-up", async () => {
    const id = await newFeature([ENOUGH, PLAN3, ALL3]);
    await inState(id, "waiting_for_plan_approval");
    const res = await post(`/v1/features/${id}/carry-on`);
    expect(res.status).toBe(409);
    expect(((await res.json()) as any).error).toBe("nothing_to_carry_on");
    expect((await post("/v1/features/nope/carry-on")).status).toBe(404);
    end(id);
  });

  it("M63n-AC4: stop from the fix-up pause stops the feature and records a stop decision", async () => {
    const id = await newFeature(FAILED);
    await inState(id, "paused");
    const res = await post(`/v1/features/${id}/stop`);
    expect(res.status).toBe(200);
    const f = (await (await get(`/v1/features/${id}`)).json()) as any;
    expect(f.state).toBe("stopped");
    expect(f.pause_decisions.map((d: any) => [d.step, d.choice])).toEqual([["checks_fixup", "stop"]]);
    expect(f.pause_decisions[0].reason).toContain("checks fix-up");
  });

  it("M63n-AC4: carry on without it lets job 3 go ahead with no check; the plan marks it; FR113 is not applied to it; every call and choice is on the record", async () => {
    const id = await newFeature(FAILED);
    await inState(id, "paused");
    replies = [BAD, BAD, BAD];
    expect((await post(`/v1/features/${id}/try-again`)).status).toBe(200);
    await inState(id, "paused");
    const res = await post(`/v1/features/${id}/carry-on`);
    expect(res.status).toBe(200);
    const f = (await (await get(`/v1/features/${id}`)).json()) as any;
    expect(f.state).toBe("waiting_for_plan_approval");
    expect(f.plan.no_check_jobs).toEqual([3]);
    expect(f.plan.checks.scenarios.map((s: any) => s.name)).toEqual(["A one", "A two"]);
    expect(f.plan.check_jobs).toEqual([1, 2]);
    expect(f.plan.checks_feature.match(/^\s*Scenario:/gm)?.length).toBe(2);
    expect(f.checks_fixup).toBeUndefined();
    expect(f.pause_reason).toBeUndefined();
    expect(f.pause_choices).toBeUndefined();
    expect(f.pause_step).toBeUndefined();
    expect(f.pause_suggested).toBeUndefined();
    expect(f.pause_decisions.map((d: any) => [d.step, d.choice])).toEqual([["checks_fixup", "try_again"], ["checks_fixup", "carry_on"]]);
    expect(f.pause_decisions[0].reason).toContain("checks fix-up");
    expect(f.pause_decisions[1].reason).toContain("checks fix-up");
    expect(typeof f.pause_decisions[0].at).toBe("string");
    expect(f.checks_proposals.filter((p: any) => p.fixup).length).toBe(6);
    expect(f.checks_proposals.filter((p: any) => p.fixup).every((p: any) => p.fixup_jobs.length === 1 && p.fixup_jobs[0] === 3)).toBe(true);

    // approve it: job 1 is made with its checks; job 3 would be made with none (FR113 not applied to it)
    replies = [];
    const approved = await post(`/v1/features/${id}/plan/approve`);
    expect(approved.status).toBe(200);
    const running = (await approved.json()) as any;
    const job1 = (await (await get(`/v1/jobs/${running.jobs[0].id}`)).json()) as any;
    expect(job1.feature_checks.map((s: any) => s.name)).toEqual(["A one"]);
    const stored = featureStore.get(id)!;
    expect(featureChecksOfJob(stored.plan as any, 1).map((s) => s.name)).toEqual(["A one"]);
    expect(featureChecksOfJob(stored.plan as any, 3)).toEqual([]);
    await stopAndSettle(id, running.jobs[0].id);
    const links: any[] = [];
    startFeatureJob(
      { store: featureStore, createJob: (_p, _r, link) => (links.push(link), { id: "fake-job" } as any) },
      id,
      3,
    );
    expect(links[0].index).toBe(3);
    expect(links[0].checks).toBeUndefined();
    end(id);
  }, 60000);

  it("M63n-AC4: when every job was missing, carry on gives a plan with no checks and no_check_jobs [1,2,3] that can still be approved", async () => {
    const junk = "this is not json";
    const id = await newFeature([ENOUGH, PLAN3, junk, junk, junk, junk, junk, junk]);
    const paused = await inState(id, "paused");
    expect(paused.checks_fixup.missing).toEqual([1, 2, 3]);
    expect(paused.pause_choices).toEqual(["try_again", "carry_on", "stop"]);
    expect((await post(`/v1/features/${id}/carry-on`)).status).toBe(200);
    const f = (await (await get(`/v1/features/${id}`)).json()) as any;
    expect(f.state).toBe("waiting_for_plan_approval");
    expect(f.plan.no_check_jobs).toEqual([1, 2, 3]);
    expect(f.plan.checks.scenarios).toEqual([]);
    expect(f.plan.check_jobs).toEqual([]);
    replies = [];
    const approved = await post(`/v1/features/${id}/plan/approve`);
    expect(approved.status).toBe(200);
    const running = (await approved.json()) as any;
    expect(running.state).toBe("running");
    const job1 = (await (await get(`/v1/jobs/${running.jobs[0].id}`)).json()) as any;
    expect(job1.feature_checks).toBeUndefined();
    await stopAndSettle(id, running.jobs[0].id);
  }, 60000);
});
