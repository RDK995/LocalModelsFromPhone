import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzzzzc-AC2 (FR243 (1), (2), (5), AC242): the first check run whose every failure points at a file the task may not
 * change records one off_limits_block job event, naming the check and the file; the task otherwise carries on as before.
 */
const base = mkdtempSync(join(tmpdir(), "jobs-offlimitsblock-"));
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
const sendBacks = (job: any) => job.events.filter((e: any) => e.kind === "red_test_send_back");
const LADDER_STEP = (e: any) => e.kind === "task_split" || e.kind === "task_split_skipped" || e.kind === "task_question" || e.kind === "task_retry";
const hasLadderMove = (j: any) => j.events.some(LADDER_STEP) || j.state === "stuck";

const LOUD = "src/loud.test.ts";
const test = (name: string, expected: string, tail = "") =>
  `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("${name}", () => {\n  expect(greet("Ann")).toBe("${expected}");\n});\n${tail}`;
const BAD_TEST = test("greets hi", "Hi, Ann!", "// TCFAIL\n");
const FIXED_TEST = test("greets hi again", "Hi, Ann!");
const GOOD_TEST = test("greets hi", "Hi, Ann!");
const task = { goal: "greet with hi", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const greetWith = (marker: string) => edit("src/greet.ts", `export function greet(name: string): string {\n  return \`Hi, \${name}!\`;\n}\n${marker}`);
const projectDir = () => join(base, "root", "demo");
const git = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", "-c", "user.email=t@t", "-c", "user.name=t", ...args], { cwd });
  if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.toString()}`);
};

describe("an off-limits block is recorded at the first check run that shows it (FR243)", () => {
  it("setup: a ready TypeScript project whose project typecheck is a script", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    writeFileSync(join(base, "ok.sh"), "exit 0\n");
    writeFileSync(
      join(base, "tc.sh"),
      [
        "bad=0",
        `if grep -q TCFAIL ${LOUD} 2>/dev/null; then echo "${LOUD}(7,3): error TS2345: Argument of type 'number' is not assignable to parameter of type 'string'."; bad=1; fi`,
        `if grep -q TCFAIL src/greet.ts 2>/dev/null; then echo "src/greet.ts(2,3): error TS2322: Type 'number' is not assignable to type 'string'."; bad=1; fi`,
        `if grep -q BADOPT tsconfig.json 2>/dev/null; then echo "tsconfig.json(3,5): error TS6046: Argument for '--target' option must be 'es5' or 'es2022'."; bad=1; fi`,
        `if grep -q TCSRV src/greet.ts 2>/dev/null; then echo "test/happydom.ts(1,1): error TS2304: Cannot find name 'GlobalRegistrator'."; bad=1; fi`,
        "exit $bad",
        "",
      ].join("\n"),
    );
    const cfg = JSON.parse(readFileSync(configFile, "utf-8"));
    cfg.projects[0].commands.lint = `sh ${join(base, "ok.sh")}`;
    cfg.projects[0].commands.typecheck = `sh ${join(base, "tc.sh")}`;
    cfg.projects[0].commands.lint_file = `sh ${join(base, "ok.sh")} {file}`;
    cfg.projects[0].commands.typecheck_file = `sh ${join(base, "ok.sh")}`;
    writeFileSync(configFile, JSON.stringify(cfg));
  }, 240000);

  it("case A: a locked red test that fails only the typecheck: a block naming the green check and the test file, before the send-back, once", async () => {
    const id = await approved([planOf(task), edit(LOUD, BAD_TEST), finish, greetWith(""), finish, edit(LOUD, FIXED_TEST), finish, greetWith(""), finish, ...IDLE]);
    const job = await waitUntil(id, (j) => kinds(j).filter((k: string) => k === "red_passed").length === 2, "the second red");
    expect(blocks(job).length).toBe(1);
    expect(blocks(job)[0].detail).toContain("task 1");
    expect(blocks(job)[0].detail).toContain("green");
    expect(blocks(job)[0].detail).toContain(LOUD);
    const ks = kinds(job);
    expect(ks.indexOf("off_limits_block")).toBeGreaterThan(ks.indexOf("check_failed"));
    expect(ks.indexOf("off_limits_block")).toBeLessThan(ks.indexOf("red_test_send_back"));
    // control flow as before: one send-back, no ladder step
    expect(sendBacks(job).length).toBe(1);
    expect(ks).not.toContain("task_retry");
    await stopAsked(id);
  }, 100000);

  it("case C: an error in a file the server writes: a block naming that file at the first such run", async () => {
    const id = await approved([planOf(task), edit(LOUD, GOOD_TEST), finish, greetWith("// TCSRV\n"), finish, ...IDLE, ...IDLE, ...IDLE, ...IDLE]);
    const job = await waitUntil(id, hasLadderMove, "a ladder step");
    expect(blocks(job).length).toBe(1);
    expect(blocks(job)[0].detail).toContain("test/happydom.ts");
    expect(blocks(job)[0].detail).toContain("green");
    const ks = kinds(job);
    expect(ks.indexOf("off_limits_block")).toBeGreaterThan(ks.indexOf("check_failed"));
    expect(ks.indexOf("off_limits_block")).toBeLessThan(ks.indexOf("task_retry"));
    expect(sendBacks(job).length).toBe(0);
    expect(ks).toContain("task_retry");
    await stopAsked(id);
  }, 100000);

  it("negative: an ordinary failing green attempt that points at a task file records no block", async () => {
    const id = await approved([planOf(task), edit(LOUD, GOOD_TEST), finish, greetWith("// TCFAIL\n"), finish, ...IDLE, ...IDLE, ...IDLE, ...IDLE]);
    const job = await waitUntil(id, hasLadderMove, "a ladder step");
    expect(blocks(job).length).toBe(0);
    expect(sendBacks(job).length).toBe(0);
    expect(kinds(job)).toContain("task_retry");
    await stopAsked(id);
  }, 100000);

  it("case B: a type error only in tsconfig.json: a block naming tsconfig.json at the first such run", async () => {
    const original = readFileSync(join(projectDir(), "tsconfig.json"), "utf-8");
    writeFileSync(join(projectDir(), "tsconfig.json"), original.replace("{", '{\n  "BADOPT": true,'));
    git(projectDir(), "add", "tsconfig.json");
    git(projectDir(), "commit", "-m", "bad tsconfig");
    try {
      const id = await approved([planOf(task), edit(LOUD, GOOD_TEST), finish, greetWith(""), finish, ...IDLE, ...IDLE, ...IDLE, ...IDLE]);
      const job = await waitUntil(id, hasLadderMove, "a ladder step");
      expect(blocks(job).length).toBe(1);
      expect(blocks(job)[0].detail).toContain("tsconfig.json");
      const ks = kinds(job);
      expect(ks.indexOf("off_limits_block")).toBeGreaterThan(ks.indexOf("check_failed"));
      expect(ks.indexOf("off_limits_block")).toBeLessThan(ks.indexOf("task_retry"));
      expect(sendBacks(job).length).toBe(0);
      await stopAsked(id);
    } finally {
      writeFileSync(join(projectDir(), "tsconfig.json"), original);
      git(projectDir(), "add", "tsconfig.json");
      git(projectDir(), "commit", "-m", "restore tsconfig");
    }
  }, 100000);
});
