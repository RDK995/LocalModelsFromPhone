import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-redshape-"));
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
// FR181: the faso38 placeholder: wrong-package imports, never uses the task's code, only compares fixed values.
const PLACEHOLDER_TEST = `import { describe, it } from 'bun:test';\nimport { expect } from 'expect';\ndescribe('Loud', () => { it('shouts', () => { expect(false).toBe(true); }); });\n`;
// Uses the task's code with a real check, but takes expect from the wrong package.
const WRONG_PACKAGE_TEST = `import { test } from "bun:test";\nimport { expect } from "expect";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n`;

describe("red stage test shape (FR181)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("AC180 (a): a placeholder test that does not use the task's code is sent back and never protected", async () => {
    const id = await approved([sourcePlan, edit(LOUD, "", PLACEHOLDER_TEST), finish, edit(LOUD, "", FAILING_TEST), finish, fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(checkFailedEvents(job).some((d) => d.includes("does not use"))).toBe(true);
    expect(lastUser(workerRequests()[2])).toContain("does not use");
    // the rejected stage ran no lint or unit command; only the later, properly failing test is protected
    expect(job.protected_tests.some((p: any) => p.sha256 === sha(PLACEHOLDER_TEST))).toBe(false);
    expect(job.protected_tests).toEqual([{ path: LOUD, sha256: sha(FAILING_TEST) }]);
    expect(kinds(job).filter((k: string) => k === "red_passed").length).toBe(1);
  }, 240000);

  it("AC180 (e): a test using the task's code with expect from the wrong package gets it moved, one event naming expect, and red is accepted", async () => {
    const id = await approved([sourcePlan, edit(LOUD, "", WRONG_PACKAGE_TEST), finish, fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const added = job.events.filter((e: any) => e.kind === "red_test_imports_added");
    expect(added.length).toBe(1);
    expect(added[0].detail).toContain(LOUD);
    expect(added[0].detail).toContain("expect");
    expect(kinds(job)).toContain("red_passed");
    expect(worktreeFile(job, LOUD)).not.toContain('from "expect"');
  }, 240000);
});

// FR182 (5), AC181 (c): run tbjuyo's package.test.ts (task 1 of a three-task plan) reads files that tasks 2 and 3 own.
const TBJUYO_PACKAGE_TEST = String.raw`import { describe, it, expect } from "bun:test";
import { readFileSync } from "fs";

describe("React dependencies", () => {
  it("should have react in devDependencies", () => {
    const packageJson = JSON.parse(readFileSync("package.json", "utf-8"));
    expect(packageJson.devDependencies).toHaveProperty("react");
  });

  it("should have @vitejs/plugin-react in devDependencies", () => {
    const packageJson = JSON.parse(readFileSync("package.json", "utf-8"));
    expect(packageJson.devDependencies).toHaveProperty("@vitejs/plugin-react");
  });

  it("should have react-dom in devDependencies", () => {
    const packageJson = JSON.parse(readFileSync("package.json", "utf-8"));
    expect(packageJson.devDependencies).toHaveProperty("react-dom");
  });
});

describe("Entry point files", () => {
  it("should have index.html", () => {
    const html = readFileSync("index.html", "utf-8");
    expect(html.length).toBeGreaterThan(0);
    expect(html).toContain("<div id=\"root\"></div>");
  });

  it("should have vite.config.ts", () => {
    const config = readFileSync("vite.config.ts", "utf-8");
    expect(config.length).toBeGreaterThan(0);
    expect(config).toContain("react()");
  });

  it("should have src/main.tsx", () => {
    const main = readFileSync("src/main.tsx", "utf-8");
    expect(main.length).toBeGreaterThan(0);
    expect(main).toContain("ReactDOM.createRoot");
  });
});
`;

describe("red stage reads of files the task may not create (FR182)", () => {
  it("a red test reading another task's files is sent back naming the owning tasks and is never protected", async () => {
    const plan = planOf(
      { goal: "add the React dependencies and the entry page", files: ["package.json", "index.html"], test_file: "package.test.ts", unit_test_command: "bun test package.test.ts", scenarios: ["Shout at Ann"] },
      { goal: "configure vite", files: ["vite.config.ts"], test_file: "", unit_test_command: "bun test", scenarios: [] },
      { goal: "mount the app", files: ["src/main.tsx"], test_file: "src/main.test.tsx", unit_test_command: "bun test src/main.test.tsx", scenarios: [] },
    );
    const write = edit("package.test.ts", "", TBJUYO_PACKAGE_TEST);
    const id = await approved([plan, write, finish, write, finish, write, finish]);
    const job = await waitUntil(id, (j) => checkFailedEvents(j).some((d) => d.includes("which this task may not create")), "a check_failed event for the out-of-task reads");
    const detail = checkFailedEvents(job).find((d) => d.includes("which this task may not create")) as string;
    expect(detail).toContain("reads vite.config.ts, src/main.tsx, which this task may not create (they belong to task 2, task 3)");
    // the rejected stage ran no lint or unit command, and the test was not locked
    expect(reds(job)).toEqual([]);
    expect(job.protected_tests.some((p: any) => p.sha256 === sha(TBJUYO_PACKAGE_TEST))).toBe(false);
    expect(kinds(job)).not.toContain("red_passed");
  }, 240000);
});

// FR183 (5), AC182 (d): run rbu9pd's src/main.test.tsx (task 3 of a plan) has no check but an unconditional throw.
const RBU9PD_MAIN_TEST = String.raw`import { describe, it } from "bun:test";
import { expect } from "bun:test";

// This test verifies that src/main.tsx exists and references App.
// Since main.tsx does not exist yet, this test should fail with a module resolution error.
describe("src/main.tsx", () => {
  it("should import the App component and render it into #root", async () => {
    const mod = await import("./main");
    // If we reach here, main.tsx exists. We expect it to not exist yet for this red stage.
    throw new Error("src/main.tsx should not exist yet in the red stage");
  });
});
`;

describe("red stage test that always throws (FR183, AC182 (d))", () => {
  it("a red test whose only check is an unconditional throw is sent back naming the test and is never protected", async () => {
    // the previous test's job may still be using the shared scripted replies; let it stop first
    await waitUntil(currentJobId, (j) => j.state === "stuck", "stuck");
    const plan = planOf({ goal: "mount the app", files: ["src/main.tsx"], test_file: "src/main.test.tsx", unit_test_command: "bun test src/main.test.tsx", scenarios: ["Shout at Ann"] });
    const write = edit("src/main.test.tsx", "", RBU9PD_MAIN_TEST);
    const id = await approved([plan, write, finish, write, finish, write, finish]);
    const job = await waitUntil(id, (j) => checkFailedEvents(j).some((d) => d.includes("always throws")), "a check_failed event for the always-throwing test");
    const detail = checkFailedEvents(job).find((d) => d.includes("always throws")) as string;
    expect(detail).toContain('always throws in "should import the App component and render it into #root"');
    // the rejected stage ran no lint or unit command, and the test was not locked
    expect(reds(job)).toEqual([]);
    expect(job.protected_tests.some((p: any) => p.sha256 === sha(RBU9PD_MAIN_TEST))).toBe(false);
    expect(kinds(job)).not.toContain("red_passed");
  }, 240000);
});
