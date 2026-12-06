import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M63j-T5 / FR113, AC114: a feature job whose own feature check fails never reaches ready_for_sign_off, one whose check passes does,
 * and after its approval the check is in the feature branch's features and FR107's progress run reports pass / fail / not_yet_runnable.
 * A scripted fake Ollama, the starter-kit project, real checks.
 */

const base = mkdtempSync(join(tmpdir(), "feature-proves-checks-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const stepsN = (n: number) =>
  JSON.stringify({
    files: [
      {
        path: `features/steps/shout${n}.steps.ts`,
        content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the loud greeting number ${n} reads {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
      },
    ],
  });
const goodTask = (names: string[]) => ({ goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: names });
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const FIX = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const FINISH = JSON.stringify({ action: "finish", summary: "done" });

const checkOf = (name: string, n: number, expected: string) => ({
  name,
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: `the loud greeting number ${n} reads "${expected}"` }],
});
const PASSING = checkOf("Shout at Ann", 1, "HELLO, ANN!");
/** Job 2's checks: the first uses a step nobody defines yet; the second reuses job 1's step with a wrong expected value. */
const LATER_UNDEFINED = { ...checkOf("Capital letters wanted", 1, "x"), then: [{ new_step: "the greeting is in capital letters" }] };
const LATER_FAILING = checkOf("Wrong loud greeting", 1, "WRONG");
/** Asserts something the code never satisfies, so its own step definition fails whatever the work does. */
const NEVER = checkOf("Shout in the wrong way", 7, "NOT WHAT THE CODE SAYS");

const proposalOf = (...scenarios: unknown[]) => JSON.stringify({ feature: "Greeting", scenarios });
const planReplies = (checks: Array<{ job: number; check: unknown }>): string[] => {
  const jobCount = Math.max(...checks.map((c) => c.job));
  const plan = JSON.stringify({
    too_big: false,
    title: "Shout option",
    jobs: Array.from({ length: jobCount }, (_, i) => ({ title: `Job ${i + 1}`, request: `Do the change number ${i + 1}`, builds_on: i === 0 ? [] : [i] })),
    checks: { feature: "Shout option", scenarios: [] },
  });
  return [plan, JSON.stringify({ feature: "Shout option", scenarios: checks.map((c) => ({ ...(c.check as object), job: c.job })) })];
};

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
    featureChecks: true,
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
  const deadline = Date.now() + 120000;
  for (;;) {
    const v = (await (await get(path)).json()) as any;
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`stayed ${v.state}/${v.stage} ${v.pause_reason ?? ""} ${JSON.stringify(v.stuck ?? v.events?.slice(-3))}, wanted ${what}`);
    await Bun.sleep(50);
  }
}
let folder = "";
const git = (...args: string[]) => spawnSync("git", args, { cwd: folder, encoding: "utf-8" }).stdout.trim();

/** A feature planned with these checks, plan approved, and its first job's proposal made (waiting for you). */
async function featureWithProposal(checks: Array<{ job: number; check: unknown }>, proposal: string): Promise<{ id: string; jobId: string }> {
  replies = [ENOUGH, ...planReplies(checks)];
  const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
  expect(made.status).toBe(201);
  const id = ((await made.json()) as any).id as string;
  await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  replies = [NO_QUESTIONS, proposal];
  const approved = (await (await post(`/v1/features/${id}/plan/approve`)).json()) as any;
  const jobId = approved.jobs[0].id as string;
  const job = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you" && j.proposals.length === 1, "proposal");
  expect(job.feature_checks.length).toBeGreaterThan(0);
  return { id, jobId };
}

describe("a feature job proves its own feature checks (M63j-T5, FR113)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  const seen: { id: string; jobId: string; branch: string; tip: string } = { id: "", jobId: "", branch: "", tip: "" };

  it("M63j-AC3: the same job with a feature check that can pass reaches ready_for_sign_off", async () => {
    const { id, jobId } = await featureWithProposal(
      [
        { job: 1, check: PASSING },
        { job: 2, check: LATER_UNDEFINED },
        { job: 2, check: LATER_FAILING },
      ],
      proposalOf(PASSING),
    );
    Object.assign(seen, { id, jobId, branch: `ken-code/feature-${id}` });
    replies = [stepsN(1), JSON.stringify({ tasks: [goodTask([PASSING.name])] }), FIX, FINISH];
    expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    const ready = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(JSON.stringify(ready.stuck ?? null)).toBe("null");
    expect(ready.state).toBe("ready_for_sign_off");
  }, 600000);

  it("M63j-AC4: after approval the job's check is on the feature branch's features and the progress run reports pass, fail and not_yet_runnable", async () => {
    replies = [NO_QUESTIONS, proposalOf(LATER_UNDEFINED, LATER_FAILING)];
    expect((await post(`/v1/jobs/${seen.jobId}/sign-off/approve`)).status).toBe(200);
    seen.tip = git("rev-parse", seen.branch);
    const files = git("ls-tree", "-r", "--name-only", seen.branch).split("\n").filter((p) => p.startsWith("features/") && p.endsWith(".feature"));
    expect(files.length).toBeGreaterThan(0);
    const featureText = files.map((p) => git("show", `${seen.branch}:${p}`)).join("\n");
    expect(featureText).toContain(`Scenario: ${PASSING.name}`);
    expect(featureText).toContain(`Then ${PASSING.then[0].new_step}`);
    expect(featureText).not.toContain(LATER_FAILING.name);

    const f = await waitFor(`/v1/features/${seen.id}`, (x) => (x.check_runs ?? []).length >= 1, "the first check run");
    const run = f.check_runs[0];
    expect(run.after_job).toBe(1);
    expect(run.commit).toBe(seen.tip);
    expect(run.results.map((r: any) => [r.name, r.result])).toEqual([
      [PASSING.name, "pass"],
      [LATER_UNDEFINED.name, "not_yet_runnable"],
      [LATER_FAILING.name, "fail"],
    ]);
    expect(f.checks_progress).toBe("1 of 3 feature checks pass");
    expect((await post(`/v1/features/${seen.id}/stop`)).status).toBe(200);
  }, 600000);

  it("M63j-AC3: a feature job whose own feature check keeps failing never reaches ready_for_sign_off", async () => {
    const { id, jobId } = await featureWithProposal([{ job: 1, check: NEVER }], proposalOf(NEVER));
    replies = [stepsN(7), JSON.stringify({ tasks: [goodTask([NEVER.name])] }), FIX, FINISH];
    expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    // the work cannot make the check pass: after its tries the job stops and asks the owner what to do, it never gets ready
    const end = await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "stuck" || j.state === "ready_for_sign_off" || (j.events ?? []).some((e: any) => e.kind === "task_question"), "the job to give up");
    expect(end.state).not.toBe("ready_for_sign_off");
    expect(end.state).toBe("waiting_for_you");
    expect(end.waiting_for).toBe("task_question");
    expect(end.events.some((e: any) => e.kind === "task_question" && e.detail.includes("keeps failing"))).toBe(true);
    // sign-off is refused for a job that is not ready
    expect((await post(`/v1/jobs/${jobId}/sign-off/approve`)).status).not.toBe(200);
    const f = (await (await get(`/v1/features/${id}`)).json()) as any;
    expect(f.check_runs ?? []).toEqual([]);
  }, 600000);
});
