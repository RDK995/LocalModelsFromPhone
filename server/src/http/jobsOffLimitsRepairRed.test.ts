import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzzzzc-AC3 (FR243 (3), (5), AC242): when a check run is blocked by off-limits files, the server's known repairs run first;
 * one that clears the block leaves the task going on with no attempt used; when none clears it the task goes on as today;
 * the worker cannot open a block.
 */
const base = mkdtempSync(join(tmpdir(), "jobs-offlimitsrepair-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<string | (() => string)> = [];
const fakeOllama = {
  chat: () => {
    const next = replies.shift();
    const content = typeof next === "function" ? next() : next ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content, thinking: "hmm" }, done: true, load_duration: 11, prompt_eval_count: 22, prompt_eval_duration: 33, eval_count: 44, eval_duration: 55 };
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

const configFile = join(base, "projects.json");
setValidToken("t");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 6, redGreen: true } } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) => fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 40000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}; ${JSON.stringify(job.events.map((e: any) => e.kind + ": " + String(e.detail ?? "").slice(0, 200)))}`);
    await Bun.sleep(50);
  }
}

const shout = JSON.stringify({
  feature: "Greeting",
  scenarios: [{ name: "Shout at Ann", given: [{ phrase: "the name {string}", args: ["Ann"] }], when: [{ phrase: "I greet them", args: [] }], then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }] }],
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
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const IDLE = ["{}", "{}", "{}"];

async function approved(afterApprove: Array<string | (() => string)>): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(goodSteps, ...afterApprove);
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
async function stopAsked(id: string): Promise<void> {
  const asked = await waitUntil(id, (j) => j.state === "stuck" || (j.state === "waiting_for_you" && j.waiting_for === "task_question"), "the owner question");
  if (asked.state === "stuck") return;
  const stop = (asked.task_question.options as string[]).findIndex((o) => o.startsWith("Stop"));
  expect(stop).toBeGreaterThanOrEqual(0);
  expect((await post(`/v1/jobs/${id}/task-question`, { choice: stop })).status).toBe(200);
  await waitUntil(id, (j) => j.state === "stuck", "stuck");
}
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const blocks = (job: any) => job.events.filter((e: any) => e.kind === "off_limits_block");
const repairs = (job: any) => job.events.filter((e: any) => e.kind === "off_limits_repair");
const attemptsOf = (job: any) => Math.max(0, ...(job.task_stages ?? []).filter((s: any) => s.task === 0).map((s: any) => s.attempt));
const LADDER_STEP = (e: any) => e.kind === "task_split" || e.kind === "task_split_skipped" || e.kind === "task_question" || e.kind === "task_retry";
const hasLadderMove = (j: any) => j.events.some(LADDER_STEP) || j.state === "stuck";
async function run(afterApprove: Array<string | (() => string)>): Promise<string> {
  const id = await approved(afterApprove);
  return id;
}
const LOUD = "src/loud.test.ts";
const LOUD_TEST = 'import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\nconst loud = greet as (name: string, loud?: boolean) => string;\ntest("shouts", () => {\n  expect(loud("Ann", true)).toBe("HELLO, ANN!");\n});\n';
const task = { goal: "greet loudly", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const greetLoud = (marker: string) =>
  edit("src/greet.ts", `export function greet(name: string, loud = false): string {\n  return loud ? \`HELLO, \${name.toUpperCase()}!\` : \`Hello, \${name}!\`;\n}\n${marker}`);
const projectDir = () => join(base, "root", "demo");
const git = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", "-c", "user.email=t@t", "-c", "user.name=t", ...args], { cwd });
  if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.toString()}`);
  return r.stdout.toString();
};
const redFailed = (job: any) => (job.task_stages ?? []).filter((s: any) => s.task === 0 && s.stage === "red" && s.result === "failed");
const redRejections = (job: any) => job.events.filter((e: any) => e.kind === "check_failed" && /^task 1: /.test(e.detail) && /typecheck/i.test(e.detail));
/** The event kinds up to and including the first ladder step, without the repair records. */
const kindsToLadder = (job: any): string[] => {
  const ks = kinds(job).filter((k) => k !== "off_limits_repair");
  const at = job.events.filter((e: any) => e.kind !== "off_limits_repair").findIndex(LADDER_STEP);
  return at < 0 ? ks : ks.slice(0, at + 1);
};
/** Commits a tsconfig.json change in the project (jobs branch from it), runs `body`, then puts the original back. */
async function withTsconfig(change: (original: string) => string, body: () => Promise<void>): Promise<void> {
  const original = readFileSync(join(projectDir(), "tsconfig.json"), "utf-8");
  writeFileSync(join(projectDir(), "tsconfig.json"), change(original));
  git(projectDir(), "add", "tsconfig.json");
  git(projectDir(), "commit", "-m", "tsconfig for the case");
  try {
    await body();
  } finally {
    writeFileSync(join(projectDir(), "tsconfig.json"), original);
    git(projectDir(), "add", "tsconfig.json");
    git(projectDir(), "commit", "-m", "restore tsconfig");
  }
}
const BADOPT = (original: string) => original.replace("{", '{\n  "BADOPT": true,');

describe("known fixes first at the red stage, and a repair that does not clear the block leaves nothing behind (FR243 (2), (3))", () => {
  it("setup: a ready TypeScript project whose red-stage typecheck of the test file is a script", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    writeFileSync(join(base, "ok.sh"), "exit 0\n");
    // The red typecheck of the test file ($1): every line names the test file, so the red check's gate keeps it.
    writeFileSync(
      join(base, "rtc.sh"),
      [
        'f="$1"; bad=0',
        `if grep -q JSXNEED "$f" && ! grep -q '"jsx"' tsconfig.json; then echo "tsconfig.json(2,5): error TS6046: Argument for '--jsx' option must be 'react-jsx'. Checking $f."; bad=1; fi`,
        `if grep -q BADOPT tsconfig.json; then echo "tsconfig.json(3,5): error TS6046: Argument for '--target' option must be 'es5' or 'es2022'. Checking $f."; bad=1; fi`,
        `if grep -q TASKPTR "$f" && grep -q '"jsx"' tsconfig.json; then echo "src/greet.ts(2,3): error TS2322: Type 'number' is not assignable to type 'string'. Checking $f."; bad=1; fi`,
        "exit $bad",
        "",
      ].join("\n"),
    );
    const cfg = JSON.parse(readFileSync(configFile, "utf-8"));
    cfg.projects[0].commands.lint = `sh ${join(base, "ok.sh")}`;
    cfg.projects[0].commands.typecheck = `sh ${join(base, "ok.sh")}`;
    cfg.projects[0].commands.lint_file = `sh ${join(base, "ok.sh")} {file}`;
    cfg.projects[0].commands.typecheck_file = `sh ${join(base, "rtc.sh")} {file}`;
    writeFileSync(configFile, JSON.stringify(cfg));
    expect(readFileSync(join(projectDir(), "tsconfig.json"), "utf-8")).not.toContain('"jsx"');
  }, 240000);

  let plainAttempts = 0;
  it("baseline: the same task with no block finishes ready for sign-off in one attempt", async () => {
    const id = await run([planOf(task), edit(LOUD, LOUD_TEST), finish, greetLoud(""), finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(job.state).toBe("ready_for_sign_off");
    expect(blocks(job).length).toBe(0);
    expect(repairs(job).length).toBe(0);
    plainAttempts = attemptsOf(job);
    expect(plainAttempts).toBe(1);
  }, 100000);

  it("red-stage cleared: a red typecheck blocked only by tsconfig.json lacking the React settings: react-tsconfig-settings clears it, red passes, no attempt used", async () => {
    const id = await run([planOf(task), edit(LOUD, `${LOUD_TEST}// JSXNEED\n`), finish, greetLoud(""), finish, ...IDLE, ...IDLE]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck" || hasLadderMove(j), "ready_for_sign_off");
    expect(blocks(job).length).toBe(1);
    expect(blocks(job)[0].detail).toBe("task 1: the typecheck check is blocked: every failure is in tsconfig.json, which the task may not change");
    expect(repairs(job).map((e: any) => e.detail)).toEqual(["task 1: repair react-tsconfig-settings on tsconfig.json (typecheck check): cleared"]);
    const ks = kinds(job);
    expect(ks.indexOf("off_limits_repair")).toBeGreaterThan(ks.indexOf("off_limits_block"));
    expect(job.state).toBe("ready_for_sign_off");
    expect(attemptsOf(job)).toBe(plainAttempts);
    expect(redFailed(job).length).toBe(0);
    expect(redRejections(job).length).toBe(0);
    expect(ks).not.toContain("task_retry");
    expect(JSON.parse(readFileSync(join(job.worktree.path, "tsconfig.json"), "utf-8")).compilerOptions.jsx).toBe("react-jsx");
    expect(git(job.worktree.path, "log", "--format=%s")).toContain("ken-code: known repair react-tsconfig-settings");
  }, 100000);

  let todayKinds: string[] = [];
  it("baseline for not cleared: a red typecheck blocked by an invalid tsconfig option no repair applies to goes on as today", async () => {
    await withTsconfig(BADOPT, async () => {
      const id = await run([planOf(task), edit(LOUD, LOUD_TEST), finish, ...IDLE, ...IDLE, ...IDLE, ...IDLE]);
      const job = await waitUntil(id, hasLadderMove, "a ladder step");
      expect(blocks(job).length).toBe(1);
      expect(repairs(job).length).toBe(0);
      expect(kinds(job)).toContain("task_retry");
      todayKinds = kindsToLadder(job);
      await stopAsked(id);
    });
  }, 100000);

  it("not cleared rolls back: the React-settings merge changes tsconfig.json but an invalid option still blocks: no repair commit and tsconfig.json as before", async () => {
    await withTsconfig(BADOPT, async () => {
      const before = readFileSync(join(projectDir(), "tsconfig.json"), "utf-8");
      const id = await run([planOf(task), edit(LOUD, `${LOUD_TEST}// JSXNEED\n`), finish, ...IDLE, ...IDLE, ...IDLE, ...IDLE]);
      const job = await waitUntil(id, hasLadderMove, "a ladder step");
      expect(repairs(job).map((e: any) => e.detail)).toEqual(["task 1: repair react-tsconfig-settings on tsconfig.json (typecheck check): not cleared"]);
      expect(readFileSync(join(job.worktree.path, "tsconfig.json"), "utf-8")).toBe(before);
      expect(git(job.worktree.path, "log", "--format=%s")).not.toContain("known repair");
      expect(git(job.worktree.path, "status", "--porcelain", "tsconfig.json").trim()).toBe("");
      expect(kindsToLadder(job)).toEqual(todayKinds);
      expect(attemptsOf(job)).toBe(1);
      await stopAsked(id);
      const stuck = (await (await get(`/v1/jobs/${id}`)).json()) as any;
      expect(stuck.state).toBe("stuck");
    });
  }, 100000);

  it("re-run points at a changeable file: after the repair the red typecheck fails in a task file: cleared, the ordinary red rejection, one attempt", async () => {
    const id = await run([planOf(task), edit(LOUD, `${LOUD_TEST}// JSXNEED TASKPTR\n`), finish, ...IDLE, ...IDLE, ...IDLE, ...IDLE]);
    const job = await waitUntil(id, hasLadderMove, "a ladder step");
    expect(repairs(job).map((e: any) => e.detail)).toEqual(["task 1: repair react-tsconfig-settings on tsconfig.json (typecheck check): cleared"]);
    expect(kinds(job)).toContain("task_retry");
    expect(redFailed(job).filter((s: any) => s.attempt === 1).length).toBe(1);
    expect(redRejections(job).length).toBe(1);
    expect(attemptsOf(job)).toBe(1);
    expect(git(job.worktree.path, "log", "--format=%s")).toContain("ken-code: known repair react-tsconfig-settings");
    await stopAsked(id);
  }, 100000);
});
