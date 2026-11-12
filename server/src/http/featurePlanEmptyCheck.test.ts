import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "fs";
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
 * M63zzzzx-T2 / FR220 (2): with feature checks on, a first plan's checks answer whose check already passes on the project's current
 * commit is turned down (reason naming the check); the next answer is accepted and the base run is stored as `base_check_run`.
 * Real feature routes, a real temp git project, a scripted fake Ollama.
 */

const base = mkdtempSync(join(tmpdir(), "feature-plan-empty-check-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const job = (title: string, builds_on: number[] = []) => ({ title, request: `Do the change called ${title}`, builds_on });
const PLAN = JSON.stringify({ too_big: false, title: "Command option", jobs: [job("Add command")] });
const NAME = "The project command runs";
const KIT_ONLY = {
  name: NAME,
  job: 1,
  label: "new",
  given: [{ phrase: "the project folder has a package.json", args: [] }],
  when: [{ phrase: "I run the project command {string}", args: ["true"] }],
  then: [{ phrase: "the command succeeded", args: [] }],
};
const WITH_NEW_STEP = { ...KIT_ONLY, then: [{ new_step: 'the command printed text reads "hello"' }] };
const answerOf = (c: unknown) => JSON.stringify({ feature: "Command option", scenarios: [c] });
const REASON = `the check "${NAME}" already passes before any work, so it cannot show a job's work was done`;
const STEPS = `import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { Given, When, Then } from "@cucumber/cucumber";
let status = 1;
Given("the project folder has a package.json", () => {
  assert.ok(existsSync("package.json"));
});
When("I run the project command {string}", (command: string) => {
  status = spawnSync("sh", ["-c", command]).status ?? 1;
});
Then("the command succeeded", () => {
  assert.equal(status, 0);
});
`;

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
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const generations = new GenerationManager(ollama);
const serverFor = (name: string, featureChecks: boolean) =>
  createServer({
    ollama,
    manager: generations,
    models: new ModelManager(ollama, generations, { pollIntervalMs: 10, maxWaitMs: 5000 }),
    port: 0,
    projects: { configFile },
    jobs: {
      jobsDir: join(base, `jobs-${name}`),
      featuresDir: join(base, `features-${name}`),
      worktreesDir: join(base, `wt-${name}`),
      loadJobModel: true,
      featureQuestions: true,
      featurePlanning: true,
      featureChecks,
      jobModel: { ok: true, model: JOB, numCtx: 32768, reviewModel: FAKE_REVIEW_MODEL },
    },
  });
const on = serverFor("on", true);
const off = serverFor("off", false);
afterAll(() => {
  on.stop(true);
  off.stop(true);
});
const onStore = new FeatureStore(join(base, "features-on"));
const offStore = new FeatureStore(join(base, "features-off"));

async function waitFor(server: ReturnType<typeof createServer>, id: string, ok: (f: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 90000;
  for (;;) {
    const f = (await (await fetch(`http://127.0.0.1:${server.port}/v1/features/${id}`, { headers: auth })).json()) as any;
    if (ok(f)) return f;
    if (Date.now() > deadline) throw new Error(`feature stayed ${f.state} ${f.pause_reason ?? ""}, wanted ${what}`);
    await Bun.sleep(20);
  }
}
async function newFeature(server: ReturnType<typeof createServer>, script: string[]): Promise<string> {
  replies = [...script];
  const res = await fetch(`http://127.0.0.1:${server.port}/v1/features`, {
    method: "POST",
    headers: auth,
    body: JSON.stringify({ project: "demo", description: "Add a command option" }),
  });
  expect(res.status).toBe(201);
  return ((await res.json()) as any).id;
}

describe("a planned check that already passes before any work is turned down (M63zzzzx-T2, FR220 (2))", () => {
  it("setup: a ready TypeScript project with kit steps, committed", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    mkdirSync(join(folder, "features", "steps"), { recursive: true });
    writeFileSync(join(folder, "features", "steps", "kit.steps.ts"), STEPS);
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "kit steps", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("AC2: the check that already passes is turned down with the exact reason; the next answer is accepted with the base run stored", async () => {
    const id = await newFeature(on, [ENOUGH, PLAN, answerOf(KIT_ONLY), answerOf(WITH_NEW_STEP)]);
    const f = await waitFor(on, id, (x) => x.state === "waiting_for_plan_approval" || x.state === "paused", "waiting_for_plan_approval");
    expect(f.state).toBe("waiting_for_plan_approval");
    const downs = (f.turned_down ?? []).filter((t: any) => t.step === "checks");
    expect(downs.length).toBe(1);
    expect(downs[0].reason).toBe(REASON);
    expect(f.checks_proposals.map((p: any) => p.accepted)).toEqual([false, true]);
    expect(f.plan.checks.scenarios[0].then[0]).toEqual({ new_step: 'the command printed text reads "hello"' });
    expect(f.base_check_run.after_job).toBe(0);
    expect(f.base_check_run.results.length).toBe(1);
    expect(f.base_check_run.results[0].result).not.toBe("pass");
    expect(f.check_runs ?? []).toEqual([]);
    onStore.update(id, { state: "stopped" });
  }, 120000);

  it("AC2: with feature checks off the same first answer is accepted with no base run", async () => {
    const id = await newFeature(off, [ENOUGH, PLAN, answerOf(KIT_ONLY)]);
    const f = await waitFor(off, id, (x) => x.state === "waiting_for_plan_approval" || x.state === "paused", "waiting_for_plan_approval");
    expect(f.state).toBe("waiting_for_plan_approval");
    expect(f.plan.checks.scenarios[0].then[0]).toEqual({ phrase: "the command succeeded", args: [] });
    expect(f.base_check_run).toBeUndefined();
    offStore.update(id, { state: "stopped" });
  }, 120000);
});
