import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import type { TaskLimits } from "../jobs/jobs";

/**
 * FR71 / M45-AC1, M45-AC2: a task that keeps failing climbs the ladder (retry with the real failure output,
 * retry from the last commit in a fresh conversation, one planner split, a multiple-choice question to the owner), and the job becomes
 * stuck only at the task attempt cap, the job time budget, or when the same scenario fails across tasks.
 * A stuck job shows the failing check, its trimmed output and the steps tried, and keeps its branch,
 * commits and worktree.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-ladder-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<string | (() => string)> = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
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

function serverWith(name: string, limits: TaskLimits) {
  const server = createServer({
    ollama: fakeOllama,
    port: 0,
    projects: { configFile },
    jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, `jobs-${name}`), worktreesDir: join(base, `wt-${name}`), taskLimits: { clock: () => clockMs, ...limits } },
  });
  servers.push(server);
  return { server, jobsDir: join(base, `jobs-${name}`), ...apiOf(() => server.port) };
}
const apiOf = (port: () => number | undefined) => ({
  post: (path: string, body?: unknown) =>
    fetch(`http://127.0.0.1:${port()}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
  get: (path: string) => fetch(`http://127.0.0.1:${port()}${path}`, { headers: auth }),
});
type Api = ReturnType<typeof apiOf>;

async function waitUntil(api: Api, id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await api.get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-4), job.model_calls.slice(-3)])}`);
    await Bun.sleep(50);
  }
}
const waitingForQuestion = (api: Api, id: string) =>
  waitUntil(api, id, (j) => (j.state === "waiting_for_you" && j.waiting_for === "task_question") || j.state === "stuck" || j.state === "ready_for_sign_off", "waiting for a task question");

const shout = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }],
    },
  ],
});
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const goodSteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const task = (goal: string, scenarios = ["Shout at Ann"]) => ({ goal, files: ["src/greet.ts"], unit_test_command: "bun test", scenarios });
const planOf = (...tasks: ReturnType<typeof task>[]) => JSON.stringify({ tasks });
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
/** Loud, but forgets the upper case: the scenario fails ("HELLO, Ann!"), the kit's unit test still passes. */
const GREET_BROKEN = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name}!` : `Hello, ${name}!`;\n}\n";
const fix = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const brk = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_BROKEN });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const read = JSON.stringify({ action: "read", path: "src/greet.ts", start_line: 1, end_line: 2 });

async function approved(api: Api, afterApprove: Array<string | (() => string)>): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(api, job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(goodSteps, ...afterApprove);
  requests.length = 0;
  expect((await api.post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const planRequests = () => requests.filter((r) => r.format?.properties?.tasks);
const questionRequests = () => requests.filter((r) => r.format?.properties?.question);
const firstUser = (r: any) => r.messages.find((m: any) => m.role === "user").content as string;
const kinds = (job: any) => job.events.map((e: any) => e.kind);
const LADDER = new Set(["task_retry", "task_retry_fresh", "task_split", "task_question", "task_question_answered"]);
const ladderKinds = (job: any) => kinds(job).filter((k: string) => LADDER.has(k));
const gitOut = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString();
function expectKept(job: any) {
  expect(existsSync(job.worktree.path)).toBe(true);
  expect(gitOut(job.worktree.path, "branch", "--list", job.worktree.branch)).toContain(job.worktree.branch);
  expect(gitOut(job.worktree.path, "log", "--format=%s")).toContain("ken-code: checks frozen");
}

describe("a failing task climbs the FR71 ladder (M45-AC1, M45-AC2)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("retry with the failure output, retry from the last commit in a fresh conversation, a split, a question answered through the API, then attempt 5; the cap makes it stuck", async () => {
    const L = serverWith("ladder", { taskTurnCap: 1, taskWallMs: 600_000 });
    const split = planOf(task("make greet take a loud flag"), task("tidy greet", []));
    const question = JSON.stringify({ question: "The greeting task keeps failing. How should I go on?", options: ["Rewrite greet from scratch", "Stop the job"] });
    // M51zzq (owner OK 2026-10-23): attempt 2 fails the typecheck, not the scenario check, so FR71's locked-check rung (the retry and
    // the fresh retry failing on the same scenario) does not fire and this test still climbs to the split. With one turn per attempt
    // the type error is put in the job's worktree just before the worker's finish; attempt 3 starts again from the last commit.
    const typeErrorThenFinish = () => {
      const [only] = [...new Bun.Glob("*").scanSync({ cwd: join(base, "wt-ladder"), onlyFiles: false })];
      writeFileSync(join(base, "wt-ladder", only, "src/greet.ts"), 'export function greet(name: string): string {\n  const n: number = name;\n  return `${n}`;\n}\n');
      return finish;
    };
    const id = await approved(L, [planOf(task("shout the greeting")), finish, typeErrorThenFinish, finish, split, finish, question]);
    const waiting = await waitingForQuestion(L, id);
    expect(waiting.state).toBe("waiting_for_you");
    expect(waiting.waiting_for).toBe("task_question");
    expect(waiting.task_question).toMatchObject({ task: 0, question: "The greeting task keeps failing. How should I go on?", options: ["Rewrite greet from scratch", "Stop the job"], decision: null });
    expect(ladderKinds(waiting)).toEqual(["task_retry", "task_retry_fresh", "task_split", "task_question"]);

    const w = workerRequests();
    expect(w.length).toBe(4);
    // attempt 1: no failure yet, thinking off
    expect(firstUser(w[0])).not.toContain("The previous attempt failed:");
    expect(w[0].think).toBe(false);
    // attempt 2: fresh conversation carrying the real failure output (the scenarios check), thinking off
    expect(w[1].messages.length).toBe(2);
    expect(firstUser(w[1])).toContain("The previous attempt failed:");
    expect(firstUser(w[1])).toContain("scenarios check failed");
    expect(w[1].think).toBe(false);
    // attempt 3: the same, from the task's last commit, thinking off
    expect(firstUser(w[2])).toContain("The previous attempt failed:");
    expect(w[2].think).toBe(false);
    // the split: one planner call with thinking off, naming the task
    const plans = planRequests();
    expect(plans.length).toBe(2);
    expect(plans[1].think).toBe(false);
    expect(firstUser(plans[1])).toContain("shout the greeting");
    expect(waiting.plan.tasks.map((t: any) => t.goal)).toEqual(["make greet take a loud flag", "tidy greet"]);
    expect(waiting.task_splits[0].original.goal).toBe("shout the greeting");
    expect(waiting.task_splits[0].into.map((t: any) => t.goal)).toEqual(["make greet take a loud flag", "tidy greet"]);
    // attempt 4 is the first subtask's first run: thinking off, with the parent's failure output
    expect(firstUser(w[3])).toContain("Goal: make greet take a loud flag");
    expect(firstUser(w[3])).toContain("The previous attempt failed:");
    expect(w[3].think).toBe(false);
    expect(questionRequests().length).toBe(1);

    // a bad choice is 400; the job keeps waiting
    for (const body of [{ choice: 2 }, { choice: -1 }, { choice: "0" }, {}]) {
      const r = await L.post(`/v1/jobs/${id}/task-question`, body);
      expect(r.status).toBe(400);
      expect(((await r.json()) as any).error).toBe("invalid_request");
    }
    expect((await L.post(`/v1/jobs/no-such-job/task-question`, { choice: 0 })).status).toBe(404);

    // FR75: a copy of this record under a restarted server becomes interrupted, the question unanswered
    const restartDir = join(base, "jobs-ladder-restart");
    mkdirSync(restartDir, { recursive: true });
    writeFileSync(join(restartDir, `${id}.json`), readFileSync(join(L.jobsDir, `${id}.json`), "utf-8"));
    const restarted = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: restartDir, worktreesDir: join(base, "wt-restart") } });
    try {
      const r = apiOf(() => restarted.port);
      const interrupted = (await (await r.get(`/v1/jobs/${id}`)).json()) as any;
      expect(interrupted.state).toBe("interrupted");
      expect(interrupted.waiting_for).toBeNull();
      expect(interrupted.task_question.decision.kind).toBe("unanswered");
      expect(interrupted.events.at(-1).kind).toBe("interrupted");
      expect((await r.post(`/v1/jobs/${id}/task-question`, { choice: 0 })).status).toBe(409);
    } finally {
      restarted.stop(true);
    }

    // waiting time does not count: an hour passes before the owner answers
    clockMs += 3_600_000;
    replies.push(finish);
    const answered = await L.post(`/v1/jobs/${id}/task-question`, { choice: 0 });
    expect(answered.status).toBe(200);
    const running = (await answered.json()) as any;
    expect(running.state).toBe("running");
    expect(running.waiting_for).toBeNull();
    expect(running.task_question.decision).toMatchObject({ choice: 0, option: "Rewrite greet from scratch" });

    const job = await waitUntil(L, id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off", "stuck");
    expect(job.state).toBe("stuck");
    const all = workerRequests();
    expect(all.length).toBe(5);
    expect(firstUser(all[4])).toContain("The owner chose: Rewrite greet from scratch");
    expect(all[4].think).toBe(false);
    expect(ladderKinds(job)).toEqual(["task_retry", "task_retry_fresh", "task_split", "task_question", "task_question_answered"]);
    // the attempt cap (5), not the time budget, made it stuck; the stuck view says why
    expect(job.stuck.reason).toContain("5 attempts");
    expect(job.stuck.failing_check).toBe("scenarios");
    expect(job.stuck.output).toContain("scenarios check failed");
    expect(job.stuck.output.length).toBeLessThanOrEqual(2000);
    expect(job.stuck.steps_tried.length).toBeGreaterThanOrEqual(5);
    expect(job.stuck.steps_tried.join("\n")).toContain("last commit");
    expect(job.stuck.steps_tried.join("\n")).toContain("split");
    expect(job.stuck.steps_tried.join("\n")).toContain("Rewrite greet from scratch");
    expect(kinds(job).at(-1)).toBe("stuck");
    expectKept(job);

    // a stuck job is not waiting for a question: 409 wrong_state
    const wrong = await L.post(`/v1/jobs/${id}/task-question`, { choice: 0 });
    expect(wrong.status).toBe(409);
    expect(((await wrong.json()) as any).error).toBe("wrong_state");
  }, 240000);

  it("an invalid split twice goes straight to the question; an invalid question twice gives fixed options; 'Stop the job' makes it stuck", async () => {
    const L = serverWith("fallback", { taskTurnCap: 1, taskWallMs: 600_000 });
    const badSplit = planOf(task("one only"));
    const id = await approved(L, [planOf(task("shout the greeting")), "{}", "{}", "{}", badSplit, "not json", "{}", "{}"]);
    const waiting = await waitingForQuestion(L, id);
    expect(waiting.waiting_for).toBe("task_question");
    expect(waiting.task_question.options).toEqual(["Try once more", "Stop the job"]);
    expect(waiting.plan.tasks.map((t: any) => t.goal)).toEqual(["shout the greeting"]);
    expect(waiting.task_splits ?? []).toEqual([]);
    expect(planRequests().length).toBe(3);
    expect(workerRequests().length).toBe(3);
    expect(ladderKinds(waiting)).toEqual(["task_retry", "task_retry_fresh", "task_question"]);
    expect(kinds(waiting)).toContain("task_split_skipped");

    const r = await L.post(`/v1/jobs/${id}/task-question`, { choice: 1 });
    expect(r.status).toBe(200);
    const job = await waitUntil(L, id, (j) => j.state === "stuck", "stuck");
    expect(workerRequests().length).toBe(3);
    expect(job.stuck.reason).toContain("Stop the job");
    expect(job.stuck.steps_tried.join("\n")).toContain("Stop the job");
    expectKept(job);
  }, 240000);

  it("M51l-AC1: a split whose unit_test_command the allow-list refuses is accepted with the command replaced and the replacement recorded", async () => {
    const L = serverWith("splitallow", { taskTurnCap: 1, taskWallMs: 600_000 });
    const refused = (goal: string, scenarios?: string[]) => ({ ...task(goal, scenarios), unit_test_command: "npx jest src/greet.test.ts" });
    const badSplit = planOf(refused("make greet take a loud flag"), refused("tidy greet", []));
    const id = await approved(L, [planOf(task("shout the greeting")), "{}", "{}", "{}", badSplit, "{}", "{}", "{}"]);
    const waiting = await waitingForQuestion(L, id);
    const plans = planRequests();
    expect(plans.length).toBe(2);
    // the planner is no longer told which unit test commands are allowed: the server fills the command in
    expect(plans[0].messages[0].content).not.toContain("bun test");
    expect(plans[1].messages[0].content).not.toContain("bun test");
    expect(firstUser(plans[1])).not.toContain("rejected");
    const splitCalls = waiting.model_calls.filter((c: any) => c.step === "split");
    expect(splitCalls[0].outcome).toBe("ok");
    expect(waiting.task_splits.length).toBe(1);
    expect(waiting.task_splits[0].into[0].unit_test_command).toBe("");
    expect(waiting.task_splits[0].into[1].unit_test_command).toBe("");
    const added = waiting.events.filter((e: any) => e.kind === "plan_test_file_added");
    expect(added.length).toBe(1);
    expect(added[0].detail).toContain("task 1");
    expect(added[0].detail).toContain("task 2");
    expect(added[0].detail).toContain("command (the project's own unit tests)");
  }, 240000);

  it("the job time budget makes the job stuck; the earlier task's commit is kept", async () => {
    const B = serverWith("budget", { taskTurnCap: 2, taskWallMs: 600_000, jobBudgetMs: 10_000 });
    const spend = () => {
      clockMs += 10_000;
      return finish;
    };
    const id = await approved(B, [planOf(task("shout the greeting"), task("tidy greet", [])), finish, read, fix, spend]);
    const job = await waitUntil(B, id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off" || j.state === "waiting_for_you", "stuck");
    expect(job.state).toBe("stuck");
    expect(workerRequests().length).toBe(4);
    expect(job.stuck.reason).toContain("time budget");
    expect(job.stuck.failing_check).toBe("scenarios");
    expect(job.stuck.output).toContain("scenarios check failed");
    expect(job.stuck.steps_tried.length).toBeGreaterThanOrEqual(1);
    expect(ladderKinds(job)).toEqual(["task_retry"]);
    expectKept(job);
    expect(gitOut(job.worktree.path, "log", "--format=%s")).toContain("ken-code: task 1: shout the greeting");
  }, 240000);

  it("the same scenario failing in three different tasks makes the job stuck at once", async () => {
    const B = serverWith("same", { taskTurnCap: 2, taskWallMs: 600_000 });
    const id = await approved(B, [
      planOf(task("first"), task("second"), task("third")),
      finish, read, fix, finish, // task 1: fails Shout at Ann, then passes
      brk, finish, fix, finish, // task 2: fails Shout at Ann, then passes
      brk, finish, // task 3: fails Shout at Ann: the third task
    ]);
    const job = await waitUntil(B, id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off" || j.state === "waiting_for_you", "stuck");
    expect(job.state).toBe("stuck");
    expect(workerRequests().length).toBe(10);
    expect(job.stuck.reason).toContain("Shout at Ann");
    expect(job.stuck.reason).toContain("3 different tasks");
    expect(job.stuck.failing_check).toBe("scenarios");
    expect(job.stuck.output).toContain("scenarios check failed");
    expect(job.stuck.steps_tried.length).toBeGreaterThanOrEqual(1);
    expect(ladderKinds(job)).toEqual(["task_retry", "task_retry"]);
    expectKept(job);
    const log = gitOut(job.worktree.path, "log", "--format=%s");
    expect(log).toContain("ken-code: task 1: first");
    expect(log).toContain("ken-code: task 2: second");
  }, 240000);
});
