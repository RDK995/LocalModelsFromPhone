import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-rednotestchange-"));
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
  const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, ...dirs, taskLimits: { taskAttemptCap: 3, redGreen: true, ...(taskTurnCap ? { taskTurnCap } : {}) } } });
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
const GREEN = edit("src/greet.ts", "", GREET_LOUD);
const task = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const REASON = `Red stage: there was no test change; ${LOUD} is the same as before. Write or extend the test in ${LOUD} so it fails until the task's code exists.`;
const FIXED = `${LOUD} has not been written yet. Send an edit action for ${LOUD} with a failing test, then send finish.`;
const bounces = (job: any) => job.events.filter((e: any) => e.kind === "red_no_test_change");
const redChecks = (job: any) => job.checks.filter((c: any) => c.check === "red");

describe("a red-stage finish with no test change is sent back once inside the attempt (FR208)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("AC207 (a): finish with no edit, then a real edit and finish: red passes in the same attempt, one bounce, the fixed line reaches the worker", async () => {
    let existedAtBounce: boolean | null = null;
    const afterBounce = () => {
      const job = JSON.parse(readFileSync(join(jobsDir(), `${currentJobId}.json`), "utf-8"));
      existedAtBounce = existsSync(join(job.worktree.path, LOUD));
      return edit(LOUD, "", CLEAN);
    };
    const id = await approved([planOf(task), finish, afterBounce, finish, GREEN, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(existedAtBounce === false).toBe(true);
    expect(bounces(job).length).toBe(1);
    expect(bounces(job)[0].detail).toBe(`task 1: ${LOUD} was not written; the worker was told and goes on`);
    for (const kind of ["task_retry", "task_retry_fresh", "task_split", "task_question", "check_failed"]) expect(kinds(job)).not.toContain(kind);
    const next = requests.find((r) => lastUser(r).includes(FIXED));
    expect(next).toBeDefined();
    expect(lastUser(next)).toContain(REASON);
    expect(lastUser(next)).toContain(FIXED);
    expect(lastUser(next)).toContain("Edit form: ");
    expect(stages(job).filter((s) => s.startsWith("red:"))).toEqual(["red:passed:1"]);
    expect(stages(job).some((s) => s.endsWith(":2"))).toBe(false);
    // every red check entry comes from the passing finish, none from the bounce
    expect(redChecks(job).length).toBeGreaterThan(0);
    expect(redChecks(job).every((c: any) => c.at >= bounces(job)[0].at)).toBe(true);
  }, 240000);

  it("AC207 (b): two no-test-change finishes in one attempt fail that attempt as today, and the next attempt goes on", async () => {
    const id = await approved([planOf(task), finish, finish, edit(LOUD, "", CLEAN), finish, GREEN, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(bounces(job).length).toBe(1);
    const failedRed = job.task_stages.filter((s: any) => s.stage === "red" && s.result === "failed");
    expect(failedRed.length).toBe(1);
    expect(failedRed[0].attempt).toBe(1);
    expect(failedRed[0].detail).toBe(REASON.split("\n")[0]);
    expect(kinds(job)).toContain("check_failed");
    expect(kinds(job)).toContain("task_retry");
    expect(stages(job).filter((s) => s.startsWith("red:"))).toEqual(["red:failed:1", "red:passed:2"]);
  }, 240000);

  it("AC207 (c): a test file that does not exist yet gets the same single send-back", async () => {
    let existed: boolean | null = null;
    const atBounce = () => {
      const job = JSON.parse(readFileSync(join(jobsDir(), `${currentJobId}.json`), "utf-8"));
      existed = existsSync(join(job.worktree.path, LOUD));
      return finish;
    };
    const id = await approved([planOf(task), finish, atBounce, edit(LOUD, "", CLEAN), finish, GREEN, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || settled(j), "settled");
    expect(existed === false).toBe(true);
    expect(bounces(job).length).toBe(1);
    expect(lastUser(requests.find((r) => lastUser(r).includes(FIXED)))).toContain(REASON);
  }, 240000);
});
