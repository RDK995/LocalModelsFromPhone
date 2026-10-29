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
 * M63n / FR116: the checks fix-up over HTTP, with a scripted fake Ollama, the real Ollama client and model manager, and the
 * job-model port on (as production runs).
 */

const base = mkdtempSync(join(tmpdir(), "feature-checks-fixup-"));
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



describe("checks fix-up (M63n, FR116)", () => {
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

  it("M63n-AC1: three answers missing job 3 lead to one fix-up for job 3 only, with the job list and kept checks; success reaches plan approval", async () => {
    const before = chatRequests().length;
    const logMark = logLines.length;
    const id = await newFeature([ENOUGH, PLAN3, MISSING3, MISSING3, MISSING3, FIX3]);
    const f = await inState(id, "waiting_for_plan_approval");
    await Bun.sleep(150);
    const reqs = chatRequests().slice(before);
    expect(reqs.length).toBe(6);
    expect(logLines.slice(logMark).filter((l) => l.step === "feature_checks").length).toBe(4);
    const fix = reqs[5].body;
    const text = fix.messages.map((m: any) => m.content).join("\n");
    expect(fix.messages[0].content).toContain("ONLY");
    const user = fix.messages[1].content as string;
    expect(user).toContain("1. Job one: Do the change called Job one (builds on: none)");
    expect(user).toContain("2. Job two: Do the change called Job two (builds on: 1)");
    expect(user).toContain("3. Job three: Do the change called Job three (builds on: 2)");
    expect(user).toContain("A one");
    expect(user).toContain("A two");
    expect(user).toContain("Write feature checks only for job 3.");
    expect(text).not.toContain("only for jobs");
    expect(f.plan.checks.scenarios.map((s: any) => s.name)).toEqual(["A one", "A two", "A three"]);
    expect(f.plan.check_jobs).toEqual([1, 2, 3]);
    expect(f.plan.checks_feature.match(/^\s*Scenario:/gm)?.length).toBe(3);
    expect(f.plan.title).toBe("Shout option");
    expect(f.checks_fixup).toBeUndefined();
    expect(f.checks_proposals.length).toBe(4);
    expect(f.checks_proposals.filter((p: any) => p.fixup === undefined).length).toBe(3);
    const fixEntries = f.checks_proposals.filter((p: any) => p.fixup === true);
    expect(fixEntries.length).toBe(1);
    expect(fixEntries[0].fixup_jobs).toEqual([3]);
    expect(fixEntries[0].accepted).toBe(true);
    end(id);
  });

  it("M63n-AC1: a fix-up answer checking a job not asked for, or reusing a kept name, is refused and asked again; a valid second attempt is served", async () => {
    const cases: Array<[string, string]> = [
      [FIX_JOB2, "which is not one of the jobs asked for (3)"],
      [FIX_KEPT_NAME, "two feature checks have the same name"],
    ];
    for (const [bad, words] of cases) {
      const before = chatRequests().length;
      const id = await newFeature([ENOUGH, PLAN3, MISSING3, MISSING3, MISSING3, bad, FIX3]);
      const f = await inState(id, "waiting_for_plan_approval");
      const second = chatRequests()[before + 6].body;
      const text = second.messages.map((m: any) => m.content).join("\n");
      expect(text).toContain(words);
      expect(text).toContain("That answer did not fit the form");
      expect(f.plan.check_jobs).toEqual([1, 2, 3]);
      expect(f.checks_proposals.filter((p: any) => p.fixup).map((p: any) => p.accepted)).toEqual([false, true]);
      end(id);
    }
  });

  it("M63n-AC1: three bad fix-up answers pause the feature with a plain reason; no plan is stored; the fix-up stays on the record", async () => {
    const before = chatRequests().length;
    const id = await newFeature([ENOUGH, PLAN3, MISSING3, MISSING3, MISSING3, FIX_JOB2, FIX_JOB2, FIX_JOB2, FIX3]);
    const f = await inState(id, "paused");
    expect(f.pause_reason).toBe(
      'The checks fix-up (feature checks for job 3) did not fit the expected form 3 times: check "Again two" names job 2, which is not one of the jobs asked for (3).',
    );
    expect(f.plan).toBeUndefined();
    expect(f.checks_fixup.missing).toEqual([3]);
    expect(f.checks_fixup.kept.map((k: any) => [k.scenario.name, k.job])).toEqual([["A one", 1], ["A two", 2]]);
    await Bun.sleep(150);
    expect(chatRequests().length - before).toBe(8);
    expect(f.checks_proposals.filter((p: any) => p.fixup).length).toBe(3);
    end(id);
  });

  it("M63n-AC2: when no checks answer was in the right overall form the fix-up asks for every job", async () => {
    const before = chatRequests().length;
    const id = await newFeature([ENOUGH, PLAN3, "this is not json", "{}", '{"scenarios": "x"}', ALL3]);
    const f = await inState(id, "waiting_for_plan_approval");
    const user = chatRequests()[before + 5].body.messages[1].content as string;
    expect(user).toContain("Write feature checks only for jobs 1, 2 and 3.");
    expect(user).toContain("3. Job three");
    expect(user).not.toContain("Check of job");
    expect(f.plan.checks.scenarios.map((s: any) => s.name)).toEqual(["All one", "All two", "All three"]);
    expect(f.plan.check_jobs).toEqual([1, 2, 3]);
    expect(f.checks_fixup).toBeUndefined();
    expect(f.checks_proposals.filter((p: any) => p.fixup)[0].fixup_jobs).toEqual([1, 2, 3]);
    end(id);
  });

  it("M63n-AC1: when every job had valid checks but the answer was refused for another reason, the plan is stored with no fix-up call", async () => {
    const before = chatRequests().length;
    const extra = checksOf([["A one", 1], ["A two", 2], ["A three", 3], ["Stray", 9]]);
    const id = await newFeature([ENOUGH, PLAN3, extra, extra, extra, ALL3]);
    const f = await inState(id, "waiting_for_plan_approval");
    await Bun.sleep(150);
    // FR119: the first answer saves all three jobs' checks, so nothing is left to ask: the questions call, the plan call and one checks call.
    expect(chatRequests().length - before).toBe(3);
    expect(f.plan.checks.scenarios.map((s: any) => s.name)).toEqual(["A one", "A two", "A three"]);
    expect(f.plan.check_jobs).toEqual([1, 2, 3]);
    expect(f.checks_fixup).toBeUndefined();
    end(id);
  });
});
