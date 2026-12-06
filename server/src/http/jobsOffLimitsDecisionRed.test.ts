import { describe, it, expect, afterAll } from "bun:test";
import { createHash } from "crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzzzzd-C1 F3 (FR243 (2), (4)): a red-stage check run of a task blocked only by an off-limits file (here tsconfig.json with an
 * invalid option the red typecheck reports) that no known repair clears opens the task's one review-model decision at the end of that
 * red attempt. Allow makes tsconfig.json the task's from the next attempt on (also in the red stage); keep leaves its edit refused.
 */
const base = mkdtempSync(join(tmpdir(), "jobs-offlimitsdecisionred-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const JOB = "job-model-x";
const REVIEW = "review-model-y";
const replies: Array<string | (() => string)> = [];
const reviewReplies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  tags: async () => ({ models: [{ name: JOB, size: 1, details: {} }, { name: REVIEW, size: 2, details: {} }] }),
  chat: (request: any) => {
    requests.push(request);
    const next = request.model === REVIEW ? reviewReplies.shift() : replies.shift();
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
const jobsDir = join(base, "jobs-a");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { jobModel: { ok: true, model: JOB, numCtx: 8192, reviewModel: REVIEW }, scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir: join(base, "worktrees-a"), taskLimits: { taskAttemptCap: 6, redGreen: true, taskTurnCap: 8 } },
});
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) => fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 150000;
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
const editPart = (path: string, search: string, replace: string) => JSON.stringify({ action: "edit", path, search, replace });
const finish = JSON.stringify({ action: "finish", summary: "done" });

let currentJobId = "";
const readJob = () => JSON.parse(readFileSync(join(jobsDir, `${currentJobId}.json`), "utf-8"));
const decisions = (job: any) => job.events.filter((e: any) => e.kind === "off_limits_decision");
/**
 * The worker's replies in two phases: `pre` until the job holds its off-limits decision (padded with idle replies), then `post`
 * (each entry may be a function, called when the worker is asked). Robust to how many turns an attempt takes before the decision.
 */
function phased(pre: string[], post: Array<string | (() => string)>, n = 60): Array<() => string> {
  let i = 0;
  let j = 0;
  const next = (): string => {
    if (decisions(readJob()).length === 0) return pre[i++] ?? "{}";
    const r = post[j++] ?? "{}";
    return typeof r === "function" ? r() : r;
  };
  return Array.from({ length: n }, () => next);
}

async function approved(afterApprove: Array<string | (() => string)>, review: string[]): Promise<string> {
  replies.length = 0;
  reviewReplies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(goodSteps, ...afterApprove);
  reviewReplies.push(...review);
  requests.length = 0;
  currentJobId = job.id;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
async function stopAsked(id: string): Promise<any> {
  const asked = await waitUntil(id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off" || (j.state === "waiting_for_you" && j.waiting_for === "task_question"), "the owner question");
  if (asked.state !== "waiting_for_you") return asked;
  const stop = (asked.task_question.options as string[]).findIndex((o) => o.startsWith("Stop"));
  expect(stop).toBeGreaterThanOrEqual(0);
  expect((await post(`/v1/jobs/${id}/task-question`, { choice: stop })).status).toBe(200);
  return waitUntil(id, (j) => j.state === "stuck", "stuck");
}
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const settled = (j: any) => j.state !== "running" && j.state !== "planning" && j.state !== "queued";
const verdict = (v: string, reason: string) => JSON.stringify({ verdict: v, reason });
const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const lockOf = (job: any, path: string): string | undefined => (job.protected_tests ?? []).find((t: any) => t.path === path)?.sha256;
const changedEvents = (job: any) => job.events.filter((e: any) => e.kind === "off_limits_file_changed");
/** Every worker-facing text sent after `from` (request index), joined. */
const workerText = (from = 0, to = requests.length) => requests.slice(from, to).filter((r) => r.model === JOB).map((r) => r.messages.map((m: any) => String(m.content)).join("\n")).join("\n");
/** The "Files you may change" lists the worker was shown in requests [from, to). */
const fileLists = (from = 0, to = requests.length): string[] =>
  [...workerText(from, to).matchAll(/Files you may change \(this job's files\): ([^\n]*)\n/g)].map((m) => m[1]);
const decisionRequestIndex = () => requests.findIndex((r) => r.model === REVIEW);

const LOUD = "src/loud.test.ts";
const LOUD_TEST = 'import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\nconst loud = greet as (name: string, loud?: boolean) => string;\ntest("shouts", () => {\n  expect(loud("Ann", true)).toBe("HELLO, ANN!");\n});\n';
/** The locked red test with a type error only it has (the tc.sh stub reports it at LOUD): no known repair fixes it. */
const LOUD_TYPE_BAD = `${LOUD_TEST}// TCFAIL\n`;
/** A rewrite for the same scenario: different bytes, fails first on the plain greet, passes the red gate. */
const LOUD_REWRITTEN = 'import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\nconst loud = greet as (name: string, loud?: boolean) => string;\ntest("shouts at Ann", () => {\n  const shouted = loud("Ann", true);\n  expect(shouted).toBe("HELLO, ANN!");\n});\n';
/** Passes before the code is written (turned down at red, never locked). */
const PASSES_AT_ONCE = 'import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("plain", () => {\n  expect(greet("Ann")).toBe("Hello, Ann!");\n});\n';
const greetLoud = edit("src/greet.ts", "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n");
const task = { goal: "greet loudly", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const QUIET = "src/quiet.test.ts";
const QUIET_GOOD = 'import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("hey", () => {\n  expect(greet("")).toBe("Hello, friend!");\n});\n';
const QUIET_CODE = edit("src/greet.ts", 'export function greet(name: string, loud = false): string {\n  const who = name === "" ? "friend" : name;\n  return loud ? `HELLO, ${who.toUpperCase()}!` : `Hello, ${who}!`;\n}\n');
const quietTask = { goal: "a friendlier greeting", files: ["src/greet.ts"], test_file: QUIET, unit_test_command: `bun test ${QUIET}`, scenarios: [] };
const BAD_LINE = '\n  "BADOPT": true,';
/** The project's good tsconfig.json text, set while withBadTsconfig runs (tsconfig.json is short, so edits send it whole). */
let goodTsconfig = "";
const fixTsconfig = () => edit("tsconfig.json", goodTsconfig);
const touchPackage = editPart("package.json", "{", '{\n  "x-off-limits": true,');

const projectDir = () => join(base, "root", "demo");
const git = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", "-c", "user.email=t@t", "-c", "user.name=t", ...args], { cwd });
  if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.toString()}`);
  return r.stdout.toString();
};
/** Runs `body` with a committed tsconfig.json no known repair fixes (an invalid option), then restores it. */
async function withBadTsconfig(body: () => Promise<void>): Promise<void> {
  const original = readFileSync(join(projectDir(), "tsconfig.json"), "utf-8");
  goodTsconfig = original;
  writeFileSync(join(projectDir(), "tsconfig.json"), original.replace("{", `{${BAD_LINE}`));
  git(projectDir(), "add", "tsconfig.json");
  git(projectDir(), "commit", "-m", "bad tsconfig");
  try {
    await body();
  } finally {
    writeFileSync(join(projectDir(), "tsconfig.json"), original);
    git(projectDir(), "add", "tsconfig.json");
    git(projectDir(), "commit", "-m", "restore tsconfig");
  }
}
/** The files of task `n`'s commit (from its task_committed event), read in the job's worktree. */
function taskCommitFiles(job: any, n: number): string[] {
  const ev = job.events.find((e: any) => e.kind === "task_committed" && String(e.detail).startsWith(`task ${n}: `));
  expect(ev).toBeDefined();
  const short = String(ev.detail).slice(`task ${n}: `.length).trim();
  return git(job.worktree.path, "show", "--name-only", "--format=", short).split("\n").filter((l) => l.trim() !== "");
}
const notTaskFile = (file: string) => `Rejected: "${file}" is not one of this task's files`;

describe("the review model's decision on an uncleared red-stage off-limits block (FR243 (4))", () => {
  it("setup: a ready TypeScript project whose red-stage typecheck of the test file is a script", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    writeFileSync(join(base, "ok.sh"), "exit 0\n");
    // The red typecheck of the test file ($1): the line names the test file, so the red check's gate keeps it.
    writeFileSync(
      join(base, "rtc.sh"),
      [
        'f="$1"; bad=0',
        `if grep -q BADOPT tsconfig.json; then echo "tsconfig.json(3,5): error TS6046: Argument for '--target' option must be 'es5' or 'es2022'. Checking $f."; bad=1; fi`,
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
  }, 240000);

  it("allow on tsconfig.json after a red-stage block: one decision by the review model at the red attempt's end; the next red attempt's tsconfig.json edit is accepted and in the task commit", async () => {
    await withBadTsconfig(async () => {
      const reason = "the option is invalid";
      const id = await approved([planOf(task), ...phased([edit(LOUD, LOUD_TEST), finish], [fixTsconfig, edit(LOUD, LOUD_TEST), finish, greetLoud, finish])], [verdict("allow", reason)]);
      const first = await waitUntil(id, (j) => kinds(j).includes("task_retry") || j.state !== "running", "a retry");
      // the decision came at the end of the first (red) attempt, before its retry
      expect(decisions(first).length).toBe(1);
      expect(decisions(first)[0].detail).toBe(`task 1: decided by the review model on tsconfig.json (typecheck check): allow: ${reason}`);
      const k = kinds(first);
      expect(k.indexOf("off_limits_block")).toBeGreaterThanOrEqual(0);
      expect(k.indexOf("off_limits_decision")).toBeGreaterThan(k.indexOf("off_limits_block"));
      expect(k.indexOf("off_limits_decision")).toBeLessThan(k.indexOf("task_retry"));
      expect(k.indexOf("red_passed")).toBe(-1);
      const calls = first.model_calls.filter((c: any) => c.step === "off_limits_decision");
      expect(calls.length).toBe(1);
      expect(calls[0].model).toBe(REVIEW);
      expect(requests.filter((r) => r.model === REVIEW).length).toBe(1);
      const job = await waitUntil(id, settled, "settled");
      expect(job.state).toBe("ready_for_sign_off");
      expect(decisions(job).length).toBe(1);
      const files1 = taskCommitFiles(job, 1);
      expect(files1).toContain("tsconfig.json");
      expect(readFileSync(join(job.worktree.path, "tsconfig.json"), "utf-8")).not.toContain("BADOPT");
      expect(changedEvents(job).map((e: any) => e.detail)).toEqual(["task 1: changed tsconfig.json, allowed by the review model's decision"]);
      expect(workerText(decisionRequestIndex())).not.toContain(notTaskFile("tsconfig.json"));
    });
  }, 240000);

  it("keep on tsconfig.json after a red-stage block: the next red attempt's tsconfig.json edit is still refused; still one decision", async () => {
    await withBadTsconfig(async () => {
      const id = await approved([planOf(task), ...phased([edit(LOUD, LOUD_TEST), finish], [fixTsconfig, edit(LOUD, LOUD_TEST), finish, "{}", "{}", "{}"])], [verdict("keep", "the code is at fault")]);
      await waitUntil(id, (j) => kinds(j).includes("task_retry") || j.state !== "running", "a retry");
      const done = await stopAsked(id);
      expect(decisions(done).length).toBe(1);
      expect(decisions(done)[0].detail).toBe("task 1: decided by the review model on tsconfig.json (typecheck check): keep: the code is at fault");
      const at = decisionRequestIndex();
      expect(at).toBeGreaterThan(0);
      expect(workerText(at)).toContain(notTaskFile("tsconfig.json"));
      expect(changedEvents(done).length).toBe(0);
      expect(kinds(done)).not.toContain("red_passed");
      expect(done.state).not.toBe("ready_for_sign_off");
    });
  }, 240000);
});
