import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-redbare-"));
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


const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const sha = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex");
const checkFailedEvents = (job: any): string[] => job.events.filter((e: any) => e.kind === "check_failed").map((e: any) => e.detail as string);

// FR191 (3), AC190 (d): run vzcoje's attempt-1 red test for src/index.test.ts, verbatim from
// .harness/evidence/e2e/2026-11-10T03-49-27-072Z-vzcoje/jobs/85a2fabe-8324-4009-bc12-ce8f227cd54e.json, model_calls[4].reply ("content").
// It reads the page by the bare name 'index.html' next to the test and fails because the page is missing.
const VZCOJE_ATTEMPT_1 = String.raw`import { test } from 'bun:test';
import * as fs from 'fs';
import * as path from 'path';

const htmlContent = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');

// Helper to check if the HTML content contains a given selector/element
test('HTML skeleton has header element', () => {
  const regex = /<header[\s>]/i;
  const found = htmlContent.match(regex);
  if (!found) throw new Error('HTML skeleton is missing <header>');
});

test('HTML skeleton has input field with placeholder attribute', () => {
  const regex = /<input[^>]+placeholder=["'][^"']+["'][^>]*>/i;
  const found = htmlContent.match(regex);
  if (!found) throw new Error('Input field is missing placeholder attribute or not present');
});

test('HTML skeleton has button', () => {
  const regex = /<button[\s>]/i;
  const found = htmlContent.match(regex);
  if (!found) throw new Error('HTML skeleton is missing <button>');
});

test('HTML skeleton has paragraph tag', () => {
  const regex = /<p[\s>][\s\S]*?<\/p>/i;
  const found = htmlContent.match(regex);
  if (!found) throw new Error('HTML skeleton is missing <p> element');
});
`;

describe("red stage with a task file named by its bare name (FR191 (3), AC190 (d))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("a test reading index.html next to it gets past the red content check and red is accepted", async () => {
    const plan = planOf({ goal: "write the page", files: ["src/index.html"], test_file: "src/index.test.ts", unit_test_command: "bun test src/index.test.ts", scenarios: ["Shout at Ann"] });
    const id = await approved([plan, edit("src/index.test.ts", "", VZCOJE_ATTEMPT_1), finish]);
    const job = await waitUntil(id, (j) => j.events.some((e: any) => e.kind === "red_passed"), "red_passed");
    expect(checkFailedEvents(job).some((d) => d.includes("does not use"))).toBe(false);
    expect(workerRequests().some((r) => lastUser(r).includes("does not use"))).toBe(false);
    expect(kinds(job)).toContain("red_passed");
    expect(job.protected_tests.some((p: any) => p.path === "src/index.test.ts" && p.sha256 === sha(VZCOJE_ATTEMPT_1))).toBe(true);
  }, 240000);
});
