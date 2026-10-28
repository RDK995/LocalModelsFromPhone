import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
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

/**
 * M58-T2 / FR105: just before each feature job is made the feature model rewrites the planned request (with a handoff note and the
 * code map of the feature branch); three bad replies fall back to the planned request. A scripted fake Ollama, the starter-kit project.
 */

const base = mkdtempSync(join(tmpdir(), "feature-rewrite-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const scenarioN = (n: number) => ({
  name: "Shout at Ann",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: `the loud greeting number ${n} reads "HELLO, ANN!"` }],
});
const scenariosN = (n: number) => JSON.stringify({ feature: "Greeting", scenarios: [scenarioN(n)] });
const stepsN = (n: number) =>
  JSON.stringify({
    files: [
      {
        path: `features/steps/shout${n}.steps.ts`,
        content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the loud greeting number ${n} reads {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
      },
    ],
  });
const goodTask = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] };
const GOOD_PLAN = JSON.stringify({ tasks: [goodTask] });
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const FIX = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const FINISH = JSON.stringify({ action: "finish", summary: "done" });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
const featureCheck = (name: string) => ({
  name,
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: "the greeting is in capital letters" }],
});
const planOf = (jobs: number) =>
  JSON.stringify({
    too_big: false,
    title: "Shout option",
    jobs: Array.from({ length: jobs }, (_, i) => ({ title: `Job ${i + 1}`, request: `Do the change number ${i + 1}`, builds_on: i === 0 ? [] : [i] })),
    checks: { feature: "Shout option", scenarios: [featureCheck("Shout at Ann"), featureCheck("Shout at Bob")] },
  });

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
  },
});
afterAll(() => server.stop(true));
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });
async function waitFor(path: string, ok: (v: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 60000;
  for (;;) {
    const v = (await (await get(path)).json()) as any;
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`stayed ${v.state}/${v.stage} ${v.pause_reason ?? ""} ${JSON.stringify(v.stuck ?? v.events?.slice(-3))}, wanted ${what}`);
    await Bun.sleep(20);
  }
}
let folder = "";
const git = (...args: string[]) => spawnSync("git", args, { cwd: folder, encoding: "utf-8" }).stdout.trim();
const settled = (j: any) => !["running", "queued", "clarifying"].includes(j.state);


const REWRITE_MARK = "Rewrite the planned job request";
const rewriteReply = (text: string) => JSON.stringify({ request: text });
const chats = () => fake.requests.filter((r) => r.path === "/api/chat");
const rewriteCalls = () => chats().filter((r) => String(r.body?.messages?.[0]?.content).includes(REWRITE_MARK));
const text = (r: { body: any }) => (r.body.messages as Array<{ content: string }>).map((m) => m.content).join("\n");

async function featureAtPlanApproval(jobs: number): Promise<string> {
  replies = [ENOUGH, ...planAndChecks(planOf(jobs))];
  const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
  expect(made.status).toBe(201);
  const id = ((await made.json()) as any).id as string;
  await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  return id;
}

describe("a feature job's request is rewritten before it is made (M58-T2, FR105)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M58-AC3: job 1 is made after one feature_rewrite call; its record and its questions call use the rewritten request", async () => {
    const id = await featureAtPlanApproval(2);
    const before = rewriteCalls().length;
    const REWRITTEN = "Make greet() able to shout, keeping the plain greeting as it is";
    replies = [rewriteReply(REWRITTEN), NO_QUESTIONS, scenariosN(1)];
    const res = await post(`/v1/features/${id}/plan/approve`);
    expect(res.status).toBe(200);
    const answer = (await res.json()) as any;
    expect(answer.state).toBe("running");
    expect(answer.progress).toBe("job 1 of 2");
    const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
    const jobId = f.jobs[0].id as string;
    const job = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you", "waiting_for_you");

    const calls = rewriteCalls().slice(before);
    expect(calls.length).toBe(1);
    const sent = text(calls[0]);
    expect(sent).toContain("Add a shout option"); // the feature's description (handoff note)
    expect(sent).toContain("Job 1"); // a plan job title (handoff note)
    expect(sent).toContain("greet"); // a name from the starter kit's code map
    expect(sent).toContain("Do the change number 1"); // the planned request
    expect(calls[0].body.format).toEqual({ type: "object", properties: { request: { type: "string" } }, required: ["request"] });

    expect(job.request).toBe(REWRITTEN);
    expect(job.planned_request).toBe("Do the change number 1");
    expect(job.request_rewrite).toEqual({ outcome: "rewritten" });
    expect(typeof job.handoff_note).toBe("string");
    expect(job.handoff_note).toContain("Add a shout option");
    expect(job.events.some((e: any) => e.kind === "request_rewritten")).toBe(true);

    const all = chats();
    const at = all.indexOf(calls[0]);
    const questions = all[at + 1];
    expect(text(questions)).toContain(REWRITTEN);
    expect(text(questions)).not.toContain("Do the change number 1");
    // the project folder's own checkout is untouched and no temporary worktree is left
    expect(git("worktree", "list").split("\n").filter((l) => l.includes("branch-checkout-")).length).toBe(0);
    featureStore.update(id, { state: "stopped" });
  }, 480000);

  it("M58-AC4: three bad replies make job 1 with the planned request, a failed-rewrite event, and the feature keeps running", async () => {
    const id = await featureAtPlanApproval(2);
    const before = rewriteCalls().length;
    replies = ["{}", "not json at all", rewriteReply("   "), NO_QUESTIONS, scenariosN(2)];
    expect((await post(`/v1/features/${id}/plan/approve`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
    const job = await waitFor(`/v1/jobs/${f.jobs[0].id}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
    expect(rewriteCalls().length - before).toBe(3);
    expect(job.request).toBe("Do the change number 1");
    expect(job.planned_request).toBe("Do the change number 1");
    expect(job.request_rewrite.outcome).toBe("fell_back");
    expect(job.request_rewrite.reason).toContain("planned request is used");
    const ev = job.events.find((e: any) => e.kind === "request_rewrite_failed");
    expect(ev?.detail).toBe(job.request_rewrite.reason);
    const feature = (await (await get(`/v1/features/${id}`)).json()) as any;
    expect(feature.state).toBe("running");
    featureStore.update(id, { state: "stopped" });
  }, 480000);

  it("M58-AC3 (next job): after job 1's sign-off approval, job 2 goes through the rewrite with job 1's approved work in the note", async () => {
    const id = await featureAtPlanApproval(2);
    replies = [rewriteReply("Rewritten one"), NO_QUESTIONS, scenariosN(7)];
    expect((await post(`/v1/features/${id}/plan/approve`)).status).toBe(200);
    const f1 = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
    const jobId = f1.jobs[0].id as string;
    await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
    replies = [stepsN(7), GOOD_PLAN, FIX, FINISH];
    expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const ready = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(ready.state).toBe("ready_for_sign_off");

    const before = rewriteCalls().length;
    replies = [rewriteReply("Rewritten two"), NO_QUESTIONS, scenariosN(8)];
    const res = await post(`/v1/jobs/${jobId}/sign-off/approve`);
    expect(res.status).toBe(200);
    expect(((await res.json()) as any).state).toBe("approved");
    const f2 = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 2, "job 2 listed");
    expect(f2.progress).toBe("job 2 of 2");
    const job2 = await waitFor(`/v1/jobs/${f2.jobs[1].id}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
    const calls = rewriteCalls().slice(before);
    expect(calls.length).toBe(1);
    const sent = text(calls[0]);
    expect(sent).toContain("Shout at Ann"); // job 1's approved scenario
    expect(sent).toContain("src/greet.ts"); // a file job 1 changed
    expect(sent).toContain("Do the change number 2");
    expect(job2.request).toBe("Rewritten two");
    expect(job2.planned_request).toBe("Do the change number 2");
    expect(job2.request_rewrite).toEqual({ outcome: "rewritten" });
    featureStore.update(id, { state: "stopped" });
  }, 480000);
});
