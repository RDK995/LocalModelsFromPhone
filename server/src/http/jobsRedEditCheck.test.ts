import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-rededitcheck-"));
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
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const kinds = (job: any) => job.events.map((e: any) => e.kind);
const lastUser = (r: any) => r.messages.at(-1).content as string;
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const worktreeFile = (job: any, path: string) => readFileSync(join(job.worktree.path, path), "utf-8");

// FR213 (1)-(3), AC212 (c), (d), owner Option A 2026-11-12: the run's real attempt-2 draft (no bun:test import, bare describe/it/expect).
const IDX_TEST = "src/index.test.ts";
const REAL_DRAFT = `import { countWords } from "./index";\n\ndescribe("index", () => {\n  it("re-exports countWords", () => {\n    expect(typeof countWords).toBe("function");\n  });\n});\n`;
const COUNT_SRC = 'export function countWords(text: string): number {\n  return text.split(" ").length;\n}\n';
const indexTask = { goal: "count words", files: ["src/index.ts", "package.json"], test_file: IDX_TEST, unit_test_command: `bun test ${IDX_TEST}`, scenarios: ["Shout at Ann"] };

describe("red-stage per-edit check handles what the red check handles (FR213)", () => {
  it("setup: a ready TypeScript project whose per-file typecheck is a script printing what tsc prints for the real draft", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    // the script stands in for `bunx tsc --noEmit` (too slow and network-bound for a test worktree): it prints the lines tsc
    // prints while src/index.ts is missing, and a TS2307 for any file that imports ./nope.
    writeFileSync(join(base, "lint.sh"), "exit 0\n");
    writeFileSync(
      join(base, "tc.sh"),
      [
        "if [ -f src/index.test.ts ] && [ ! -f src/index.ts ]; then",
        `  echo "src/index.test.ts(1,28): error TS2307: Cannot find module './index' or its corresponding type declarations."`,
        `  echo "src/index.test.ts(3,1): error TS2582: Cannot find name 'describe'. Do you need to install type definitions for a test runner?"`,
        `  echo "src/index.test.ts(4,3): error TS2593: Cannot find name 'it'. Do you need to install type definitions for a test runner?"`,
        `  echo "src/index.test.ts(5,5): error TS2304: Cannot find name 'expect'."`,
        "  exit 2",
        "fi",
        'if grep -q "./nope" src/index.ts 2>/dev/null; then',
        `  echo "src/index.ts(1,1): error TS2307: Cannot find module './nope' or its corresponding type declarations."`,
        "  exit 2",
        "fi",
        "",
      ].join("\n"),
    );
    const cfg = JSON.parse(readFileSync(configFile, "utf-8"));
    cfg.projects[0].commands.lint_file = `sh ${join(base, "lint.sh")} {file}`;
    cfg.projects[0].commands.typecheck_file = `sh ${join(base, "tc.sh")}`;
    writeFileSync(configFile, JSON.stringify(cfg));
  }, 240000);

  it("AC4: the attempt-2 draft's edit turn has no 'fix it', has the handled line, and red is accepted with the bun:test import added", async () => {
    const id = await approved([planOf(indexTask), edit(IDX_TEST, "", REAL_DRAFT), finish, edit("src/index.ts", "", COUNT_SRC), finish]);
    const job = await waitUntil(id, (j) => j.events.some((e: any) => e.kind === "red_passed") || ["stuck", "ready_for_sign_off"].includes(j.state), "red_passed");
    const feedback = lastUser(workerRequests()[1]);
    expect(feedback).toContain("Edit applied to src/index.test.ts");
    expect(feedback).not.toContain("fix it");
    expect(feedback).not.toMatch(/check of .* (failed \(|did not finish)/);
    expect(feedback).toContain("the server adds describe, it, expect to the bun:test import");
    expect(feedback).toContain('"./index" is src/index.ts, the code the green stage writes');
    expect(kinds(job)).toContain("red_passed");
    expect(kinds(job)).toContain("red_test_imports_added");
    expect(worktreeFile(job, IDX_TEST)).toBe(`import { describe, it, expect } from "bun:test";\n${REAL_DRAFT}`);
    // let the job finish its green stage so it does not take the next test's scripted replies
    await waitUntil(id, (j) => !["queued", "running"].includes(j.state), "the job to stop running");
  }, 240000);

  it("AC5: a green-stage edit whose typecheck reports a missing module still gets 'fix it'", async () => {
    const bad = 'import { x } from "./nope";\nexport const countWords = (t: string): number => x + t.length;\n';
    const id = await approved([planOf(indexTask), edit(IDX_TEST, "", REAL_DRAFT), finish, edit("src/index.ts", "", bad), finish]);
    await waitUntil(id, (j) => j.events.some((e: any) => e.kind === "red_passed") || ["stuck", "ready_for_sign_off"].includes(j.state), "red_passed");
    await waitUntil(id, () => workerRequests().length >= 4 || false, "the green edit turn");
    const feedback = lastUser(workerRequests()[3]);
    expect(feedback).toContain("The edit stays applied; fix it.");
    expect(feedback).toContain("Cannot find module './nope'");
    await waitUntil(id, (j) => !["queued", "running"].includes(j.state), "the job to stop running");
  }, 240000);
});
