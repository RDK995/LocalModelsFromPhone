import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

// FR232 A1, A2 / AC231 (M63zzzzzp-AC1): the FR200 (2) scenarios-clash guard also learns from the worker's own check runs
// (worker_command records) in the green stage, pairs a unit run and a scenarios run only on an unchanged tree, and sends
// the task back to red before the next model turn, inside the attempt. Replays run 2026-11-14T16-55-37-230Z-1kpuy1, job 2 task 1.

const base = mkdtempSync(join(tmpdir(), "jobs-redclash-runs-"));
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

// FR41 log lines go to console.log as JSON; drop them, pass nothing else through quietly.
const realLog = console.log;
console.log = (...args: unknown[]) => {
  try {
    const v = JSON.parse(String(args[0]));
    if (v?.event === "job_model_call") return;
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
// red/green on; three attempts per task; a turn cap the longest script stays under
const TURN_CAP = 20;
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 3, taskTurnCap: TURN_CAP, redGreen: true } },
});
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

// one word: a worker command is split on spaces (no shell), so a spaced name would not reach cucumber's --name whole
const SCENARIO = "Shout-at-Ann";
const shout = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: SCENARIO,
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
// a short or new file is rewritten whole (FR68)
const write = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const command = (text: string) => JSON.stringify({ action: "check", command: text });
const named = (check: string) => JSON.stringify({ action: "check", check });

const LOUD = "src/loud.test.ts";
const UNIT_COMMAND = `bun test ${LOUD}`;
const SCENARIO_COMMAND = `bun run scenarios --name ^${SCENARIO}$`;
const testBody = (call: string, expected: string) =>
  `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect(${call}).toBe("${expected}");\n});\n`;
const SAYS_HI = testBody('greet("Ann")', "Hi, Ann!");
const SAYS_HEY = testBody('greet("Ann")', "Hey, Ann!");
const LOUD_TEST = testBody('(greet as (n: string, l?: boolean) => string)("Ann", true)', "HELLO, ANN!");
/** `plainWord` greets Ann (the locked test's name); everyone else keeps "Hello" so the project's own greet test still passes. */
const greetCode = (plainWord: string, loud: boolean, note = "") => {
  const plain = `name === "Ann" ? \`${plainWord}, \${name}!\` : \`Hello, \${name}!\``;
  return write(
    "src/greet.ts",
    loud
      ? `${note}export function greet(name: string, loud = false): string {\n  return loud ? \`HELLO, \${name.toUpperCase()}!\` : ${plain};\n}\n`
      : `${note}export function greet(name: string): string {\n  return ${plain};\n}\n`
  );
};
/** The scenario passes, a "Hi"/"Hey" unit test fails (the render-shaped switch of the replayed run). */
const LOUD_CODE = greetCode("Hello", true);
/** Back to the plain shape: a "Hi" unit test passes, the scenario fails. */
const HI_CODE = greetCode("Hi", false);
const HEY_CODE = greetCode("Hey", false);
/** Code that satisfies both a "Hi" test and the scenario. */
const HI_BOTH = greetCode("Hi", true);
const HEY_BOTH = greetCode("Hey", true);

const task = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: UNIT_COMMAND, scenarios: [SCENARIO] };
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const sha = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex");
const kinds = (job: any) => job.events.map((e: any) => e.kind as string);
const clashes = (job: any) => job.events.filter((e: any) => e.kind === "red_test_scenarios_clash");
const stages = (job: any) => job.task_stages.map((s: any) => `${s.stage}:${s.result}:${s.attempt}`);
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const lastUser = (r: any) => r.messages.at(-1).content as string;
const CLASH_DETAIL = `task 1: ${LOUD} and the approved scenarios ask for different things; the test goes back to red`;
/** First failure lines as the worker saw them (its own runs) and as the green check reports them. */
const WORKER_UNIT_LINE = `The command (${UNIT_COMMAND}) exited 1.`;
const WORKER_SCENARIOS_LINE = `The command (${SCENARIO_COMMAND}) exited 1.`;
const GREEN_SCENARIOS_LINE = `The scenarios check failed (bun run scenarios --name ^${SCENARIO}$, exit 1).`;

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
const done = (j: any) => j.state === "ready_for_sign_off" || j.state === "stuck" || j.state === "failed";

/** What the worker is shown at the turn right after the clash (the job record is saved before each model call). */
type Seen = { testExists: boolean; protectedPaths: string[]; feedback: string; clashEvents: number; turnsSoFar: number };
const seeAt = (seen: Seen[], reply: string) => () => {
  const job = JSON.parse(readFileSync(join(jobsDir, `${currentJobId}.json`), "utf-8"));
  seen.push({
    testExists: existsSync(join(job.worktree.path, LOUD)),
    protectedPaths: (job.protected_tests ?? []).map((t: any) => t.path),
    feedback: lastUser(requests[requests.length - 1]),
    clashEvents: clashes(job).length,
    turnsSoFar: workerRequests().length,
  });
  return reply;
};
function expectSentBackToRed(seen: Seen[], unitLine: string, scenariosLine: string): void {
  expect(seen.length).toBe(1);
  expect(seen[0].clashEvents).toBe(1);
  expect(seen[0].testExists).toBe(false);
  expect(seen[0].protectedPaths).not.toContain(LOUD);
  expect(seen[0].feedback).toContain(`${LOUD} and the approved scenarios ask for different things, so ${LOUD} was removed and this is the red stage again.`);
  expect(seen[0].feedback).toContain(`The unit check: ${unitLine}`);
  expect(seen[0].feedback).toContain(`The scenarios check: ${scenariosLine}`);
  expect(seen[0].feedback).toContain(`Write a new failing test in ${LOUD}`);
}
function expectOneAttemptNoCap(job: any): void {
  const k = kinds(job);
  for (const kind of ["task_retry", "task_retry_fresh", "task_split", "task_split_skipped", "task_question", "turn_cap_finish"]) expect(k).not.toContain(kind);
  expect(job.task_stages.every((s: any) => s.attempt === 1)).toBe(true);
  expect(workerRequests().length).toBeLessThan(TURN_CAP);
}

describe("the scenarios-clash guard learns from the worker's own check runs (FR232 A1, A2)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("AC1 replay of run 1kpuy1 job 2 task 1: scenario passes + unit fails, then unit passes + scenario fails, in the worker's own runs: back to red before the next turn", async () => {
    const seen: Seen[] = [];
    const id = await approved([
      planOf(task),
      write(LOUD, SAYS_HI),
      finish, // red holds: SAYS_HI is locked
      LOUD_CODE,
      command(SCENARIO_COMMAND), // passes
      command(UNIT_COMMAND), // fails on the same tree: one half
      HI_CODE, // an edit: the tree moves on
      command(UNIT_COMMAND), // passes
      command(SCENARIO_COMMAND), // fails on the same tree: the other half -> clash
      seeAt(seen, write(LOUD, LOUD_TEST)),
      finish,
      LOUD_CODE,
      finish,
    ]);
    const job = await waitUntil(id, done, "finished");
    expect(job.state).toBe("ready_for_sign_off");
    expect(clashes(job).length).toBe(1);
    expect(clashes(job)[0].detail).toBe(CLASH_DETAIL);
    expectSentBackToRed(seen, WORKER_UNIT_LINE, WORKER_SCENARIOS_LINE);
    // the send-back came right after the run that completed the clash (worker turn 8): the very next worker turn (9) is red, no green check ran first
    expect(seen[0].turnsSoFar).toBe(9);
    const k = kinds(job);
    expect(k.slice(k.indexOf("red_passed"), k.indexOf("red_test_scenarios_clash") + 1)).toEqual(["red_passed", "red_test_scenarios_clash"]);
    expect(stages(job)).toEqual(["red:passed:1", "red:passed:1", "green:passed:1"]);
    expectOneAttemptNoCap(job);
    expect(job.protected_tests).toEqual([{ path: LOUD, sha256: sha(LOUD_TEST) }]);
    // the worker's runs are kept as worker_command records, nothing extra was run for the guard
    expect(job.checks.filter((c: any) => c.check === "worker_command").map((c: any) => `${c.command}:${c.exit_status}`)).toEqual([
      `${SCENARIO_COMMAND}:0`,
      `${UNIT_COMMAND}:1`,
      `${UNIT_COMMAND}:0`,
      `${SCENARIO_COMMAND}:1`,
    ]);
  }, 240000);

  it("named check actions count too: check scenarios passing + check unit failing, then the reverse", async () => {
    const seen: Seen[] = [];
    const id = await approved([
      planOf(task),
      write(LOUD, SAYS_HI),
      finish,
      LOUD_CODE,
      named("unit"), // fails
      named("scenarios"), // passes on the same tree
      HI_CODE,
      named("scenarios"), // fails
      named("unit"), // passes on the same tree -> clash
      seeAt(seen, write(LOUD, LOUD_TEST)),
      finish,
      LOUD_CODE,
      finish,
    ]);
    const job = await waitUntil(id, done, "finished");
    expect(job.state).toBe("ready_for_sign_off");
    expect(clashes(job).length).toBe(1);
    expectSentBackToRed(seen, `The unit check (${UNIT_COMMAND}) exited 1.`, `The scenarios check (bun run scenarios --name ^${SCENARIO}$) exited 1.`);
    expect(seen[0].turnsSoFar).toBe(9);
    expectOneAttemptNoCap(job);
  }, 240000);

  it("a green-check half then a worker-run half fires", async () => {
    const seen: Seen[] = [];
    const id = await approved([
      planOf(task),
      write(LOUD, SAYS_HI),
      finish,
      HI_CODE,
      finish, // green check: unit passes, the scenario fails (one half)
      LOUD_CODE,
      command(SCENARIO_COMMAND), // passes
      command(UNIT_COMMAND), // fails on the same tree -> clash
      seeAt(seen, write(LOUD, LOUD_TEST)),
      finish,
      LOUD_CODE,
      finish,
    ]);
    const job = await waitUntil(id, done, "finished");
    expect(job.state).toBe("ready_for_sign_off");
    expect(clashes(job).length).toBe(1);
    expectSentBackToRed(seen, WORKER_UNIT_LINE, GREEN_SCENARIOS_LINE);
    expect(seen[0].turnsSoFar).toBe(8);
    const k = kinds(job);
    expect(k.slice(k.indexOf("red_passed"), k.indexOf("red_test_scenarios_clash") + 1)).toEqual(["red_passed", "check_failed", "red_test_scenarios_clash"]);
    expectOneAttemptNoCap(job);
  }, 240000);

  it("a worker-run half then a green-check half fires", async () => {
    const seen: Seen[] = [];
    const id = await approved([
      planOf(task),
      write(LOUD, SAYS_HI),
      finish,
      LOUD_CODE,
      command(UNIT_COMMAND), // fails
      command(SCENARIO_COMMAND), // passes on the same tree (one half)
      HI_CODE,
      finish, // green check: unit passes, the scenario fails -> clash
      seeAt(seen, write(LOUD, LOUD_TEST)),
      finish,
      LOUD_CODE,
      finish,
    ]);
    const job = await waitUntil(id, done, "finished");
    expect(job.state).toBe("ready_for_sign_off");
    expect(clashes(job).length).toBe(1);
    expectSentBackToRed(seen, WORKER_UNIT_LINE, GREEN_SCENARIOS_LINE);
    expect(seen[0].turnsSoFar).toBe(8);
    expectOneAttemptNoCap(job);
  }, 240000);

  it("an applied edit between the scenarios run and the unit run: no pair, no clash", async () => {
    const id = await approved([
      planOf(task),
      write(LOUD, SAYS_HI),
      finish,
      HI_CODE,
      finish, // green check: unit passes, the scenario fails (one half)
      LOUD_CODE,
      command(SCENARIO_COMMAND), // passes
      greetCode("Hello", true, "// louder\n"), // an applied edit: the tree moves on
      command(UNIT_COMMAND), // fails, but on another tree than the passing scenario
      HI_BOTH,
      finish,
    ]);
    const job = await waitUntil(id, done, "finished");
    expect(job.state).toBe("ready_for_sign_off");
    expect(clashes(job).length).toBe(0);
    expect(stages(job)).toEqual(["red:passed:1", "green:failed:1", "green:passed:1"]);
    expect(job.protected_tests).toEqual([{ path: LOUD, sha256: sha(SAYS_HI) }]);
  }, 240000);

  it("a second clash in the same task takes today's path: no second send-back", async () => {
    const seen: Seen[] = [];
    const id = await approved([
      planOf(task),
      write(LOUD, SAYS_HI),
      finish,
      LOUD_CODE,
      command(SCENARIO_COMMAND),
      command(UNIT_COMMAND),
      HI_CODE,
      command(UNIT_COMMAND),
      command(SCENARIO_COMMAND), // first clash -> back to red
      seeAt(seen, write(LOUD, SAYS_HEY)),
      finish, // red holds again: SAYS_HEY is locked
      LOUD_CODE,
      command(SCENARIO_COMMAND),
      command(UNIT_COMMAND),
      HEY_CODE,
      command(UNIT_COMMAND),
      command(SCENARIO_COMMAND), // both halves again: today's path, the worker goes on
      HEY_BOTH,
      finish,
    ]);
    const job = await waitUntil(id, done, "finished");
    expect(job.state).toBe("ready_for_sign_off");
    expect(clashes(job).length).toBe(1);
    expectSentBackToRed(seen, WORKER_UNIT_LINE, WORKER_SCENARIOS_LINE);
    expect(stages(job)).toEqual(["red:passed:1", "red:passed:1", "green:passed:1"]);
    expect(job.protected_tests).toEqual([{ path: LOUD, sha256: sha(SAYS_HEY) }]);
    expectOneAttemptNoCap(job);
  }, 240000);
});

// FR232 A3 / AC231 (M63zzzzzp-AC2): a half learned before a split is kept when the sub-task's new locked test at the same path has
// the same shape (the same import lines and the same calls of the task files' names); a different shape starts with no memory.
describe("the clash memory moves to a split's sub-task when its re-locked test has the same shape (FR232 A3)", () => {
  // one server per run, each job drained to its end before the next run starts
  let splitJobs = "";
  let splitServer: ReturnType<typeof createServer> | null = null;
  let splitRuns = 0;
  function startSplitServer(): void {
    splitJobs = join(base, `jobs-split-${++splitRuns}`);
    splitServer = createServer({
      ollama: fakeOllama,
      port: 0,
      projects: { configFile },
      // the default attempt cap (5), so the ladder reaches the split at the third failed attempt
      jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: splitJobs, worktreesDir: join(base, `worktrees-split-${splitRuns}`), taskLimits: { taskTurnCap: TURN_CAP, redGreen: true } },
    });
  }
  afterAll(() => splitServer?.stop(true));
  const splitUrl = (p: string) => `http://127.0.0.1:${splitServer!.port}${p}`;
  const splitPost = (path: string) => fetch(splitUrl(path), { method: "POST", headers: auth, body: path.endsWith("/jobs") ? JSON.stringify({ project: "demo", request: "shout at people" }) : undefined });
  const splitGet = (path: string) => fetch(splitUrl(path), { headers: auth });
  async function splitWait(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
    const deadline = Date.now() + 240000;
    for (;;) {
      const job = (await (await splitGet(`/v1/jobs/${id}`)).json()) as any;
      if (ok(job)) return job;
      if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}`);
      await Bun.sleep(50);
    }
  }

  const sub = { ...task, goal: "make greet shout when asked" };
  const tidy = { goal: "tidy greet", files: ["src/greet.ts"], test_file: "src/tidy.test.ts", unit_test_command: "bun test src/tidy.test.ts", scenarios: [] };
  /** Same imports and the same `greet("Ann")` call as SAYS_HI; only the expected text differs, so the sha differs. */
  const SAME_SHAPE = SAYS_HEY;
  /** Same imports but another call of the task file's name: `greet("Ann", false)`. */
  const OTHER_CALL = testBody('greet("Ann", false)', "Hey, Ann!");
  /** The same call but another import line. */
  const OTHER_IMPORT = SAYS_HEY.replace('import { greet } from "./greet.ts";', 'import { greet } from "./greet";');

  /**
   * Attempt 1 learns one half (the scenario passes, the unit test fails, on one tree); two more failed attempts reach the split;
   * the first sub-task then locks `relocked` at the same path and its green stage goes on with `afterRelock`.
   */
  async function runSplit(relocked: string, afterRelock: Array<string | (() => string)>, until: (job: any) => boolean): Promise<any> {
    startSplitServer();
    replies.length = 0;
    replies.push(JSON.stringify({ questions: [] }), shout);
    const created = (await (await splitPost("/v1/jobs")).json()) as any;
    await splitWait(created.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
    replies.push(
      goodSteps,
      planOf(task),
      write(LOUD, SAYS_HI),
      finish, // red holds: SAYS_HI is locked
      LOUD_CODE,
      command(SCENARIO_COMMAND), // passes
      command(UNIT_COMMAND), // fails on the same tree: one half
      finish, // green check fails, three times: the loop guard ends attempt 1
      finish,
      finish,
      finish, // attempt 2 fails the same way
      finish,
      finish,
      finish, // the red-test dispute (FR223) asks the model once; this reply decides nothing
      finish, // attempt 3 fails the same way: the split
      finish,
      finish,
      planOf(sub, tidy),
      write(LOUD, relocked),
      finish, // red holds: the sub-task locks the new test
      ...afterRelock
    );
    requests.length = 0;
    currentSplitJobId = created.id;
    expect((await splitPost(`/v1/jobs/${created.id}/approve`)).status).toBe(200);
    const job = await splitWait(created.id, (j) => until(j) || done(j), "the sub-task's runs");
    // nothing is queued any more, so the job runs out of answers and ends or asks the owner; the next run must not share the fake model with it
    replies.length = 0;
    await splitWait(created.id, (j) => done(j) || j.state === "waiting_for_you", "the job to end");
    splitServer?.stop(true);
    return job;
  }
  let currentSplitJobId = "";
  const afterSplit = (job: any) => job.events.slice(job.events.findIndex((e: any) => e.kind === "task_split") + 1);
  const clashesAfterSplit = (job: any) => afterSplit(job).filter((e: any) => e.kind === "red_test_scenarios_clash");

  it("same-shape re-lock: the half learned before the split is kept, so the other half after it sends the sub-task back to red", async () => {
    const seen: Seen[] = [];
    const job = await runSplit(
      SAME_SHAPE,
      [
        HEY_CODE, // unit passes (greets "Hey"), the scenario fails
        command(UNIT_COMMAND),
        command(SCENARIO_COMMAND), // the other half on one tree -> the clash
        () => {
          const record = JSON.parse(readFileSync(join(splitJobs, `${currentSplitJobId}.json`), "utf-8"));
          seen.push({
            testExists: existsSync(join(record.worktree.path, LOUD)),
            protectedPaths: (record.protected_tests ?? []).map((t: any) => t.path),
            feedback: lastUser(requests[requests.length - 1]),
            clashEvents: clashes(record).length,
            turnsSoFar: workerRequests().length,
          });
          return write(LOUD, LOUD_TEST);
        },
      ],
      () => seen.length > 0
    );
    expect(kinds(job)).toContain("task_split");
    expect(clashesAfterSplit(job).length).toBe(1);
    expect(clashes(job).length).toBe(1);
    // the learned half is the failure line of the attempt's last unit check, kept across the split
    expectSentBackToRed(seen, `The unit check failed (${UNIT_COMMAND}, exit 1).`, WORKER_SCENARIOS_LINE);
    expect(clashes(job)[0].detail).toBe(CLASH_DETAIL);
  }, 240000);

  it("different call of the task file's name: the re-locked test starts with no memory, so the other half alone does not fire", async () => {
    const job = await runSplit(
      OTHER_CALL,
      [HEY_CODE, command(UNIT_COMMAND), command(SCENARIO_COMMAND), HEY_BOTH, finish],
      (j) => afterSplit(j).some((e: any) => e.kind === "task_committed")
    );
    expect(kinds(job)).toContain("task_split");
    expect(clashes(job).length).toBe(0);
    expect(afterSplit(job).some((e: any) => e.kind === "task_committed")).toBe(true);
  }, 240000);

  it("different import lines: the re-locked test starts with no memory, so the other half alone does not fire", async () => {
    const job = await runSplit(
      OTHER_IMPORT,
      [HEY_CODE, command(UNIT_COMMAND), command(SCENARIO_COMMAND), HEY_BOTH, finish],
      (j) => afterSplit(j).some((e: any) => e.kind === "task_committed")
    );
    expect(kinds(job)).toContain("task_split");
    expect(clashes(job).length).toBe(0);
    expect(afterSplit(job).some((e: any) => e.kind === "task_committed")).toBe(true);
  }, 240000);
});

// FR232 A3, review cycle 1 finding F1: only the task's own or its split parent's earlier lock hands over memory; an unrelated
// later task of the same job that locks a same-shape test at the same path starts empty.
describe("an unrelated later task does not inherit another task's clash memory (FR232 A3, F1)", () => {
  const first = { ...task, goal: "greet with Hi" };
  const second = { ...task, goal: "greet with Hey" };

  it("task 2 locks a same-shape test at the same path: the other half alone does not fire", async () => {
    const id = await approved([
      planOf(first, second),
      write(LOUD, SAYS_HI),
      finish, // task 1: red holds
      HI_CODE,
      finish, // green check: unit passes, the scenario fails (task 1's half)
      HI_BOTH,
      finish, // task 1 passes and is committed
      write(LOUD, SAYS_HEY),
      finish, // task 2: red holds, a same-shape test at the same path
      command(UNIT_COMMAND), // fails ("Hi" is greeted)
      command(SCENARIO_COMMAND), // passes on the same tree: only the OTHER half, an ordinary fix-your-code state
      HEY_BOTH,
      finish,
    ]);
    const job = await waitUntil(id, done, "finished");
    expect(clashes(job).length).toBe(0);
    expect(job.events.filter((e: any) => e.kind === "task_committed").length).toBe(2);
    expect(job.state).toBe("ready_for_sign_off");
  }, 240000);
});
