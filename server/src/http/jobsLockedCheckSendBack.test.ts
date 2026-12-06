import { describe, it, expect, afterAll } from "bun:test";
import { createHash } from "crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import type { TaskLimits } from "../jobs/jobs";

/**
 * M51zzq / AC77 (FR67 and FR71 as amended 2026-10-23, "A locked check that keeps failing goes back"): when a task's retry and
 * fresh retry both fail at the scenario check on the same approved scenario, the job sends its step definitions back to be
 * rewritten (before the split) and the work starts over; through the server API with a scripted fake Ollama, a real temp
 * project, the real checks and the real red gate. Scenario and step-definition reviews are off, as in the ladder tests.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-locked-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<string | (() => string)> = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(JSON.parse(JSON.stringify(request)));
    const next = replies.shift();
    const content = typeof next === "function" ? next() : next ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true };
    })();
  },
} as unknown as OllamaStateClient;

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

let clockMs = 0;
const configFile = join(base, "projects.json");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => servers.forEach((s) => s.stop(true)));

function serverWith(name: string, limits: TaskLimits, stepDefinitionReview = false) {
  const server = createServer({
    ollama: fakeOllama,
    port: 0,
    projects: { configFile },
    jobs: { scenarioReview: false, stepDefinitionReview, jobsDir: join(base, `jobs-${name}`), worktreesDir: join(base, `wt-${name}`), taskLimits: { clock: () => clockMs, ...limits } },
  });
  servers.push(server);
  const port = () => server.port;
  return {
    post: (path: string, body?: unknown) =>
      fetch(`http://127.0.0.1:${port()}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
    get: (path: string) => fetch(`http://127.0.0.1:${port()}${path}`, { headers: auth }),
  };
}
type Api = ReturnType<typeof serverWith>;

async function waitUntil(api: Api, id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 400000;
  for (;;) {
    const job = (await (await api.get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-6), job.model_calls.slice(-3)])}`);
    await Bun.sleep(50);
  }
}
const settled = (api: Api, id: string) =>
  waitUntil(api, id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off" || (j.state === "waiting_for_you" && j.waiting_for !== null), "stuck, ready or waiting");

const scenario = (name: string, then: string) => ({
  name,
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: then }],
});
const shoutOnly = JSON.stringify({ feature: "Greeting", scenarios: [scenario("Shout at Ann", 'the greeting shouts "HELLO, ANN!"')] });
const shoutAndWhisper = JSON.stringify({
  feature: "Greeting",
  scenarios: [scenario("Shout at Ann", 'the greeting shouts "HELLO, ANN!"'), scenario("Whisper to Ann", 'the greeting whispers "hello, ann"')],
});
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const SHOUT_STEPS = `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`;
const stepsReply = (content: string) => JSON.stringify({ files: [{ path: "features/steps/shout.steps.ts", content }] });
const goodSteps = stepsReply(SHOUT_STEPS);
const REWRITTEN_STEPS = `// rewritten after the send-back\n${SHOUT_STEPS}`;
const rewrittenSteps = stepsReply(REWRITTEN_STEPS);
const BOTH_STEPS =
  `import { greet } from "../../src/greet.ts";\n${HEAD}const g = greet as (name: string, loud?: boolean, soft?: boolean) => string;\n` +
  `Then("the greeting shouts {string}", (expected: string) => {\n  assert.equal(g("Ann", true), expected);\n});\n` +
  `Then("the greeting whispers {string}", (expected: string) => {\n  assert.equal(g("Ann", false, true), expected);\n});\n`;
const bothSteps = stepsReply(BOTH_STEPS);
/** A rewrite that also writes a feature file: refused, it uses an attempt. */
const featureWrite = JSON.stringify({
  files: [
    { path: "features/steps/shout.steps.ts", content: SHOUT_STEPS },
    { path: "features/greeting-changed.feature", content: "Feature: Changed\n" },
  ],
});

const task = (goal: string, scenarios = ["Shout at Ann"]) => ({ goal, files: ["src/greet.ts"], unit_test_command: "bun test", scenarios });
const planOf = (...tasks: ReturnType<typeof task>[]) => JSON.stringify({ tasks });
const edit = (content: string) => JSON.stringify({ action: "edit", path: "src/greet.ts", content });
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
/** Loud, but forgets the upper case: "Shout at Ann" fails; the kit's unit test still passes. */
const GREET_BROKEN = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name}!` : `Hello, ${name}!`;\n}\n";
/** Whispers but shouts wrongly: only "Shout at Ann" fails. */
const GREET_WHISPER_ONLY =
  "export function greet(name: string, loud = false, soft = false): string {\n  if (soft) return `hello, ${name.toLowerCase()}`;\n  return loud ? `HELLO, ${name}!` : `Hello, ${name}!`;\n}\n";
/** Shouts but cannot whisper: only "Whisper to Ann" fails. */
const GREET_SHOUT_ONLY =
  "export function greet(name: string, loud = false, soft = false): string {\n  if (soft) return `Hello, ${name}!`;\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
/** Fails the typecheck. */
const GREET_TYPE_ERROR = 'export function greet(name: string, loud = false): string {\n  const n: number = name;\n  return loud ? "x" : `${n}`;\n}\n';
const finish = JSON.stringify({ action: "finish", summary: "done" });
const finishWith = (summary: string) => JSON.stringify({ action: "finish", summary });
const read = JSON.stringify({ action: "read", path: "src/greet.ts", start_line: 1, end_line: 2 });
/** One attempt (turn cap 2) whose two finishes both fail the checks. */
const failingAttempt = [finish, finish];

async function approved(api: Api, proposal: string, afterApprove: Array<string | (() => string)>): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposal);
  const job = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(api, job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(...afterApprove);
  requests.length = 0;
  expect((await api.post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const stepDefinitionRequests = () => requests.filter((r) => r.format?.properties?.files);
const userText = (r: any) => r.messages.filter((m: any) => m.role === "user").map((m: any) => m.content).join("\n\n");
const gitOut = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString();
const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

describe("M51zzq: a locked check that keeps failing goes back (AC77)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M51zzq-AC1..AC3: the retry and fresh retry fail on the same scenario: the step definitions go back before any split, are rewritten with a fresh 4 attempts, the branch returns to the starting commit and the work starts over", async () => {
    const api = serverWith("main", { taskTurnCap: 2, taskWallMs: 600_000 });
    const id = await approved(api, shoutOnly, [
      goodSteps,
      planOf(task("tidy greet", []), task("shout the greeting")),
      edit(GREET_BROKEN), finish, // task 1: committed
      ...failingAttempt, // task 2, attempt 1
      ...failingAttempt, // attempt 2: retry with the failure output
      finish, finishWith("greet already shouts; the step definition must be wrong"), // attempt 3: fresh retry
      // the rewrite: a feature write is refused, two unusable replies, then good step definitions on the 4th attempt
      featureWrite, "{}", "{}", rewrittenSteps,
      planOf(task("shout again")),
      edit(GREET_LOUD), finish,
    ]);
    const job = await settled(api, id);
    expect(job.state).toBe("ready_for_sign_off");

    // AC1: sent back before any split, and the job never waited for the owner
    const k = kinds(job);
    expect(k.filter((x) => x === "step_definitions_sent_back").length).toBe(1);
    expect(k).not.toContain("task_split");
    expect(k).not.toContain("task_split_skipped");
    expect(k).not.toContain("task_question");
    expect(k.indexOf("task_retry_fresh")).toBeLessThan(k.indexOf("step_definitions_sent_back"));
    expect(job.waiting_for).toBeNull();
    const sent = job.locked_check_send_backs;
    expect(sent.length).toBe(1);
    expect(sent[0]).toMatchObject({ task: 1, scenario: "Shout at Ann", worker_reason: "greet already shouts; the step definition must be wrong", replaced_files: ["features/steps/shout.steps.ts"] });
    expect(sent[0].reason).toBe('Scenario "Shout at Ann" kept failing on task 2 (attempts 2 and 3), so its step definitions were sent back to be rewritten.');
    expect(job.events.find((e: any) => e.kind === "step_definitions_sent_back").detail).toBe(sent[0].reason);
    expect(sent[0].output).toContain("scenarios check failed");
    expect(sent[0].output.length).toBeLessThanOrEqual(2000);
    expect(sent[0].discarded_commits.map((c: any) => c.subject)).toEqual(["ken-code: task 1: tidy greet"]);
    expect(sent[0].discarded_commits[0].sha).toMatch(/^[0-9a-f]{40}$/);

    // AC1: the writer's request names the scenario, carries the trimmed output, the worker's reason and the replaced file
    const writes = stepDefinitionRequests();
    expect(writes.length).toBe(5);
    expect(userText(writes[0])).not.toContain("REWRITE OF LOCKED STEP DEFINITIONS");
    const asked = userText(writes[1]);
    expect(asked).toContain("REWRITE OF LOCKED STEP DEFINITIONS");
    expect(asked).toContain('The scenario that kept failing: "Shout at Ann"');
    expect(asked).toContain(sent[0].output);
    expect(asked).toContain("greet already shouts; the step definition must be wrong");
    expect(asked).toContain("--- features/steps/shout.steps.ts");
    expect(asked).toContain('assert.equal(loud("Ann", true), expected);');
    // AC2: the feature write was refused with a reason and used an attempt
    expect(userText(writes[2])).toContain("may not write or change a .feature file (features/greeting-changed.feature)");
    const stepCalls = job.model_calls.filter((c: any) => c.step === "step_definitions");
    expect(stepCalls.length).toBe(5);
    expect(stepCalls[1].outcome).toBe("invalid");
    // AC2: the full chain ran again: lint and typecheck, then the red gate (passing on the 4th rewrite attempt)
    const gate = job.events.filter((e: any) => e.kind === "red_gate").map((e: any) => e.detail);
    expect(gate).toEqual(["attempt 1: passed", "attempt 4: passed"]);
    expect(job.events.filter((e: any) => e.kind === "step_file_checks").length).toBe(2);
    expect(k.filter((x) => x === "checks_frozen").length).toBe(2);

    // AC2: the feature is byte-identical, the owner approved nothing again, the new step file replaced the old hash
    const wt = job.worktree.path;
    const featurePath = `features/job-${id}.feature`;
    expect(readFileSync(join(wt, featurePath), "utf-8")).toBe(job.approved_scenarios.feature);
    const hashes = Object.fromEntries(job.frozen_checks.files.map((f: any) => [f.path, f.sha256]));
    expect(hashes[featurePath]).toBe(sha256(job.approved_scenarios.feature));
    // (FR79's safe fixes may reformat the reply, so the hash is of the file as committed)
    const stepFile = readFileSync(join(wt, "features/steps/shout.steps.ts"), "utf-8");
    expect(stepFile).toContain("rewritten after the send-back");
    expect(hashes["features/steps/shout.steps.ts"]).toBe(sha256(stepFile));
    expect(gitOut(wt, "show", `${sent[0].discarded_commits[0].sha}^:features/steps/shout.steps.ts`)).not.toContain("rewritten after the send-back");
    expect(Object.keys(hashes)).not.toContain("features/greeting-changed.feature");
    expect(job.proposals.length).toBe(1);
    expect(k.filter((x) => x === "approved").length).toBe(1);

    // AC3: the branch is the starting commit plus the re-committed checks and the new task; task 1's commit is gone from it
    const subjects = gitOut(wt, "log", "--reverse", "--format=%s", `${job.worktree.base_commit}..HEAD`).trim().split("\n");
    expect(subjects).toEqual(["ken-code: checks frozen", "ken-code: task 1: shout again"]);
    expect(gitOut(wt, "rev-parse", `${job.frozen_checks.commit}~1`).trim()).toBe(job.worktree.base_commit);
    expect(gitOut(wt, "branch", "--contains", sent[0].discarded_commits[0].sha).trim()).toBe("");

    // AC3: planning ran afresh and the new task got a fresh ladder
    expect(job.model_calls.filter((c: any) => c.step === "plan").length).toBe(2);
    expect(job.plan.tasks.map((t: any) => t.goal)).toEqual(["shout again"]);
    expect(k.lastIndexOf("plan_accepted")).toBeGreaterThan(k.lastIndexOf("checks_frozen"));
    expect(k.filter((x) => x === "task_retry").length).toBe(1);
    expect(k.filter((x) => x === "task_retry_fresh").length).toBe(1);
  }, 600000);

  it("M51zzq-AC3: the job time budget is not reset by the start-over", async () => {
    const api = serverWith("budget", { taskTurnCap: 2, taskWallMs: 600_000, jobBudgetMs: 100_000 });
    const spend = (ms: number, reply: string) => () => {
      clockMs += ms;
      return reply;
    };
    const id = await approved(api, shoutOnly, [
      goodSteps,
      planOf(task("shout the greeting")),
      spend(60_000, finish), finish,
      ...failingAttempt,
      ...failingAttempt,
      goodSteps,
      planOf(task("shout again")),
      // 50 s more: 110 s since planning first started, over the 100 s budget; 50 s since the start-over would not be
      spend(50_000, read),
      edit(GREET_LOUD), finish,
    ]);
    const job = await settled(api, id);
    expect(job.state).toBe("stuck");
    expect(kinds(job)).toContain("step_definitions_sent_back");
    expect(job.stuck.reason).toContain("time budget");
    expect(job.stuck.reason).toContain("shout again");
  }, 600000);

  it("M51zzq-AC4: it does not fire when the retry failed a typecheck rather than the scenario check; the split comes next", async () => {
    const api = serverWith("typecheck", { taskTurnCap: 2, taskWallMs: 600_000 });
    const id = await approved(api, shoutOnly, [
      goodSteps,
      planOf(task("shout the greeting")),
      ...failingAttempt,
      edit(GREET_TYPE_ERROR), finish, // attempt 2 fails a lint or typecheck
      ...failingAttempt, // attempt 3 fails the scenario check
      "{}", "{}", // no usable split
      "{}", "{}", // no usable question: the fixed options
    ]);
    const job = await settled(api, id);
    expect(job.waiting_for).toBe("task_question");
    expect(kinds(job)).not.toContain("step_definitions_sent_back");
    expect(kinds(job)).toContain("task_split_skipped");
    expect(job.locked_check_send_backs).toEqual([]);
    const taskChecks = job.checks.filter((c: any) => c.exit_status !== 0 && ["lint", "typecheck", "scenarios"].includes(c.check));
    expect(taskChecks.map((c: any) => c.check).slice(-3)).toEqual([expect.stringMatching(/^(lint|typecheck)$/), "scenarios", "scenarios"]);
  }, 600000);

  it("M51zzq-AC4: it does not fire when the retry and the fresh retry fail on different scenarios", async () => {
    const api = serverWith("different", { taskTurnCap: 2, taskWallMs: 600_000 });
    const id = await approved(api, shoutAndWhisper, [
      bothSteps,
      planOf(task("shout and whisper", ["Shout at Ann", "Whisper to Ann"])),
      ...failingAttempt,
      edit(GREET_WHISPER_ONLY), finish, // attempt 2: only "Shout at Ann" fails
      edit(GREET_SHOUT_ONLY), finish, // attempt 3: only "Whisper to Ann" fails
      "{}", "{}",
      "{}", "{}",
    ]);
    const job = await settled(api, id);
    expect(job.waiting_for).toBe("task_question");
    expect(kinds(job)).not.toContain("step_definitions_sent_back");
    expect(kinds(job)).toContain("task_split_skipped");
    const failedScenarios = job.checks.filter((c: any) => c.check === "scenarios" && c.exit_status !== 0).map((c: any) => c.output);
    const last = failedScenarios.slice(-2);
    expect(last[0]).toContain("Shout at Ann");
    expect(last[0]).not.toContain("Scenario: Whisper to Ann");
    expect(last[1]).toContain("Whisper to Ann");
    expect(last[1]).not.toContain("Scenario: Shout at Ann");
  }, 600000);

  it("M51zzq-AC4: after 2 send-backs the cap is spent and the task goes on to the split and the owner question", async () => {
    const api = serverWith("cap", { taskTurnCap: 2, taskWallMs: 600_000 });
    const cycle = (goal: string) => [planOf(task(goal)), ...failingAttempt, ...failingAttempt, ...failingAttempt];
    const id = await approved(api, shoutOnly, [
      goodSteps,
      ...cycle("shout 1"), goodSteps,
      ...cycle("shout 2"), goodSteps,
      ...cycle("shout 3"),
      "{}", "{}",
      "{}", "{}",
    ]);
    const job = await settled(api, id);
    expect(job.waiting_for).toBe("task_question");
    expect(job.locked_check_send_backs.length).toBe(2);
    expect(kinds(job).filter((x) => x === "step_definitions_sent_back").length).toBe(2);
    expect(kinds(job)).toContain("task_split_skipped");
    expect(job.plan.tasks.map((t: any) => t.goal)).toEqual(["shout 3"]);
    expect(job.model_calls.filter((c: any) => c.step === "split").length).toBe(2);
  }, 900000);

  it("M51zzq-AC4: the cap of 2 is shared: one mislabel send-back plus one locked-check send-back spend it, and the next same-scenario failure goes on to the split", async () => {
    const api = serverWith("shared", { taskTurnCap: 2, taskWallMs: 600_000 });
    /** "Shout at Ann" passes before the work although marked new: a mislabel sign on every red-gate run. */
    const shoutPasses = stepsReply(`${HEAD}Then("the greeting shouts {string}", (expected: string) => {\n  assert.ok(expected.length > 0);\n});\n`);
    /** After the mislabel send-back "Shout at Ann" is keeps working (it passes) and "Whisper to Ann" is new (it fails before the work). */
    const keepsShoutWhisperNew = stepsReply(
      `import { greet } from "../../src/greet.ts";\n${HEAD}const g = greet as (name: string, loud?: boolean, soft?: boolean) => string;\n` +
        `Then("the greeting shouts {string}", (expected: string) => {\n  assert.ok(expected.length > 0);\n});\n` +
        `Then("the greeting whispers {string}", (expected: string) => {\n  assert.equal(g("Ann", false, true), expected);\n});\n`
    );
    const whisper = (goal: string) => task(goal, ["Shout at Ann", "Whisper to Ann"]);
    // Send-back 1 (FR67 mislabel): two red-gate runs in a row show the same sign; the proposer adds a new scenario.
    const id = await approved(api, shoutOnly, [shoutPasses, shoutPasses, shoutAndWhisper]);
    const offered = await waitUntil(api, id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval" && j.proposals.length === 2, "the sent-back proposal waiting for approval");
    expect(kinds(offered).filter((x) => x === "checks_sent_back").length).toBe(1);
    replies.push(
      keepsShoutWhisperNew,
      planOf(whisper("whisper 1")), ...failingAttempt, ...failingAttempt, ...failingAttempt, // send-back 2 (locked check)
      keepsShoutWhisperNew,
      planOf(whisper("whisper 2")), ...failingAttempt, ...failingAttempt, ...failingAttempt, // cap spent: the split
      "{}", "{}", // no usable split
      "{}", "{}", // no usable question: the fixed options
    );
    expect((await api.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await settled(api, id);
    expect(job.waiting_for).toBe("task_question");
    const k = kinds(job);
    expect(k.filter((x) => x === "checks_sent_back").length).toBe(1);
    expect(k.filter((x) => x === "step_definitions_sent_back").length).toBe(1);
    expect(job.locked_check_send_backs.length).toBe(1);
    expect(job.locked_check_send_backs[0].scenario).toBe("Whisper to Ann");
    expect(job.plan.tasks.map((t: any) => t.goal)).toEqual(["whisper 2"]);
    expect(k).toContain("task_split_skipped");
    expect(k.lastIndexOf("task_retry_fresh")).toBeGreaterThan(k.indexOf("step_definitions_sent_back"));
    expect(k.lastIndexOf("task_split_skipped")).toBeGreaterThan(k.lastIndexOf("task_retry_fresh"));
    const lastFailures = job.checks.filter((c: any) => c.exit_status !== 0 && ["lint", "typecheck", "scenarios"].includes(c.check)).slice(-2);
    expect(lastFailures.map((c: any) => c.check)).toEqual(["scenarios", "scenarios"]);
    expect(lastFailures.every((c: any) => c.output.includes("Whisper to Ann"))).toBe(true);
  }, 900000);

  // M51zzq-T4: the rest of AC2 (the full chain runs again during the rewrite) and AC4 (non-scenario failures never fire it).
  const pass = JSON.stringify({ verdict: "pass", reasons: [] });
  const failingReview = (reason: string) => JSON.stringify({ verdict: "fail", reasons: [{ step: "the greeting shouts", reason }] });
  const isReview = (r: any) => r.format?.properties?.verdict !== undefined;
  /** The Then step takes a parameter its expression does not supply (the cucumber callback case: two parameters, one placeholder). */
  const extraParamSteps = stepsReply(`import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string, extra: string) => {\n  assert.equal(loud("Ann", true), expected + extra);\n});\n`);
  const SENT_BACK_FAILURES = [failingAttempt, failingAttempt, failingAttempt];

  it("M51zzq-AC2: the step-definition review runs during the rewrite: a rejection uses an attempt and its reason goes into the next writer request", async () => {
    const api = serverWith("review", { taskTurnCap: 2, taskWallMs: 600_000 }, true);
    const reason = "the step does not check the upper case";
    const id = await approved(api, shoutOnly, [
      goodSteps, pass,
      planOf(task("shout the greeting")),
      ...SENT_BACK_FAILURES.flat(),
      rewrittenSteps, failingReview(reason), // rewrite attempt 1: rejected by the review
      rewrittenSteps, pass, // rewrite attempt 2: accepted
      planOf(task("shout again")),
      edit(GREET_LOUD), finish,
    ]);
    const job = await settled(api, id);
    expect(job.state).toBe("ready_for_sign_off");
    expect(kinds(job).filter((x) => x === "step_definitions_sent_back").length).toBe(1);
    expect(requests.filter(isReview).length).toBe(3);
    const writes = stepDefinitionRequests();
    expect(writes.length).toBe(3);
    expect(userText(writes[1])).toContain("REWRITE OF LOCKED STEP DEFINITIONS");
    expect(userText(writes[2])).toContain("A reviewer read your step definitions and sent them back");
    expect(userText(writes[2])).toContain(reason);
    expect(job.events.filter((e: any) => e.kind === "red_gate").map((e: any) => e.detail)).toEqual(["attempt 1: passed", "attempt 2: passed"]);
    expect(kinds(job).filter((x) => x === "checks_frozen").length).toBe(2);
    expect(job.frozen_checks.files.some((f: any) => f.path === "features/steps/shout.steps.ts")).toBe(true);
  }, 600000);

  it("M51zzq-AC2: the TypeScript extra-parameter refusal applies during the rewrite: it uses an attempt and its reason goes into the next writer request", async () => {
    const api = serverWith("param", { taskTurnCap: 2, taskWallMs: 600_000 });
    const id = await approved(api, shoutOnly, [
      goodSteps,
      planOf(task("shout the greeting")),
      ...SENT_BACK_FAILURES.flat(),
      extraParamSteps, // rewrite attempt 1: refused
      rewrittenSteps,
      planOf(task("shout again")),
      edit(GREET_LOUD), finish,
    ]);
    const job = await settled(api, id);
    expect(job.state).toBe("ready_for_sign_off");
    expect(kinds(job).filter((x) => x === "step_definitions_sent_back").length).toBe(1);
    const checks = job.events.filter((e: any) => e.kind === "step_parameter_check");
    expect(checks.length).toBe(1);
    expect(checks[0].detail).toStartWith("attempt 1: failed");
    const writes = stepDefinitionRequests();
    expect(writes.length).toBe(3);
    expect(userText(writes[2])).toContain("declares 2 parameters but its Cucumber expression supplies 1");
    expect(job.events.filter((e: any) => e.kind === "red_gate").map((e: any) => e.detail)).toEqual(["attempt 1: passed", "attempt 2: passed"]);
  }, 600000);

  /** A reply that puts a file in the job's worktree and then finishes (the turn cap is 2, so it is the first reply of an attempt). */
  const writeThenFinish = (wtName: string, relPath: string, content: string) => () => {
    const dir = join(base, `wt-${wtName}`);
    const [only] = [...new Bun.Glob("*").scanSync({ cwd: dir, onlyFiles: false })];
    writeFileSync(join(dir, only, relPath), content);
    return finish;
  };
  const LINT_ERROR = "export function greet(name: string, loud = false): string {\n  debugger;\n  return loud ? `HELLO, ${name}!` : `Hello, ${name}!`;\n}\n";
  const UNIT_FAIL = 'import { it, expect } from "bun:test";\nit("always fails", () => {\n  expect(1).toBe(2);\n});\n';

  const nonScenario: Array<{ label: string; check: RegExp; file: string; content: string; on: 2 | 3 }> = [
    { label: "lint on attempt 2", check: /^lint$/, file: "src/greet.ts", content: LINT_ERROR, on: 2 },
    { label: "lint on attempt 3", check: /^lint$/, file: "src/greet.ts", content: LINT_ERROR, on: 3 },
    { label: "unit test on attempt 2", check: /^unit$/, file: "src/zz.test.ts", content: UNIT_FAIL, on: 2 },
    { label: "unit test on attempt 3", check: /^unit$/, file: "src/zz.test.ts", content: UNIT_FAIL, on: 3 },
    { label: "typecheck on attempt 3", check: /^typecheck$/, file: "src/greet.ts", content: GREET_TYPE_ERROR, on: 3 },
  ];
  for (const c of nonScenario) {
    it(`M51zzq-AC4: it does not fire when ${c.label} fails instead of the scenario check; the split comes next`, async () => {
      const name = `non-${c.label.replace(/\W+/g, "-")}`;
      const api = serverWith(name, { taskTurnCap: 2, taskWallMs: 600_000 });
      const attempt = (n: number) => (n === c.on ? [writeThenFinish(name, c.file, c.content), finish] : failingAttempt);
      const id = await approved(api, shoutOnly, [
        goodSteps,
        planOf(task("shout the greeting")),
        ...attempt(1), ...attempt(2), ...attempt(3),
        "{}", "{}", // no usable split
        "{}", "{}", // no usable question: the fixed options
      ]);
      const job = await settled(api, id);
      expect(job.waiting_for).toBe("task_question");
      expect(kinds(job)).not.toContain("step_definitions_sent_back");
      expect(kinds(job)).toContain("task_split_skipped");
      expect(job.locked_check_send_backs).toEqual([]);
      const failed = job.checks.filter((c2: any) => c2.exit_status !== 0 && ["lint", "typecheck", "unit", "scenarios"].includes(c2.check)).map((c2: any) => c2.check);
      expect(failed.some((n: string) => c.check.test(n))).toBe(true);
    }, 600000);
  }

  // M51zzq-T5: the comparison is with the latest earlier attempt that reached any check; attempts that reached none are skipped over.
  it("M51zzq-AC1: it fires when attempt 2 ran out of turns before any check and attempts 1 and 3 failed the same scenario; no split first", async () => {
    const api = serverWith("skipped", { taskTurnCap: 2, taskWallMs: 600_000 });
    const id = await approved(api, shoutOnly, [
      goodSteps,
      planOf(task("shout the greeting")),
      ...failingAttempt, // attempt 1: fails the scenario check
      read, read, // attempt 2: out of turns, never reaches a check
      ...failingAttempt, // attempt 3: fails the scenario check on the same scenario
      rewrittenSteps,
      planOf(task("shout again")),
      edit(GREET_LOUD), finish,
    ]);
    const job = await settled(api, id);
    expect(job.state).toBe("ready_for_sign_off");
    const k = kinds(job);
    expect(k.filter((x) => x === "step_definitions_sent_back").length).toBe(1);
    expect(k).not.toContain("task_split");
    expect(k).not.toContain("task_split_skipped");
    expect(k.indexOf("task_retry_fresh")).toBeLessThan(k.indexOf("step_definitions_sent_back"));
    expect(job.locked_check_send_backs.length).toBe(1);
    expect(job.locked_check_send_backs[0].scenario).toBe("Shout at Ann");
    expect(job.locked_check_send_backs[0].reason).toContain("(attempts 1 and 3)");
    const writes = stepDefinitionRequests();
    expect(writes.length).toBe(2);
    expect(userText(writes[1])).toContain('The scenario that kept failing: "Shout at Ann"');
  }, 600000);

  it("M51zzq-AC4: it does not fire when attempt 1 failed one scenario, attempt 2 reached no check and attempt 3 failed a different scenario", async () => {
    const api = serverWith("skipped-different", { taskTurnCap: 2, taskWallMs: 600_000 });
    const id = await approved(api, shoutAndWhisper, [
      bothSteps,
      planOf(task("shout and whisper", ["Shout at Ann", "Whisper to Ann"])),
      edit(GREET_WHISPER_ONLY), finish, // attempt 1: only "Shout at Ann" fails
      read, read, // attempt 2: out of turns
      edit(GREET_SHOUT_ONLY), finish, // attempt 3: only "Whisper to Ann" fails
      "{}", "{}",
      "{}", "{}",
    ]);
    const job = await settled(api, id);
    expect(job.waiting_for).toBe("task_question");
    expect(kinds(job)).not.toContain("step_definitions_sent_back");
    expect(kinds(job)).toContain("task_split_skipped");
    expect(job.locked_check_send_backs).toEqual([]);
  }, 600000);
});
