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
 * M55 / FR103-FR104: plan approval and rejection over HTTP, with a scripted fake Ollama, the real Ollama client and
 * model manager, and the job-model port on (as production runs).
 */

const base = mkdtempSync(join(tmpdir(), "feature-plan-approval-"));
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
    if (Date.now() > deadline) throw new Error(`feature stayed ${f.state} ${f.pause_reason}, wanted ${what}`);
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


const setupProject = async () => {
  writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
  await createProject(configFile, { name: "demo", language: "typescript" });
  folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
  mkdirSync(join(folder, "src"), { recursive: true });
  writeFileSync(join(folder, "src", "greet.ts"), "export function greetPerson(name: string): string {\n  return `Hello, ${name}!`;\n}\n");
  mkdirSync(join(folder, "features", "steps"), { recursive: true });
  writeFileSync(join(folder, "features", "steps", "greet.steps.ts"), 'import { Given } from "@cucumber/cucumber";\nGiven("the visitor {string} arrives", (n: string) => {});\n');
  writeFileSync(join(folder, "features", "greet.feature"), 'Feature: Greeting\n  Scenario: Shout at Ann\n    Given the visitor "Ann" arrives\n');
  if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
  spawnSync("git", ["add", "-A"], { cwd: folder });
  spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
};
const waiting = async (script: string[]): Promise<string> => {
  const id = await newFeature([ENOUGH, ...script]);
  await inState(id, "waiting_for_plan_approval");
  return id;
};
// the plan call is the second-to-last request: the checks call (FR112) follows it
const lastBody = () => chatRequests()[chatRequests().length - 2].body;

describe("plan approval (M55, FR103, FR104)", () => {
  it("setup: a ready project that is a git repo", setupProject, 180000);

  it("M55-AC3: a too-big answer cannot be approved; rejecting with a note plans again with the note", async () => {
    const id = await waiting([TOO_BIG, ...planAndChecks(PLAN)]);
    const branchesBefore = git("branch", "--list");
    const res = await post(`/v1/features/${id}/plan/approve`);
    expect(res.status).toBe(409);
    const refused = (await res.json()) as any;
    expect(refused.error).toBe("plan_too_big");
    expect(refused.message).toContain("too big");
    expect(git("branch", "--list")).toBe(branchesBefore);
    expect(((await (await get(`/v1/features/${id}`)).json()) as any).state).toBe("waiting_for_plan_approval");

    const before = chatRequests().length;
    const rej = await post(`/v1/features/${id}/plan/reject`, { note: "  Split it into the greeting only  " });
    expect(rej.status).toBe(200);
    const f = await waitFor(id, (x) => x.state === "waiting_for_plan_approval" && x.plan && !x.plan.too_big, "new plan");
    expect(chatRequests().length - before).toBe(2);
    expect(lastBody().messages[1].content).toContain("Split it into the greeting only");
    expect(lastBody().messages[1].content).toContain("It needs eight jobs");
    expect(f.plan.jobs.length).toBe(2);
    expect(f.plan_rejections.length).toBe(1);
    expect(f.plan_rejections[0].note).toBe("Split it into the greeting only");
    expect(f.plan_rejections[0].plan.too_big).toBe(true);
    end(id);
  }, 60000);

  it("M55-AC4: three rejections end the feature as not agreed and free the project", async () => {
    const id = await waiting([...planAndChecks(PLAN), ...planAndChecks(PLAN), ...planAndChecks(PLAN)]);
    for (const note of ["First note", "Second note"]) {
      expect((await post(`/v1/features/${id}/plan/reject`, { note })).status).toBe(200);
      await waitFor(id, (x) => x.state === "waiting_for_plan_approval" && x.plan_rejections.length === (note === "First note" ? 1 : 2), "next plan");
    }
    const sent = lastBody().messages[1].content as string;
    expect(sent).toContain("First note");
    expect(sent).toContain("Second note");
    expect(sent).toContain("Job 1");
    expect(sent).toContain("Job 2");
    const held = await post("/v1/features", { project: "demo", description: "Another" });
    expect(held.status).toBe(409);
    expect(((await held.json()) as any).message).toContain("feature underway");

    const before = chatRequests().length;
    const last = await post(`/v1/features/${id}/plan/reject`, { note: "Third note" });
    expect(last.status).toBe(200);
    expect(((await last.json()) as any).state).toBe("not_agreed");
    await Bun.sleep(200);
    expect(chatRequests().length).toBe(before);
    const f = (await (await get(`/v1/features/${id}`)).json()) as any;
    expect(f.state).toBe("not_agreed");
    expect(f.plan_rejections.length).toBe(3);

    const job = await post("/v1/jobs", { project: "demo", request: "Add a thing" });
    expect(await job.text()).not.toContain("feature underway");
    const feature = await post("/v1/features", { project: "demo", description: "A new feature" });
    expect(feature.status).toBe(201);
    const newId = ((await feature.json()) as any).id;
    await inState(newId, "waiting_for_you");
    end(newId);
    // let the single job's model calls finish so they cannot eat the next test's scripted replies
    for (let last = -1; last !== chatRequests().length; ) {
      last = chatRequests().length;
      await Bun.sleep(600);
    }
  }, 60000);

  it("M55-AC5: approval makes the branch at HEAD without touching the owner's folder", async () => {
    const id = await waiting([...planAndChecks(PLAN)]);
    const file = join(folder, "src", "greet.ts");
    const committed = readFileSync(file, "utf-8");
    writeFileSync(file, committed + "// uncommitted edit\n");
    writeFileSync(join(folder, "notes-untracked.txt"), "scratch\n");
    const snap = () => ({ head: git("rev-parse", "HEAD"), branches: git("branch", "--list"), current: git("branch", "--show-current"), status: git("status", "--porcelain"), file: readFileSync(file, "utf-8") });
    const before = snap();
    expect(before.branches).not.toContain("ken-code/feature-");
    expect(before.status).toContain("notes-untracked.txt");

    const res = await post(`/v1/features/${id}/plan/approve`);
    expect(res.status).toBe(200);
    const f = (await res.json()) as any;
    const branch = `ken-code/feature-${id}`;
    expect(f.state).toBe("running");
    expect(f.branch).toBe(branch);
    expect(f.base_commit).toBe(before.head.trim());
    expect(git("rev-parse", branch)).toBe(before.head);
    expect(git("show", `${branch}:src/greet.ts`)).toBe(committed);
    expect(git("ls-tree", "-r", "--name-only", branch)).not.toContain("notes-untracked.txt");
    expect(git("branch", "--list")).toContain(branch);
    const after = snap();
    expect(after.head).toBe(before.head);
    expect(after.current).toBe(before.current);
    expect(after.status).toBe(before.status);
    expect(after.file).toBe(before.file);
    expect(((await (await get(`/v1/features/${id}`)).json()) as any).branch).toBe(branch);
    end(id);
  }, 60000);

  it("a branch that cannot be made pauses the feature in words", async () => {
    const id = await waiting([...planAndChecks(PLAN)]);
    spawnSync("git", ["branch", `ken-code/feature-${id}`], { cwd: folder });
    const res = await post(`/v1/features/${id}/plan/approve`);
    expect(res.status).toBe(409);
    const body = (await res.json()) as any;
    expect(body.message).toContain("could not be made");
    const f = (await (await get(`/v1/features/${id}`)).json()) as any;
    expect(f.state).toBe("paused");
    expect(f.pause_reason).toBe(body.message);
    end(id);
  }, 60000);

  it("refusals: unknown id 404, wrong state 409, empty note 400", async () => {
    for (const path of ["plan/approve", "plan/reject"]) {
      expect((await post(`/v1/features/no-such-id/${path}`, { note: "x" })).status).toBe(404);
    }
    replies = [q(1)];
    const created = await post("/v1/features", { project: "demo", description: "Asking one" });
    const id = ((await created.json()) as any).id;
    await inState(id, "waiting_for_you");
    expect((await post(`/v1/features/${id}/plan/approve`)).status).toBe(409);
    expect((await post(`/v1/features/${id}/plan/reject`, { note: "x" })).status).toBe(409);
    end(id);
    const w = await waiting([...planAndChecks(PLAN)]);
    for (const note of ["", "   ", undefined]) {
      expect((await post(`/v1/features/${w}/plan/reject`, { note })).status).toBe(400);
    }
    expect((await post(`/v1/features/${w}/plan/reject`)).status).toBe(400);
    expect(((await (await get(`/v1/features/${w}`)).json()) as any).state).toBe("waiting_for_plan_approval");
    end(w);
  }, 60000);
});
