import { describe, it, expect, afterAll } from "bun:test";
import { createHash } from "crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

// FR223 (second part): when no fixed rule decides a dispute, the job's review model (never the job model) judges the locked test from a
// fresh two-message request; "wrong" sends the test back to red, "right" or an unreadable verdict leaves it locked.

const base = mkdtempSync(join(tmpdir(), "jobs-reddisputereview-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<string | (() => string)> = [];
const requests: any[] = [];
const JOB = "job-model-x";
const REVIEW = "review-model-y";
const fakeOllama = {
  tags: async () => ({ models: [{ name: JOB, size: 1, details: {} }, { name: REVIEW, size: 2, details: {} }] }),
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
// red/green job rule on; four turns per attempt. 
function makeServer(tag: string, taskAttemptCap: number, disputeReview?: boolean) {
  const dirs = { jobsDir: join(base, `jobs-${tag}`), worktreesDir: join(base, `worktrees-${tag}`) };
  const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { jobModel: { ok: true, model: JOB, numCtx: 8192, reviewModel: REVIEW }, scenarioReview: false, stepDefinitionReview: false, ...(disputeReview === undefined ? {} : { disputeReview }), ...dirs, taskLimits: { taskAttemptCap, redGreen: true, taskTurnCap: 4 } } });
  afterAll(() => server.stop(true));
  return { server, ...dirs };
}
const serverA = makeServer("a", 6);
/** The same set-up with the dispute review switched off (today's behaviour: "decided by none"). */
const serverOff = makeServer("off", 6, false);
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
/** The rewritten red test for the same scenario: different bytes from CLEAN, still fails on the plain greet and passes the red gate. */
const CLEAN_REWRITTEN = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("shouts at Ann", () => {\n  const shouted = ${LOUD_CALL};\n  expect(shouted).toBe("HELLO, ANN!");\n});\n`;
const refused = edit(LOUD, "", CLEAN + "\n// changed\n");
const WRONG = "wrong: the test is unlocked and a new red test is written for the same scenario";
/** Attempt 1 ends at the 4-turn cap (red write, red finish, two green finishes); attempt 2 ends on the loop guard (three finishes). */
const twoSameGreenFailures = (test: string) => [edit(LOUD, "", test), finish, finish, finish, finish, finish, finish];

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

const verdict = (v: string, reason: string) => JSON.stringify({ verdict: v, reason });
const judgeRequests = () => requests.filter((r) => r.model === REVIEW);

describe("the red-test dispute decided by the review model (FR223, second part)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("AC1: a stub wrong verdict unlocks the test, a new red test is written, fails first, passes the red gate and is locked", async () => {
    active = serverA;
    const locked = peeker(LOUD);
    const red = peeker(LOUD);
    const reason = "the test asks for upper-case output the scenario never states";
    const id = await approved([planOf(task), edit(LOUD, "", CLEAN), finish, finish, finish, locked.at(finish), finish, finish, verdict("wrong", reason), red.at(edit(LOUD, "", CLEAN_REWRITTEN)), finish, GREEN, finish]);
    const job = await waitUntil(id, settled, "settled");
    expect(CLEAN_REWRITTEN).not.toBe(CLEAN);
    expect(decided(job)[0].detail).toBe(`task 1: the dispute of the locked test ${LOUD} was decided by review model (${WRONG}): ${reason}`);
    expect(locked.seen[0].lock).toBe(sha(CLEAN));
    // one opened, one decided wrong by the review model, the test back to red, the rewritten test locked with its new sha256
    expectWrongAndRewritten(job, "review model", LOUD, locked.seen[0].lock, red.seen[0], CLEAN_REWRITTEN);
    // the recorded model calls: one dispute review, on the review model, none on the job model
    const reviewCalls = job.model_calls.filter((c: any) => c.step === "red_test_dispute_review");
    expect(reviewCalls.length).toBe(1);
    expect(reviewCalls[0].model).toBe(REVIEW);
    expect(reviewCalls[0].outcome).toBe("ok");
    expect(job.model_calls.filter((c: any) => c.step === "red_test_dispute_review" && c.model === JOB).length).toBe(0);
    // the one judge request: the review model, a fresh two-message array, the task, the scenario, the test and the failure
    const judged = judgeRequests();
    expect(judged.length).toBe(1);
    expect(judged[0].model).toBe(REVIEW);
    expect(judged[0].model).not.toBe(JOB);
    expect(judged[0].messages.length).toBe(2);
    expect(judged[0].messages[0].role).toBe("system");
    expect(judged[0].messages[1].role).toBe("user");
    const user = judged[0].messages[1].content as string;
    expect(user).toContain(task.goal);
    expect(user).toContain("Shout at Ann");
    expect(user).toContain("Given the name");
    expect(user).toContain(CLEAN);
    expect(user).toContain("The failure of the green attempts");
    expect(user).toContain("Expected");
    expect(judged[0].format.required).toEqual(["verdict", "reason"]);
    expect(requests.filter((r) => r.model === JOB).length).toBeGreaterThan(0);
  }, 240000);

  it("AC2: a right verdict keeps the same lock and the ladder goes on as today", async () => {
    active = serverA;
    const p = peeker(LOUD);
    const reason = "a correct greet could pass it";
    const id = await approved([planOf(task), edit(LOUD, "", CLEAN), finish, finish, finish, p.at(finish), finish, finish, verdict("right", reason), finish, finish, p.at(GREEN), finish]);
    const job = await waitUntil(id, settled, "settled");
    expect(job.state).toBe("ready_for_sign_off");
    expect(decided(job).length).toBe(1);
    expect(decided(job)[0].detail).toBe(`task 1: the dispute of the locked test ${LOUD} was decided by review model (right: the test stays locked): ${reason}`);
    expect(p.seen.length).toBe(2);
    expect(p.seen[0].lock).toBe(sha(CLEAN));
    expect(p.seen[1].lock).toBe(sha(CLEAN));
    expect(lockOf(job, LOUD)).toBe(sha(CLEAN));
    const k = kinds(job);
    expect(k).not.toContain("red_test_send_back");
    expect(k).toContain("task_retry_fresh");
    expect(k.filter((x) => x === "red_passed").length).toBe(1);
    expect(judgeRequests().length).toBe(1);
  }, 240000);

  it("AC2: an unreadable verdict does the same, with the unreadable detail", async () => {
    active = serverA;
    const p = peeker(LOUD);
    const id = await approved([planOf(task), edit(LOUD, "", CLEAN), finish, finish, finish, p.at(finish), finish, finish, "not json", finish, finish, p.at(GREEN), finish]);
    const job = await waitUntil(id, settled, "settled");
    expect(job.state).toBe("ready_for_sign_off");
    expect(decided(job).length).toBe(1);
    expect(decided(job)[0].detail).toBe(`task 1: the dispute of the locked test ${LOUD} was decided by review model (unreadable verdict: the test stays locked)`);
    expect(p.seen[0].lock).toBe(sha(CLEAN));
    expect(p.seen[1].lock).toBe(sha(CLEAN));
    expect(kinds(job)).not.toContain("red_test_send_back");
    expect(kinds(job)).toContain("task_retry_fresh");
  }, 240000);

  it("disputeReview off: an undecided dispute makes no review-model request and is decided by none", async () => {
    active = serverOff;
    const p = peeker(LOUD);
    const id = await approved([planOf(task), edit(LOUD, "", CLEAN), finish, finish, finish, p.at(finish), finish, finish, finish, finish, p.at(GREEN), finish]);
    const job = await waitUntil(id, settled, "settled");
    expect(job.state).toBe("ready_for_sign_off");
    expect(opened(job).length).toBe(1);
    expect(decided(job).length).toBe(1);
    expect(decided(job)[0].detail).toBe(`task 1: the dispute of the locked test ${LOUD} was decided by none (undecided: the test stays locked)`);
    expect(decided(job)[0].detail).not.toContain("review model");
    expect(judgeRequests().length).toBe(0);
    expect(job.model_calls.filter((c: any) => c.step === "red_test_dispute_review").length).toBe(0);
    expect(p.seen[0].lock).toBe(sha(CLEAN));
    expect(p.seen[1].lock).toBe(sha(CLEAN));
    expect(kinds(job)).not.toContain("red_test_send_back");
  }, 240000);
});
