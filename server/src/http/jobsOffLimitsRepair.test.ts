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
const sendBacks = (job: any) => job.events.filter((e: any) => e.kind === "red_test_send_back");
const LADDER_STEP = (e: any) => e.kind === "task_split" || e.kind === "task_split_skipped" || e.kind === "task_question" || e.kind === "task_retry";
const hasLadderMove = (j: any) => j.events.some(LADDER_STEP) || j.state === "stuck";

const LOUD = "src/loud.test.ts";
const test = (name: string, expected: string, tail = "") =>
  `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("${name}", () => {\n  expect(greet("Ann")).toBe("${expected}");\n});\n${tail}`;
const GOOD_TEST = test("greets hi", "Hi, Ann!");
const task = { goal: "greet with hi", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const greetWith = (marker: string) => edit("src/greet.ts", `export function greet(name: string): string {\n  return \`Hi, \${name}!\`;\n}\n${marker}`);
const projectDir = () => join(base, "root", "demo");
const git = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", "-c", "user.email=t@t", "-c", "user.name=t", ...args], { cwd });
  if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.toString()}`);
};

// The cleared cases finish the job, so the project's own src/greet.test.ts ("Hello, World!") must still pass: greet keeps its
// greeting and gains a loud form, which the locked test asks for (it fails before green, so red holds).
const LOUD_TEST = 'import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\nconst loud = greet as (name: string, loud?: boolean) => string;\ntest("shouts", () => {\n  expect(loud("Ann", true)).toBe("HELLO, ANN!");\n});\n';
const MSG_TEST = LOUD_TEST.replace('toBe("HELLO, ANN!")', 'toBe("HELLO, ANN!", "msg")');
const greetLoud = (marker: string) =>
  edit("src/greet.ts", `export function greet(name: string, loud = false): string {\n  return loud ? \`HELLO, \${name.toUpperCase()}!\` : \`Hello, \${name}!\`;\n}\n${marker}`);
/** A scripted reply that first changes the worktree with fs (something the server's edit action refuses), then answers. */
let currentJob = "";
const doing = (change: (worktree: string) => void, reply: string) => () => {
  change(join(worktreesDir, currentJob));
  return reply;
};
async function run(afterApprove: Array<string | (() => string)>): Promise<string> {
  const id = await approved(afterApprove);
  currentJob = id;
  return id;
}

describe("known fixes first for an off-limits block (FR243 (3))", () => {
  it("setup: a ready TypeScript project whose project typecheck is a script", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    writeFileSync(join(base, "ok.sh"), "exit 0\n");
    writeFileSync(
      join(base, "tc.sh"),
      [
        "bad=0",
        `if grep -q ', "msg")' ${LOUD} 2>/dev/null; then echo "${LOUD}(6,3): error TS2554: Expected 1 arguments, but got 2."; bad=1; fi`,
        `if grep -q TCFAIL src/greet.ts 2>/dev/null; then echo "src/greet.ts(2,3): error TS2322: Type 'number' is not assignable to type 'string'."; bad=1; fi`,
        `if grep -q BADOPT tsconfig.json 2>/dev/null; then echo "tsconfig.json(3,5): error TS6046: Argument for '--target' option must be 'es5' or 'es2022'."; bad=1; fi`,
        `if grep -q JSXNEED src/greet.ts 2>/dev/null && ! grep -q '"jsx"' tsconfig.json; then echo "tsconfig.json(2,5): error TS6046: Argument for '--jsx' option must be 'react-jsx'."; bad=1; fi`,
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
    expect(readFileSync(join(projectDir(), "tsconfig.json"), "utf-8")).not.toContain('"jsx"');
  }, 240000);

  let plainAttempts = 0;
  it("baseline: the same task with no block finishes ready for sign-off in one attempt", async () => {
    const id = await run([planOf(task), edit(LOUD, LOUD_TEST), finish, greetLoud(""), finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    if (job.state !== "ready_for_sign_off") console.error("DEBUG", JSON.stringify(job.events.map((e: any) => e.kind + ": " + String(e.detail ?? "").slice(0, 400))));
    expect(job.state).toBe("ready_for_sign_off");
    expect(blocks(job).length).toBe(0);
    expect(repairs(job).length).toBe(0);
    plainAttempts = attemptsOf(job);
    expect(plainAttempts).toBe(1);
  }, 100000);

  it("cleared case 1: a locked test with a matcher message argument that fails only the typecheck: matcher-message-dropped clears it, no attempt used", async () => {
    const id = await run([planOf(task), edit(LOUD, LOUD_TEST), finish, greetLoud(""), doing((wt) => writeFileSync(join(wt, LOUD), MSG_TEST), finish)]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck" || hasLadderMove(j), "ready_for_sign_off");
    expect(blocks(job).length).toBe(1);
    expect(blocks(job)[0].detail).toContain(LOUD);
    expect(repairs(job).length).toBe(1);
    expect(repairs(job)[0].detail).toBe(`task 1: repair matcher-message-dropped on ${LOUD} (green check): cleared`);
    const ks = kinds(job);
    expect(ks.indexOf("off_limits_repair")).toBeGreaterThan(ks.indexOf("off_limits_block"));
    expect(job.state).toBe("ready_for_sign_off");
    expect(attemptsOf(job)).toBe(plainAttempts);
    expect(ks).not.toContain("task_retry");
    expect(sendBacks(job).length).toBe(0);
    const onDisk = readFileSync(join(job.worktree.path, LOUD), "utf-8");
    expect(onDisk).toContain('toBe("HELLO, ANN!"); // msg');
    expect(job.protected_tests).toEqual([{ path: LOUD, sha256: new Bun.CryptoHasher("sha256").update(onDisk).digest("hex") }]);
  }, 100000);

  it("cleared case 2: a tsconfig.json missing the React settings: react-tsconfig-settings clears it and commits tsconfig.json, no attempt used", async () => {
    const id = await run([planOf(task), edit(LOUD, LOUD_TEST), finish, greetLoud("// JSXNEED\n"), finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck" || hasLadderMove(j), "ready_for_sign_off");
    expect(blocks(job).length).toBe(1);
    expect(blocks(job)[0].detail).toContain("tsconfig.json");
    expect(repairs(job).map((e: any) => e.detail)).toEqual(["task 1: repair react-tsconfig-settings on tsconfig.json (green check): cleared"]);
    expect(job.state).toBe("ready_for_sign_off");
    expect(attemptsOf(job)).toBe(plainAttempts);
    expect(kinds(job)).not.toContain("task_retry");
    expect(JSON.parse(readFileSync(join(job.worktree.path, "tsconfig.json"), "utf-8")).compilerOptions.jsx).toBe("react-jsx");
    const status = Bun.spawnSync(["git", "status", "--porcelain", "tsconfig.json"], { cwd: job.worktree.path }).stdout.toString().trim();
    expect(status).toBe("");
  }, 100000);

  it("not cleared: an invalid tsconfig option no repair fixes: no repair applies and the task goes on as today (T2 case B)", async () => {
    const original = readFileSync(join(projectDir(), "tsconfig.json"), "utf-8");
    writeFileSync(join(projectDir(), "tsconfig.json"), original.replace("{", '{\n  "BADOPT": true,'));
    git(projectDir(), "add", "tsconfig.json");
    git(projectDir(), "commit", "-m", "bad tsconfig");
    try {
      const id = await run([planOf(task), edit(LOUD, GOOD_TEST), finish, greetWith(""), finish, ...IDLE, ...IDLE, ...IDLE, ...IDLE]);
      const job = await waitUntil(id, hasLadderMove, "a ladder step");
      expect(blocks(job).length).toBe(1);
      expect(blocks(job)[0].detail).toContain("tsconfig.json");
      expect(repairs(job).length).toBe(0);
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

  it("the worker cannot open a block: a reply claiming one on an ordinary task-file failure records no block and no repair", async () => {
    const claim = JSON.stringify({ action: "finish", summary: "BLOCKED: tsconfig.json is off-limits, please fix it" });
    const id = await run([planOf(task), edit(LOUD, GOOD_TEST), finish, greetWith("// TCFAIL\n"), claim, ...IDLE, ...IDLE, ...IDLE, ...IDLE]);
    const job = await waitUntil(id, hasLadderMove, "a ladder step");
    expect(blocks(job).length).toBe(0);
    expect(repairs(job).length).toBe(0);
    expect(kinds(job)).toContain("task_retry");
    await stopAsked(id);
  }, 100000);
});
