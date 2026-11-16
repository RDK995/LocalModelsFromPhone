import { describe, it, expect, afterAll } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { JobStore } from "../jobs/jobStore";
import { FeatureStore } from "../jobs/featureStore";
import { TYPESCRIPT_COMMANDS } from "../jobs/createProject";
import { appendProject } from "../jobs/projects";
import { SCREEN_KIT_CONTEXT_LINE } from "../jobs/screenKitLay";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M63zzzzzzba-T2 / M63zzzzzzba-AC2 / FR242 (3), AC241: captured model requests carry the fixed screen kit line once, in the job
 * plan and the task context of a screen feature's job, and not in a non-screen feature's. Stub model, the greeting-kits fixtures and
 * an injected installer. Setup mirrors server/src/http/featureScreenKitTsconfig.test.ts (that file is not edited).
 */

process.env.KEN_CODE_KITS_DIR = join(import.meta.dir, "..", "..", "fixtures", "greeting-kits");
const base = mkdtempSync(join(tmpdir(), "feature-screen-kit-planning-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const parsed = JSON.parse(readFileSync(join(import.meta.dir, "..", "..", "..", ".harness", "e2e", "test-features.json"), "utf-8"));
const features: { name: string; request: string }[] = Array.isArray(parsed) ? parsed : parsed.features;
const requestOf = (name: string) => features.find((f) => f.name === name)!.request;
const SCREEN_REQUEST = requestOf("e2e-front-end-screen");
const WORD_REQUEST = requestOf("e2e-word-count");

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
// The scenario, steps and task plan follow server/src/http/featureJobsFullRun.test.ts (not edited): given/when reuse the fixture's steps, the then step is new.
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const scenario = {
  name: "Shout at Ann",
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: 'the loud greeting number 1 reads "HELLO, ANN!"' }],
};
const PLAN = JSON.stringify({
  too_big: false,
  title: "Shout option",
  jobs: [{ title: "Job 1", request: "Do the change number 1", builds_on: [] }],
  checks: { feature: "Shout option", scenarios: [scenario] },
});
const CHECKS = JSON.stringify({ feature: "Shout option", scenarios: [{ ...scenario, job: 1 }] });
const SCENARIOS = JSON.stringify({ feature: "Greeting", scenarios: [scenario] });
const STEPS = JSON.stringify({
  files: [
    {
      path: "features/steps/shout1.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the loud greeting number 1 reads {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const TASK_PLAN = JSON.stringify({
  tasks: [{ goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] }],
});
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const FIX = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const FINISH = JSON.stringify({ action: "finish", summary: "done" });

let replies: string[] = [];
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
writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
const featureStore = new FeatureStore(join(base, "features"));
const jobStore = new JobStore(join(base, "jobs"));
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
// A real install of the merged package.json (the fixtures' small dependency list), so the job worktree's frozen install has a true lockfile.
const screenKitInstall = async (dir: string) => {
  const proc = Bun.spawn(["bun", "install"], { cwd: dir, stdout: "ignore", stderr: "pipe", stdin: "ignore" });
  const err = await new Response(proc.stderr).text();
  return (await proc.exited) === 0 ? { ok: true as const } : { ok: false as const, detail: err };
};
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
    scenarioReview: false,
    stepDefinitionReview: false,
    queueMode: "run_on_my_word",
    jobModel: { ok: true, model: JOB, numCtx: 32768, reviewModel: FAKE_REVIEW_MODEL },
    screenKitInstall,
  },
});
afterAll(() => server.stop(true));
const call = (path: string, init: RequestInit = {}) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth, ...init });
async function waitFor(path: string, ok: (v: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 60000;
  for (;;) {
    const v = (await (await call(path)).json()) as any;
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`stayed ${v.state} ${v.pause_reason ?? ""} ${JSON.stringify(v.stuck ?? v.events?.slice(-3))}, wanted ${what}`);
    await Bun.sleep(20);
  }
}
const git = (folder: string, ...args: string[]) => {
  const r = spawnSync("git", ["-c", "user.name=Owner", "-c", "user.email=owner@localhost", ...args], { cwd: folder, encoding: "utf-8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
};
/** A TypeScript project of the owner's own (a copy of the greeting-kits TypeScript fixture with a real lockfile), as a git repo, with no screen kit in it. */
function ownerProject(name: string): void {
  const folder = join(base, "own", name);
  mkdirSync(join(base, "own"), { recursive: true });
  cpSync(join(process.env.KEN_CODE_KITS_DIR!, "typescript"), folder, { recursive: true });
  const pkg = JSON.parse(readFileSync(join(folder, "package.json"), "utf-8"));
  writeFileSync(join(folder, "package.json"), JSON.stringify({ ...pkg, name }, null, 2) + "\n");
  const installed = spawnSync("bun", ["install"], { cwd: folder, encoding: "utf-8" });
  if (installed.status !== 0) throw new Error(`bun install: ${installed.stderr}`);
  git(folder, "init", "-q", "-b", "main");
  git(folder, "add", "-A");
  git(folder, "commit", "-q", "-m", "owner one");
  appendProject(configFile, { name, folder, language: "typescript", commands: TYPESCRIPT_COMMANDS } as any);
}

const userText = (r: any): string => (r.body?.messages ?? []).filter((m: any) => m.role === "user").map((m: any) => m.content).join("\n");
const count = (text: string, part: string) => text.split(part).length - 1;

/** Drives a feature's job 1 through approval, scenarios, steps and planning to its first worker turn; returns the chat requests it made. */
async function runFirstJob(project: string, description: string): Promise<any[]> {
  replies = [ENOUGH, PLAN, CHECKS];
  const made = await call("/v1/features", { method: "POST", body: JSON.stringify({ project, description }) });
  expect(made.status).toBe(201);
  const id = ((await made.json()) as any).id as string;
  await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  replies = [NO_QUESTIONS, SCENARIOS];
  const approved = (await (await call(`/v1/features/${id}/plan/approve`, { method: "POST" })).json()) as any;
  const jobId = approved.jobs[0].id as string;
  await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies = [STEPS, TASK_PLAN, FIX, FINISH];
  expect((await call(`/v1/jobs/${jobId}/approve`, { method: "POST" })).status).toBe(200);
  expect((await call("/v1/jobs/run-queue", { method: "POST" })).status).toBe(200);
  await waitFor(`/v1/jobs/${jobId}`, (j) => ["ready_for_sign_off", "stuck", "failed", "paused"].includes(j.state), "settled");
  await call(`/v1/features/${id}/stop`, { method: "POST", body: JSON.stringify({ confirm_reply: true }) });
  await Bun.sleep(200);
  return fake.requests.filter((r) => r.path === "/api/chat" && (r.body?.messages ?? []).length > 0);
}
const isPlan = (r: any) => (r.body?.messages?.[0]?.content ?? "").startsWith("You split a coding job into tasks");
const isWorker = (r: any) => (r.body?.messages?.[0]?.content ?? "").startsWith("You change code in a project");

describe("the screen kit line in plans and task context (M63zzzzzzba-AC2, FR242 (3))", () => {
  it("a screen feature's job plan and task request carry the line exactly once", async () => {
    ownerProject("screenproj");
    fake.requests.length = 0;
    const chats = await runFirstJob("screenproj", SCREEN_REQUEST);
    const plans = chats.filter(isPlan);
    const workers = chats.filter(isWorker);
    expect(plans.length).toBeGreaterThan(0);
    expect(workers.length).toBeGreaterThan(0);
    for (const r of [...plans, ...workers]) expect(count(userText(r), SCREEN_KIT_CONTEXT_LINE)).toBe(1);
  }, 120000);

  it("a non-screen feature on a project without the kit has no screen kit line in its plan or task request", async () => {
    ownerProject("wordproj");
    fake.requests.length = 0;
    const chats = await runFirstJob("wordproj", WORD_REQUEST);
    const plans = chats.filter(isPlan);
    const workers = chats.filter(isWorker);
    expect(plans.length).toBeGreaterThan(0);
    expect(workers.length).toBeGreaterThan(0);
    for (const r of [...plans, ...workers]) {
      expect(userText(r)).not.toContain(SCREEN_KIT_CONTEXT_LINE);
      expect(JSON.stringify(r.body)).not.toContain("screen kit is set up");
    }
  }, 120000);
});
