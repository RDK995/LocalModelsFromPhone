import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-redsendback-"));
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
setValidToken("t");
// red/green job rule on; three attempts per task. Server A has the usual turn cap, server B a cap of 4 turns per attempt.
function makeServer(tag: string, taskTurnCap?: number) {
  const dirs = { jobsDir: join(base, `jobs-${tag}`), worktreesDir: join(base, `worktrees-${tag}`) };
  const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, disputeReview: false, ...dirs, taskLimits: { taskAttemptCap: 3, redGreen: true, ...(taskTurnCap ? { taskTurnCap } : {}) } } });
  afterAll(() => server.stop(true));
  return { server, ...dirs };
}
const serverA = makeServer("a");
const serverB = makeServer("b", 4);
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
  logLines.length = 0;
  currentJobId = job.id;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const kinds = (job: any) => job.events.map((e: any) => e.kind);
const lastUser = (r: any) => r.messages.at(-1).content as string;
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const stages = (job: any): string[] => job.task_stages.map((s: any) => `${s.stage}:${s.result}:${s.attempt}`);
const settled = (j: any) => j.state !== "running" && j.state !== "planning" && j.state !== "waiting_for_you";

const LOUD = "src/loud.test.ts";
const LOUD_CALL = '(greet as (n: string, l?: boolean) => string)("Ann", true)';
const CLEAN = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect(${LOUD_CALL}).toBe("HELLO, ANN!");\n});\n`;
const leaking = (tag: string) =>
  `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\nconst calls: string[] = [];\n\ntest("records ${tag} first", () => {\n  calls.push("a");\n  expect(${LOUD_CALL}).toBe("HELLO, ANN!");\n});\n\ntest("counts ${tag} calls", () => {\n  calls.push("b");\n  expect(calls.length).toBe(1);\n  expect(${LOUD_CALL}).toBe("HELLO, ANN!");\n});\n`;
const SAYS_HI = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect(greet("Ann")).toBe("Hi, Ann!");\n});\n`;
const SAYS_HEY = SAYS_HI.replace("Hi, Ann!", "Hey, Ann!");
const plain = (word: string) => edit("src/greet.ts", "", `export function greet(name: string): string {\n  return \`${word}, \${name}!\`;\n}\n`);
const GREEN = edit("src/greet.ts", "", GREET_LOUD);
const task = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const sendBacks = (job: any) => job.events.filter((e: any) => e.kind === "red_test_send_back");
const SEND_BACK_DETAIL = `task 1: ${LOUD} could not be passed and the worker asked to change it; the test goes back to red`;
/** A refused edit: the protected test is not one of the task's files in the green stage. */
const refused = edit(LOUD, "", CLEAN + "\n// changed\n");
const NO_DETOUR = ["task_split", "task_split_skipped", "task_question", "task_retry", "task_retry_fresh"];

describe("a protected red test the worker could not pass and asked to change (FR201 (3))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("AC3 (a): a refused edit to the protected test, then the loop guard: one send-back, the test back to red, no ladder step", async () => {
    active = serverA;
    const seen: any[] = [];
    const atFreshRed = (reply: string) => () => {
      const job = JSON.parse(readFileSync(join(jobsDir(), `${currentJobId}.json`), "utf-8"));
      seen.push({
        testExists: existsSync(join(job.worktree.path, LOUD)),
        protectedPaths: (job.protected_tests ?? []).map((t: any) => t.path),
        feedback: lastUser(requests[requests.length - 1]),
        kinds: kinds(job),
      });
      return reply;
    };
    const id = await approved([planOf(task), edit(LOUD, "", CLEAN), finish, finish, refused, refused, refused, atFreshRed(edit(LOUD, "", CLEAN)), finish, GREEN, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(sendBacks(job).length).toBe(1);
    expect(sendBacks(job)[0].detail).toBe(SEND_BACK_DETAIL);
    expect(kinds(job)).toContain("loop_guard");
    expect(seen.length).toBe(1);
    expect(seen[0].testExists).toBe(false);
    expect(seen[0].protectedPaths).not.toContain(LOUD);
    expect(seen[0].feedback).toContain("The unit check failed");
    expect(seen[0].feedback).toContain("earlier task");
    expect(seen[0].feedback).toContain("frozen scenarios stay as they are");
    expect(seen[0].feedback).toContain(`Write a new failing test in ${LOUD}`);
    for (const kind of NO_DETOUR) expect(seen[0].kinds).not.toContain(kind);
    for (const kind of NO_DETOUR) expect(kinds(job)).not.toContain(kind);
    expect(stages(job).slice(0, 3)).toEqual(["red:passed:1", "green:failed:1", "red:passed:1"]);
  }, 240000);

  it("AC3 (b): a refused edit in the fresh retry (attempt 3) that then fails at green: one send-back before the split, attempt not advanced", async () => {
    active = serverB;
    try {
      const id = await approved([
        planOf(task), edit(LOUD, "", CLEAN), finish, finish, finish, // red, then attempt 1 ends at the 4-turn cap
        finish, finish, finish, // attempt 2 ends on the loop guard
        refused, finish, refused, finish, // attempt 3 ends at the 4-turn cap with a refused edit
        edit(LOUD, "", CLEAN), finish, GREEN, finish,
      ]);
      const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || settled(j), "settled");
      expect(job.state).toBe("ready_for_sign_off");
      expect(sendBacks(job).length).toBe(1);
      expect(sendBacks(job)[0].detail).toBe(SEND_BACK_DETAIL);
      const k: string[] = kinds(job);
      expect(k.filter((x) => x === "task_retry").length).toBe(1);
      expect(k.filter((x) => x === "task_retry_fresh").length).toBe(1);
      expect(k.indexOf("red_test_send_back")).toBeGreaterThan(k.indexOf("task_retry_fresh"));
      for (const kind of ["task_split", "task_split_skipped", "task_question", "task_locked_checks_skipped"]) expect(k).not.toContain(kind);
      expect(stages(job).filter((x) => x.startsWith("red:passed")).pop()).toBe("red:passed:3");
      expect(stages(job).some((x) => x.endsWith(":4"))).toBe(false);
    } finally {
      active = serverA;
    }
  }, 240000);

  it("AC3 (c): the loop guard without a refused edit to the protected test: today's path, no send-back", async () => {
    active = serverA;
    const id = await approved([planOf(task), edit(LOUD, "", CLEAN), finish, finish, finish, finish]);
    const job = await waitUntil(id, (j) => j.events.some((e: any) => e.kind === "task_retry"), "task_retry");
    expect(kinds(job)).toContain("loop_guard");
    expect(sendBacks(job).length).toBe(0);
    await waitUntil(id, settled, "settled");
  }, 240000);

  it("AC3 (d): after an isolation clash in the task, a refused edit and the loop guard take today's path", async () => {
    active = serverA;
    const id = await approved([planOf(task), edit(LOUD, "", leaking("a")), finish, GREEN, finish, edit(LOUD, "", CLEAN), finish, finish, refused, refused, refused]);
    const job = await waitUntil(id, (j) => j.events.some((e: any) => e.kind === "task_retry"), "task_retry");
    expect(kinds(job)).toContain("red_test_isolation_clash");
    expect(kinds(job)).toContain("loop_guard");
    expect(sendBacks(job).length).toBe(0);
    await waitUntil(id, settled, "settled");
  }, 240000);

  it("AC3 (e): after a scenarios clash in the task, no send-back", async () => {
    active = serverA;
    const id = await approved([planOf(task), edit(LOUD, "", SAYS_HI), finish, edit("src/greet.ts", "", GREET_LOUD), finish, plain("Hi"), finish, edit(LOUD, "", SAYS_HEY), finish, refused, refused, refused]);
    const job = await waitUntil(id, (j) => j.events.some((e: any) => e.kind === "task_retry"), "task_retry");
    expect(kinds(job)).toContain("red_test_scenarios_clash");
    expect(kinds(job)).toContain("loop_guard");
    expect(sendBacks(job).length).toBe(0);
    await waitUntil(id, settled, "settled");
  }, 240000);
});
