import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-redcrash-"));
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
// M63p T2 (FR118): red/green job rule on; three attempts per task so a rejected stage can be tried again.
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 3, redGreen: true } } });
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
const lastUser = (r: any) => r.messages.at(-1).content as string;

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

// A test whose top-level code calls an undefined name crashes while loading, before any test runs.
const CRASH_TEST = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\nnotDefinedAnywhere();\ntest("loud", () => {\n  expect(greet("Ann")).toBe("HELLO, ANN!");\n});\n`;
// A test that calls describe without importing it, then fails on an assertion.
const NO_DESCRIBE_TEST = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ndescribe("loud", () => {\n  test("shouts", () => {\n    expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n  });\n});\n`;

describe("red stage load crash and missing bun:test imports (FR174)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("AC173 (b),(e): a red test file that crashes on load is sent back and never protected", async () => {
    // FR239 (1) setup: CRASH_TEST's undefined call is also a type error of its own, which the red typecheck gate would turn down
    // before the unit run; this test is about the load crash, so its per-file typecheck is a passing stub for this job only.
    const projects = readFileSync(configFile, "utf-8");
    writeFileSync(join(base, "tc-pass.sh"), "exit 0\n");
    const cfg = JSON.parse(projects);
    cfg.projects[0].commands.typecheck_file = `sh ${join(base, "tc-pass.sh")}`;
    writeFileSync(configFile, JSON.stringify(cfg));
    let job: any;
    try {
      const id = await approved([sourcePlan, edit(LOUD, "", CRASH_TEST), finish, edit(LOUD, "", FAILING_TEST), finish, fix, finish]);
      job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    } finally {
      writeFileSync(configFile, projects);
    }
    expect(checkFailedEvents(job).some((d) => d.includes("crashed before any test ran"))).toBe(true);
    expect(lastUser(workerRequests()[2])).toContain("crashed before any test ran");
    // only the later, properly failing test is protected; the crashing file never was
    expect(job.protected_tests.some((p: any) => p.sha256 === sha(CRASH_TEST))).toBe(false);
    expect(job.protected_tests).toEqual([{ path: LOUD, sha256: sha(FAILING_TEST) }]);
    expect(kinds(job).filter((k: string) => k === "red_passed").length).toBe(1);
  }, 240000);

  it("AC173 (c),(d): a red test file that only lacks the describe import gets it added, one event, and red is accepted", async () => {
    const id = await approved([sourcePlan, edit(LOUD, "", NO_DESCRIBE_TEST), finish, fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const added = job.events.filter((e: any) => e.kind === "red_test_imports_added");
    expect(added.length).toBe(1);
    expect(added[0].detail).toContain("task 1");
    expect(added[0].detail).toContain(LOUD);
    expect(added[0].detail).toContain("describe");
    expect(kinds(job).indexOf("red_test_imports_added")).toBeLessThan(kinds(job).indexOf("red_passed"));
    expect(kinds(job)).toContain("red_passed");
    expect(worktreeFile(job, LOUD)).toContain('import { expect, test, describe } from "bun:test";');
  }, 240000);
});
