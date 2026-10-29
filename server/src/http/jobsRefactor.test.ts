import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { MAX_REFACTOR_TURNS } from "../jobs/jobModel";
import type { TaskLimits } from "../jobs/jobs";

const base = mkdtempSync(join(tmpdir(), "jobs-refactor-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<string | (() => string)> = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
    const next = replies.shift();
    const content = typeof next === "function" ? next() : next ?? "{}";
    return (async function* () {
      yield {
        message: { role: "assistant", content, thinking: "hmm" },
        done: true,
        load_duration: 11,
        prompt_eval_count: 22,
        prompt_eval_duration: 33,
        eval_count: 44,
        eval_duration: 55,
      };
    })();
  },
} as unknown as OllamaStateClient;

// FR41 log lines go to console.log as JSON; keep them, pass nothing else through quietly.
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
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
// M63q T1 (FR118 Refactor): red/green rule and the refactor stage on. The limits object is shared so a test can change a limit.
const limits: TaskLimits = { taskAttemptCap: 3, redGreen: true, refactor: true };
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: limits } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}`);
    await Bun.sleep(50);
  }
}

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
      // red until src/greet.ts gets a loud mode: greet(name, true) must shout
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const extraSteps = JSON.stringify({
  files: [
    ...JSON.parse(goodSteps).files,
    { path: "features/steps/unused.steps.ts", content: "export const unused = 1;\n" },
  ],
});
const wt = () => join(worktreesDir, currentJobId);
// a short or new file is rewritten whole (FR68): an empty search means the whole new text
const edit = (path: string, search: string, replace: string) =>
  JSON.stringify(search === "" ? { action: "edit", path, content: replace } : { action: "edit", path, search, replace });
const finish = JSON.stringify({ action: "finish", summary: "done" });
/** The edit that makes the "Shout at Ann" scenario pass while the unit test still passes. */
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fix = edit("src/greet.ts", "", GREET_LOUD);

/** Create a job, approve it, script the replies from the step definitions on. Returns the job id. */
let currentJobId = "";
async function approved(afterApprove: Array<string | (() => string)>): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(goodSteps, ...afterApprove);
  requests.length = 0;
  logLines.length = 0;
  currentJobId = job.id;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
async function approvedWith(steps: string, afterApprove: Array<string | (() => string)>): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(steps, ...afterApprove);
  requests.length = 0;
  currentJobId = job.id;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const planRequests = () => requests.filter((r) => r.format?.properties?.tasks);
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const kinds = (job: any) => job.events.map((e: any) => e.kind);
const checksOf = (job: any) => job.checks.map((c: any) => `${c.check}:${c.exit_status === 0 ? "ok" : "fail"}`);
const gitCount = (cwd: string, rev = "HEAD") => Number(Bun.spawnSync(["git", "rev-list", "--count", rev], { cwd }).stdout.toString().trim());
const lastUser = (r: any) => r.messages[r.messages.length - 1].content as string;

const gitOut = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString().trim();
/** A scripted reply that first changes the worktree with fs (something the server's edit action refuses), then answers. */
const doing = (change: () => void, reply: string) => () => {
  change();
  return reply;
};
const guards = (job: any) => job.checks.filter((c: any) => c.check === "guard");
const frozenCount = (job: any) => gitCount(job.worktree.path, job.frozen_checks.commit);


const LOUD = "src/loud.test.ts";
const testBody = (call: string, expected: string) =>
  `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect(${call}).toBe("${expected}");\n});\n`;
const PASSING_TEST = testBody('greet("Ann")', "Hello, Ann!");
const FAILING_TEST = testBody('(greet as (n: string, l?: boolean) => string)("Ann", true)', "HELLO, ANN!");
const LINT_ERROR_TEST = `${FAILING_TEST}\ndebugger;\n`;
// a typecheck error only: the module it imports is not written yet; at run time the import fails, so the test is red
const MISSING_IMPORT_TEST = `import { expect, test } from "bun:test";\nimport { shout } from "./shout.ts";\n\ntest("loud", () => {\n  expect(shout("Ann")).toBe("HELLO, ANN!");\n});\n`;
const sourceTask = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const sourcePlan = planOf(sourceTask);
const sha = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex");
const reds = (job: any) => job.checks.filter((c: any) => c.check === "red");
const checkFailedEvents = (job: any): string[] => job.events.filter((e: any) => e.kind === "check_failed").map((e: any) => e.detail as string);
const worktreeFile = (job: any, path: string) => readFileSync(join(job.worktree.path, path), "utf-8");


const READ = JSON.stringify({ action: "read", path: "src/greet.ts", start_line: 1, end_line: 3 });
/** The same behaviour as GREET_LOUD, written with a named constant. */
const GREET_TIDY =
  "export function greet(name: string, loud = false): string {\n  const upper = name.toUpperCase();\n  return loud ? `HELLO, ${upper}!` : `Hello, ${name}!`;\n}\n";
const GREET_BROKEN = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name}!` : `Hello, ${name}!`;\n}\n";
const refactorRequests = () => workerRequests().filter((r) => lastUser(r).toLowerCase().includes("refactor stage") || r.messages.some((m: any) => m.role === "user" && String(m.content).toLowerCase().includes("refactor stage")));
const events = (job: any, kind: string) => job.events.filter((e: any) => e.kind === kind);

describe("refactor after green in the task loop (FR118)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("the default turn cap is MAX_REFACTOR_TURNS (4)", () => {
    expect(MAX_REFACTOR_TURNS).toBe(4);
  });

  it("M63q-AC1: a kept tidy-up is checked again and committed as a second commit holding only the task file", async () => {
    const id = await approved([sourcePlan, edit(LOUD, "", FAILING_TEST), finish, fix, finish, edit("src/greet.ts", "", GREET_TIDY), finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const wtp = job.worktree.path;
    expect(gitCount(wtp)).toBe(frozenCount(job) + 2);
    expect(gitOut(wtp, "log", "-1", "--format=%s")).toBe("ken-code: task 1 refactor: shout the greeting");
    expect(gitOut(wtp, "show", "--name-only", "--format=", "HEAD")).toBe("src/greet.ts");
    expect(gitOut(wtp, "show", "--name-only", "--format=", "HEAD~1").split("\n").sort()).toEqual(["src/greet.ts", LOUD]);
    expect(worktreeFile(job, "src/greet.ts")).toBe(GREET_TIDY);
    expect(worktreeFile(job, LOUD)).toBe(FAILING_TEST);
    const kept = events(job, "refactor_kept");
    expect(kept.length).toBe(1);
    expect(kept[0].detail).toBe(`task 1: ${gitOut(wtp, "rev-parse", "--short=7", "HEAD")}`);
    // red 2 calls, green 2 calls, refactor 2 calls
    expect(workerRequests().length).toBe(6);
    const first = lastUser(workerRequests()[4]);
    expect(first.toLowerCase()).toContain("refactor stage");
    expect(first).toContain("src/greet.ts");
    expect(first).toContain(LOUD);
    // the checks ran again after the tidy-up, recorded against task 0
    expect(job.checks.filter((c: any) => c.check === "unit" && c.task === 0).length).toBe(2);
    expect(gitOut(wtp, "status", "--porcelain")).toBe("");
  }, 240000);

  it("M63q-AC1: the default cap ends a refactor that never finishes after exactly 4 model calls; nothing changed means nothing is run or committed", async () => {
    delete limits.refactorTurnCap;
    const id = await approved([sourcePlan, edit(LOUD, "", FAILING_TEST), finish, fix, finish, READ, READ, READ, READ, READ, READ]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(workerRequests().length).toBe(4 + MAX_REFACTOR_TURNS);
    expect(events(job, "refactor_unchanged").map((e: any) => e.detail)).toEqual(["task 1"]);
    expect(gitCount(job.worktree.path)).toBe(frozenCount(job) + 1);
    expect(job.checks.filter((c: any) => c.check === "unit").length).toBe(1);
  }, 240000);

  it("M63q-AC1: refactorTurnCap 2 gives exactly 2 refactor calls, then the broken tidy-up is thrown away", async () => {
    limits.refactorTurnCap = 2;
    try {
      const id = await approved([sourcePlan, edit(LOUD, "", FAILING_TEST), finish, fix, finish, edit("src/greet.ts", "", GREET_BROKEN), READ, READ, READ]);
      const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
      expect(workerRequests().length).toBe(4 + 2);
      expect(events(job, "refactor_thrown_away").length).toBe(1);
      expect(events(job, "refactor_kept").length).toBe(0);
      expect(worktreeFile(job, "src/greet.ts")).toBe(GREET_LOUD);
      expect(gitCount(job.worktree.path)).toBe(frozenCount(job) + 1);
    } finally {
      delete limits.refactorTurnCap;
    }
  }, 240000);

  it("M63q-AC2: a tidy-up that breaks the unit test is thrown away; the task is not failed or retried", async () => {
    const id = await approved([sourcePlan, edit(LOUD, "", FAILING_TEST), finish, fix, finish, edit("src/greet.ts", "", GREET_BROKEN), finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const wtp = job.worktree.path;
    expect(worktreeFile(job, "src/greet.ts")).toBe(GREET_LOUD);
    expect(gitOut(wtp, "status", "--porcelain")).toBe("");
    expect(gitCount(wtp)).toBe(frozenCount(job) + 1);
    expect(gitOut(wtp, "log", "-1", "--format=%s")).toBe("ken-code: task 1: shout the greeting");
    const thrown = events(job, "refactor_thrown_away");
    expect(thrown.length).toBe(1);
    expect(thrown[0].detail.startsWith("task 1: ")).toBe(true);
    expect(events(job, "refactor_kept").length).toBe(0);
    // one green worker conversation only: no extra attempt (red 2 + green 2 + refactor 2 calls)
    expect(workerRequests().length).toBe(6);
    expect(events(job, "task_checked").length).toBe(1);
    expect(job.checks.some((c: any) => c.check === "unit" && c.exit_status !== 0 && c.task === 0)).toBe(true);
  }, 240000);

  it("M63q-AC1: a tidy-up that edits the protected test file is thrown away and the test keeps its red content", async () => {
    const tamper = doing(() => writeFileSync(join(wt(), LOUD), `${FAILING_TEST}// tampered\n`), finish);
    const id = await approved([sourcePlan, edit(LOUD, "", FAILING_TEST), finish, fix, finish, edit("src/greet.ts", "", GREET_TIDY), tamper]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(worktreeFile(job, LOUD)).toBe(FAILING_TEST);
    expect(worktreeFile(job, "src/greet.ts")).toBe(GREET_LOUD);
    expect(events(job, "refactor_thrown_away").length).toBe(1);
    expect(events(job, "refactor_kept").length).toBe(0);
    expect(gitCount(job.worktree.path)).toBe(frozenCount(job) + 1);
    expect(gitOut(job.worktree.path, "status", "--porcelain")).toBe("");
    expect(job.protected_tests).toEqual([{ path: LOUD, sha256: sha(FAILING_TEST) }]);
    expect(workerRequests().length).toBe(6);
  }, 240000);

  it("M63q-AC1: a file the tidy-up created is deleted when it is thrown away", async () => {
    const stray = doing(() => writeFileSync(join(wt(), "src/stray.ts"), "export const x = 1;\n"), finish);
    const id = await approved([sourcePlan, edit(LOUD, "", FAILING_TEST), finish, fix, finish, stray]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(existsSync(join(job.worktree.path, "src/stray.ts"))).toBe(false);
    expect(events(job, "refactor_thrown_away").length).toBe(1);
    expect(gitOut(job.worktree.path, "status", "--porcelain")).toBe("");
  }, 240000);

  it("M63q-AC1: a config-only task has no refactor; the source task after it does", async () => {
    const config = { goal: "note the greeting", files: ["notes.md"], test_file: "", unit_test_command: "bun test", scenarios: [] };
    const id = await approved([planOf(config, sourceTask), edit("notes.md", "", "greeting notes\n"), finish, edit(LOUD, "", FAILING_TEST), finish, fix, finish, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(events(job, "refactor_unchanged").map((e: any) => e.detail)).toEqual(["task 2"]);
    expect(refactorRequests().length).toBe(1);
    expect(gitCount(job.worktree.path)).toBe(frozenCount(job) + 2);
  }, 240000);

  it("M63q-AC1: with the option off there is no refactor conversation", async () => {
    limits.refactor = false;
    try {
      const id = await approved([sourcePlan, edit(LOUD, "", FAILING_TEST), finish, fix, finish, finish]);
      const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
      expect(workerRequests().length).toBe(4);
      expect(refactorRequests().length).toBe(0);
      expect(kinds(job).filter((k: string) => k.startsWith("refactor_"))).toEqual([]);
    } finally {
      limits.refactor = true;
    }
  }, 240000);

  it("M63q-AC1: an old-rule job (no task rule) has no refactor conversation", async () => {
    limits.redGreen = false;
    let id = "";
    try {
      const oldTask = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] };
      id = await approved([planOf(oldTask), fix, finish, finish]);
    } finally {
      limits.redGreen = true;
    }
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(job.task_rule).toBeUndefined();
    expect(workerRequests().length).toBe(2);
    expect(refactorRequests().length).toBe(0);
    expect(kinds(job).filter((k: string) => k.startsWith("refactor_"))).toEqual([]);
  }, 240000);
});
