import { describe, it, expect, afterAll } from "bun:test";
import { createHash } from "crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { disputeDecidedDetail } from "../jobs/redRules";

// FR223 / AC222: a locked red test that two green attempts fail the same way against is disputed once; a fixed rule that finds it
// wrong sends it back to red for a new test (which must fail first and pass the red gate before it is locked); otherwise it stays locked.

const base = mkdtempSync(join(tmpdir(), "jobs-reddispute-"));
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
// red/green job rule on; four turns per attempt. Server A allows six attempts per task, server B three.
function makeServer(tag: string, taskAttemptCap: number) {
  const dirs = { jobsDir: join(base, `jobs-${tag}`), worktreesDir: join(base, `worktrees-${tag}`) };
  const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, disputeReview: false, ...dirs, taskLimits: { taskAttemptCap, redGreen: true, taskTurnCap: 4 } } });
  afterAll(() => server.stop(true));
  return { server, ...dirs };
}
const serverA = makeServer("a", 6);
const serverB = makeServer("b", 3);
let active = serverA;
const jobsDir = () => active.jobsDir;
const url = (p: string) => `http://127.0.0.1:${active.server.port}${p}`;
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
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const edit = (path: string, search: string, replace: string) =>
  JSON.stringify(search === "" ? { action: "edit", path, content: replace } : { action: "edit", path, search, replace });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";

let currentJobId = "";
async function approved(afterApprove: Array<string | (() => string)>): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(goodSteps, ...afterApprove);
  requests.length = 0;
  currentJobId = job.id;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const lastUser = (r: any) => r.messages.at(-1).content as string;
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
// after approval, waiting_for_you is an owner question: the job has settled for these tests (and fails their state checks fast).
const settled = (j: any) => j.state !== "running" && j.state !== "planning";
const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const lockOf = (job: any, path: string): string | undefined => (job.protected_tests ?? []).find((t: any) => t.path === path)?.sha256;
const opened = (job: any) => job.events.filter((e: any) => e.kind === "red_test_dispute");
const decided = (job: any) => job.events.filter((e: any) => e.kind === "red_test_dispute_decided");

/** What the server held when the worker was asked for its next reply. */
interface Seen {
  testExists: boolean;
  lock: string | undefined;
  feedback: string;
  kinds: string[];
}
function peeker(path: string) {
  const seen: Seen[] = [];
  const at = (reply: string) => () => {
    const job = JSON.parse(readFileSync(join(jobsDir(), `${currentJobId}.json`), "utf-8"));
    seen.push({ testExists: existsSync(join(job.worktree.path, path)), lock: lockOf(job, path), feedback: lastUser(requests[requests.length - 1]), kinds: kinds(job) });
    return reply;
  };
  return { seen, at };
}

const LOUD = "src/loud.test.ts";
const LOUD_CALL = '(greet as (n: string, l?: boolean) => string)("Ann", true)';
const CLEAN = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect(${LOUD_CALL}).toBe("HELLO, ANN!");\n});\n`;
const OUTSIDE_FILE = join(base, "shout-word.txt");
/** Reads a file outside the project (rule dispute-reads-outside). */
const OUTSIDE = `import { expect, test } from "bun:test";\nimport { readFileSync } from "fs";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  const word = readFileSync("${OUTSIDE_FILE}", "utf-8").trim();\n  expect(${LOUD_CALL}).toBe(\`\${word}, ANN!\`);\n});\n`;
/** Reads a project file that does not exist and that no task creates (rule dispute-needs-missing-file). */
const MISSING = `import { expect, test } from "bun:test";\nimport { readFileSync } from "fs";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  const word = readFileSync("fixtures/shout-word", "utf-8").trim();\n  expect(${LOUD_CALL}).toBe(\`\${word}, ANN!\`);\n});\n`;
/** Fails on its assertion before the code exists, then crashes on its own top-level code once the code is written (rule dispute-crash-before-assertion). */
const CRASHY = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ndeclare const shoutHelper: () => void;\nif (${LOUD_CALL} === "HELLO, ANN!") shoutHelper();\n\ntest("loud", () => {\n  expect(${LOUD_CALL}).toBe("HELLO, ANN!");\n});\n`;
/** Passes before the code is written (turned down at red). */
const PASSES_AT_ONCE = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("plain", () => {\n  expect(greet("Ann")).toBe("Hello, Ann!");\n});\n`;
/** Fails but uses none of the task's files (turned down by the red gate). */
const USES_NO_TASK_FILE = `import { expect, test } from "bun:test";\n\ntest("loud", () => {\n  expect(Math.max(1, 2)).toBe(3);\n});\n`;
const plain = (word: string) => edit("src/greet.ts", "", `export function greet(name: string): string {\n  return \`${word}, \${name}!\`;\n}\n`);
const GREEN = edit("src/greet.ts", "", GREET_LOUD);
const task = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const QUIET = "src/quiet.test.ts";
/** Checks the same expression as CLEAN against another fixed value (rule dispute-contradicts-locked-check). */
const QUIET_BAD = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("hey", () => {\n  expect(${LOUD_CALL}).toBe("HEY, ANN!");\n});\n`;
const QUIET_GOOD = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("hey", () => {\n  expect(greet("")).toBe("Hello, friend!");\n});\n`;
const QUIET_CODE = edit("src/greet.ts", "", 'export function greet(name: string, loud = false): string {\n  const who = name === "" ? "friend" : name;\n  return loud ? `HELLO, ${who.toUpperCase()}!` : `Hello, ${who}!`;\n}\n');
const quietTask = { goal: "a friendlier greeting", files: ["src/greet.ts"], test_file: QUIET, unit_test_command: `bun test ${QUIET}`, scenarios: [] };
const refused = edit(LOUD, "", CLEAN + "\n// changed\n");
const WRONG = "wrong: the test is unlocked and a new red test is written for the same scenario";
/** Attempt 1 ends at the 4-turn cap (red write, red finish, two green finishes) with the locked test failing on its answer (M63zzzzzzd-C2: the dispute opens there). */
const firstGreenFailure = (test: string) => [edit(LOUD, "", test), finish, finish, finish];

/** The checks every rule-decided dispute shares: one opened, one decided by `rule` as wrong, the test back to red, a new test locked. */
function expectWrongAndRewritten(job: any, rule: string, path: string, oldLock: string | undefined, atRed: Seen, newTest: string) {
  expect(opened(job).length).toBe(1);
  expect(decided(job).length).toBe(1);
  expect(decided(job)[0].detail).toContain(`decided by ${rule}`);
  expect(decided(job)[0].detail).toContain(WRONG);
  expect(oldLock).toBeDefined();
  // back at red: the test file was removed and unlocked, the feedback is the rule's row feedback
  expect(atRed.testExists).toBe(false);
  expect(atRed.lock).toBeUndefined();
  expect(atRed.feedback).toContain(`The locked test ${path} was found wrong (${rule})`);
  expect(atRed.feedback).toContain("Write a new red test for the same scenario");
  // the new test failed first, passed the red gate and is locked with its new sha256
  const k = kinds(job);
  expect(k.lastIndexOf("red_passed")).toBeGreaterThan(k.indexOf("red_test_dispute_decided"));
  expect(lockOf(job, path)).toBe(sha(newTest));
  expect(lockOf(job, path)).not.toBe(oldLock);
  expect(job.state).toBe("ready_for_sign_off");
}

describe("the red-test dispute (FR223)", () => {
  it("setup: a ready TypeScript project and a file outside it", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    writeFileSync(OUTSIDE_FILE, "HELLO\n");
  }, 240000);

  it("AC1, AC3, AC4: two green attempts with the same failure open one dispute; no rule decides, the test stays locked and the ladder goes on", async () => {
    active = serverA;
    const p = peeker(LOUD);
    const id = await approved([planOf(task), edit(LOUD, "", CLEAN), finish, finish, p.at(finish), finish, finish, finish, p.at(GREEN), finish]);
    const job = await waitUntil(id, settled, "settled");
    expect(job.state).toBe("ready_for_sign_off");
    expect(opened(job).length).toBe(1);
    expect(opened(job)[0].detail).toStartWith(`task 1: green attempt 1 ended still failing on an assertion against the locked test ${LOUD}: `);
    expect(opened(job)[0].detail).toContain("HELLO, ANN!");
    expect(decided(job).length).toBe(1);
    expect(decided(job)[0].detail).toBe(disputeDecidedDetail(1, LOUD, null));
    expect(decided(job)[0].detail).toContain("decided by none");
    expect(decided(job)[0].detail).toContain("undecided: the test stays locked");
    // the lock is the same before the dispute (attempt 2) and after it (the fresh retry)
    expect(p.seen.length).toBe(2);
    expect(p.seen[0].lock).toBe(sha(CLEAN));
    expect(p.seen[1].lock).toBe(sha(CLEAN));
    expect(p.seen[0].kinds).not.toContain("red_test_dispute");
    // the ladder went on exactly as without the dispute: the fresh retry follows it, no send-back
    const k = kinds(job);
    expect(k.indexOf("red_test_dispute")).toBeLessThan(k.indexOf("red_test_dispute_decided"));
    expect(k.indexOf("red_test_dispute_decided")).toBeLessThan(k.indexOf("task_retry_fresh"));
    expect(k.filter((x) => x === "task_retry").length).toBe(1);
    expect(k).not.toContain("red_test_send_back");
    expect(k.filter((x) => x === "red_passed").length).toBe(1);
  }, 240000);

  it("AC1: no dispute when the failure differs between the two attempts", async () => {
    active = serverA;
    const id = await approved([planOf(task), edit(LOUD, "", CLEAN), finish, finish, finish, plain("Hi"), finish, finish, finish, GREEN, finish]);
    const job = await waitUntil(id, settled, "settled");
    expect(job.state).toBe("ready_for_sign_off");
    expect(opened(job).length).toBe(1);
    expect(decided(job).length).toBe(1);
    expect(kinds(job)).toContain("task_retry_fresh");
  }, 240000);

  it("AC2 (dispute-reads-outside): the wrong test is unlocked and a new red test is written, fails first and is locked", async () => {
    active = serverA;
    const locked = peeker(LOUD);
    const red = peeker(LOUD);
    const id = await approved([planOf(task), edit(LOUD, "", OUTSIDE), finish, finish, locked.at(finish), red.at(edit(LOUD, "", CLEAN)), finish, GREEN, finish]);
    const job = await waitUntil(id, settled, "settled");
    expectWrongAndRewritten(job, "dispute-reads-outside", LOUD, locked.seen[0].lock, red.seen[0], CLEAN);
    expect(decided(job)[0].detail).toContain(OUTSIDE_FILE);
    expect(locked.seen[0].lock).toBe(sha(OUTSIDE));
    // the dispute used no ladder step: no fresh retry, split or question
    for (const kind of ["task_retry_fresh", "task_split", "task_split_skipped", "task_question", "red_test_send_back"]) expect(kinds(job)).not.toContain(kind);
  }, 240000);

  it("AC2 (dispute-needs-missing-file): a rewritten test that passes at once is not locked; the next one that fails first is", async () => {
    active = serverA;
    const locked = peeker(LOUD);
    const red = peeker(LOUD);
    const after = peeker(LOUD);
    const id = await approved([planOf(task), edit(LOUD, "", MISSING), finish, finish, finish, locked.at(finish), finish, finish, red.at(edit(LOUD, "", PASSES_AT_ONCE)), finish, after.at(edit(LOUD, "", CLEAN)), finish, GREEN, finish]);
    const job = await waitUntil(id, settled, "settled");
    expectWrongAndRewritten(job, "dispute-needs-missing-file", LOUD, locked.seen[0].lock, red.seen[0], CLEAN);
    expect(decided(job)[0].detail).toContain("fixtures/shout-word");
    // the test that passed at once was turned down at red and not locked
    expect(after.seen[0].lock).toBeUndefined();
    expect(job.task_stages.filter((s: any) => s.stage === "red" && s.result === "failed").length).toBe(1);
    expect(kinds(job).filter((x) => x === "red_passed").length).toBe(2);
  }, 240000);

  it("AC2 (dispute-crash-before-assertion): a rewritten test that fails the red gate is not locked; the next one is", async () => {
    active = serverA;
    const locked = peeker(LOUD);
    const red = peeker(LOUD);
    const after = peeker(LOUD);
    const id = await approved([planOf(task), edit(LOUD, "", CRASHY), finish, GREEN, finish, locked.at(finish), finish, finish, red.at(edit(LOUD, "", USES_NO_TASK_FILE)), finish, after.at(edit(LOUD, "", CLEAN)), finish, GREEN, finish]);
    const job = await waitUntil(id, settled, "settled");
    expectWrongAndRewritten(job, "dispute-crash-before-assertion", LOUD, locked.seen[0].lock, red.seen[0], CLEAN);
    expect(decided(job)[0].detail).toContain("shoutHelper");
    expect(after.seen[0].lock).toBeUndefined();
    expect(job.task_stages.filter((s: any) => s.stage === "red" && s.result === "failed").length).toBe(1);
    expect(kinds(job).filter((x) => x === "red_passed").length).toBe(2);
  }, 240000);

  it("AC2 (dispute-contradicts-locked-check): a test that contradicts another task's locked test is rewritten; the other lock is kept", async () => {
    active = serverA;
    const locked = peeker(QUIET);
    const red = peeker(QUIET);
    const id = await approved([
      planOf(task, quietTask), edit(LOUD, "", CLEAN), finish, GREEN, finish,
      edit(QUIET, "", QUIET_BAD), finish, finish, locked.at(finish),
      red.at(edit(QUIET, "", QUIET_GOOD)), finish, QUIET_CODE, finish,
    ]);
    const job = await waitUntil(id, settled, "settled");
    expectWrongAndRewritten(job, "dispute-contradicts-locked-check", QUIET, locked.seen[0].lock, red.seen[0], QUIET_GOOD);
    expect(decided(job)[0].detail).toContain(LOUD);
    expect(opened(job)[0].detail).toStartWith(`task 2: green attempt 1 ended still failing on an assertion against the locked test ${QUIET}: `);
    expect(lockOf(job, LOUD)).toBe(sha(CLEAN));
  }, 240000);

  it("FR223: each task has its own dispute: task 1's does not stop task 2 from opening one", async () => {
    active = serverA;
    const id = await approved([
      planOf(task, quietTask), edit(LOUD, "", CLEAN), finish, finish, finish, finish, finish, finish, GREEN, finish,
      edit(QUIET, "", QUIET_BAD), finish, finish, finish,
      edit(QUIET, "", QUIET_GOOD), finish, QUIET_CODE, finish,
    ]);
    const job = await waitUntil(id, settled, "settled");
    expect(job.state).toBe("ready_for_sign_off");
    expect(opened(job).length).toBe(2);
    expect(opened(job)[0].detail).toStartWith(`task 1: green attempt 1 ended still failing on an assertion against the locked test ${LOUD}: `);
    expect(opened(job)[1].detail).toStartWith(`task 2: green attempt 1 ended still failing on an assertion against the locked test ${QUIET}: `);
    expect(decided(job).length).toBe(2);
  }, 240000);

  it("FR223: two tasks sharing one test file each open their own dispute: task 1's undecided one does not stop task 2's", async () => {
    active = serverA;
    const sharedTask = { ...quietTask, test_file: LOUD, unit_test_command: `bun test ${LOUD}` };
    const id = await approved([
      planOf(task, sharedTask), edit(LOUD, "", CLEAN), finish, finish, finish, finish, finish, finish, GREEN, finish,
      edit(LOUD, "", QUIET_GOOD), finish, finish, finish, finish, finish, finish, QUIET_CODE, finish,
    ]);
    const job = await waitUntil(id, settled, "settled");
    expect(job.state).toBe("ready_for_sign_off");
    expect(opened(job).length).toBe(2);
    expect(opened(job)[0].detail).toStartWith(`task 1: green attempt 1 ended still failing on an assertion against the locked test ${LOUD}: `);
    expect(opened(job)[1].detail).toStartWith(`task 2: green attempt 1 ended still failing on an assertion against the locked test ${LOUD}: `);
    expect(decided(job)[0].detail).toBe(disputeDecidedDetail(1, LOUD, null));
  }, 240000);

  it("AC3: a refused edit to the locked test is sent back as today and opens no dispute", async () => {
    active = serverA;
    const id = await approved([planOf(task), edit(LOUD, "", CLEAN), finish, refused, refused, refused, refused, refused, edit(LOUD, "", CLEAN), finish, GREEN, finish]);
    const job = await waitUntil(id, settled, "settled");
    expect(job.state).toBe("ready_for_sign_off");
    const sendBacks = job.events.filter((e: any) => e.kind === "red_test_send_back");
    expect(sendBacks.length).toBe(1);
    expect(sendBacks[0].detail).toBe(`task 1: ${LOUD} could not be passed and the worker asked to change it; the test goes back to red`);
    expect(opened(job).length).toBe(0);
    expect(decided(job).length).toBe(0);
  }, 240000);

  it("AC3: after a dispute, a further same failure opens no second dispute and the task goes stuck at its cap as today", async () => {
    active = serverB;
    try {
      const id = await approved([planOf(task), ...firstGreenFailure(OUTSIDE), edit(LOUD, "", CLEAN), finish, finish, finish, finish, finish, finish, finish, finish, finish]);
      const job = await waitUntil(id, settled, "settled");
      expect(job.state).toBe("stuck");
      expect(opened(job).length).toBe(1);
      expect(decided(job).length).toBe(1);
      expect(decided(job)[0].detail).toContain("dispute-reads-outside");
      expect(lockOf(job, LOUD)).toBe(sha(CLEAN));
      expect(job.stuck.reason).toContain("reached its attempt cap (3 attempts)");
    } finally {
      active = serverA;
    }
  }, 240000);
});
