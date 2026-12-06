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
 * M58-T3 / FR104/FR105: a feature job's questions and scenario calls carry the handoff note and the do-not-ask-again rule; single jobs do not.
 * code map of the feature branch); three bad replies fall back to the planned request. A scripted fake Ollama, the starter-kit project.
 */

const base = mkdtempSync(join(tmpdir(), "feature-handoff-prompts-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
/** M63j / FR113: a feature job's proposal holds the job's own feature check word for word, labelled new. */
const scenariosN = (_n: number, name = "Shout at Ann") => JSON.stringify({ feature: "Greeting", scenarios: [featureCheck(name)] });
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
  then: [{ new_step: `the loud greeting number ${name === "Shout at Bob" ? 2 : 1} reads "HELLO, ANN!"` }],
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

const HEADING = "This job is one job of a larger feature.";
const RULE = "Do not ask again";
const QUESTIONS_MARK = "You help plan a coding job";
const askQ = JSON.stringify({
  questions: [{ text: "Which casing?", options: [{ label: "Upper", suggested: true }, { label: "Lower", suggested: false }] }],
});
const questionCalls = () => chats().filter((r) => String(r.body?.messages?.[0]?.content).includes(QUESTIONS_MARK));
const proposalCalls = () => chats().filter((r) => r.body?.format?.properties?.scenarios !== undefined && !String(r.body?.messages?.[0]?.content).includes("You review"));

describe("a feature job's question and scenario calls carry the handoff note (M58-T3, FR104/FR105)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M58-AC5: a feature job's questions and proposal requests hold the note and the rule, and the job goes on to sign-off", async () => {
    replies = [ENOUGH, ...planAndChecks(planOf(2))];
    const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
    const id = ((await made.json()) as any).id as string;
    await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    const q0 = questionCalls().length;
    const p0 = proposalCalls().length;
    replies = [rewriteReply("Make greet() able to shout"), askQ];
    expect((await post(`/v1/features/${id}/plan/approve`)).status).toBe(200);
    const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
    const jobId = f.jobs[0].id as string;
    const asked = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you" && j.questions.length === 1, "questions asked");
    const note = asked.handoff_note as string;
    expect(note).toContain("Add a shout option");

    const qs = questionCalls().slice(q0);
    expect(qs.length).toBe(1);
    const qText = text(qs[0]);
    expect(qText).toContain("The owner's request:\nMake greet() able to shout");
    expect(qText).toContain(HEADING);
    expect(qText).toContain(note);
    expect(qText).toContain(RULE);
    // the system message is unchanged
    expect(qs[0].body.messages[0].content).not.toContain(HEADING);

    replies = [scenariosN(1)];
    expect((await post(`/v1/jobs/${jobId}/answers`, { answers: [{ question: 0, option: 0 }] })).status).toBe(200);
    await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you" && j.proposals.length === 1, "proposal");
    const ps = proposalCalls().slice(p0);
    expect(ps.length).toBe(1);
    const pText = text(ps[0]);
    expect(pText).toContain(HEADING);
    expect(pText).toContain(note);
    expect(pText).toContain(RULE);
    expect(pText).toContain("Q: Which casing?\nA: Upper");
    expect(pText.indexOf("Clarifying questions and the owner's answers")).toBeLessThan(pText.indexOf(HEADING));

    replies = [stepsN(1), GOOD_PLAN, FIX, FINISH];
    expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const ready = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(ready.state).toBe("ready_for_sign_off");
    // no later call (plan, worker, step definitions) carries the note
    const later = chats().slice(chats().indexOf(ps[0]) + 1);
    expect(later.length).toBeGreaterThan(0);
    for (const r of later) expect(text(r)).not.toContain(HEADING);
    replies = [rewriteReply("Rewritten two"), NO_QUESTIONS, scenariosN(2, "Shout at Bob")];
    const res = await post(`/v1/jobs/${jobId}/sign-off/approve`);
    expect(res.status).toBe(200);
    expect(((await res.json()) as any).state).toBe("approved");
    await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 2, "job 2 listed");
    featureStore.update(id, { state: "stopped" });
  }, 480000);

  it("M58-AC5: a single job outside a feature gets neither the block nor the rule", async () => {
    for (const f of featureStore.list()) featureStore.update(f.id, { state: "stopped" });
    const q0 = questionCalls().length;
    const p0 = proposalCalls().length;
    replies = [askQ, JSON.stringify({ feature: "Greeting", scenarios: [{ ...featureCheck("Shout at Ann"), label: undefined, then: [{ new_step: 'the loud greeting number 3 reads "HELLO, ANN!"' }] }] })];
    const res = await post("/v1/jobs", { project: "demo", request: "shout at people" });
    expect(res.status).toBe(201);
    const jobId = ((await res.json()) as any).id as string;
    const asked = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you" && j.questions.length === 1, "questions asked");
    expect(asked.handoff_note).toBeUndefined();
    expect((await post(`/v1/jobs/${jobId}/answers`, { answers: [{ question: 0, option: 0 }] })).status).toBe(200);
    await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you" && j.proposals.length === 1, "proposal");
    const qs = questionCalls().slice(q0);
    expect(qs.length).toBe(1);
    expect(qs[0].body.messages[1].content).toBe("Project: demo\nLanguage: typescript\n\nThe owner's request:\nshout at people");
    const ps = proposalCalls().slice(p0);
    expect(ps.length).toBe(1);
    for (const r of [...qs, ...ps]) {
      expect(text(r)).not.toContain(HEADING);
      expect(text(r)).not.toContain(RULE);
    }
  }, 240000);
});
