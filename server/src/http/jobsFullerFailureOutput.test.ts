import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

const base = mkdtempSync(join(tmpdir(), "jobs-fuller-output-"));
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
      };
    })();
  },
} as unknown as OllamaStateClient;

// FR41 log lines go to console.log as JSON; swallow them to keep the test output quiet.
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
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
// FR71 (M45): one attempt per task, so a failing task makes the job stuck at once, as these tests were written to show.
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 1 } } });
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
const planOf = (task: object) => JSON.stringify({ tasks: [task] });
const goodTask = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] };
const goodPlan = planOf(goodTask);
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
  currentJobId = job.id;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const lastUser = (r: any) => r.messages.at(-1).content as string;

const THROWING =
  "export function greet(name: string, loud = false): string {\n  if (loud) {\n    const lines = Array.from({ length: 120 }, (_, i) => `neutral detail line ${i} padding padding padding`);\n    lines.splice(60, 0, `error: the loud mode broke for ${name}`);\n    throw new Error(lines.join(\"\\n\"));\n  }\n  return `Hello, ${name}!`;\n}\n";
const NO_COMMA = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";

describe("check output sent to the worker is fuller (M51zzw)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M51zzw-AC2: output that fits the cap reaches the worker whole, including lines the old trim dropped", async () => {
    const id = await approved([goodPlan, edit("src/greet.ts", "", NO_COMMA), finish, ...Array(12).fill("oops")]);
    const job = await waitUntil(id, (j) => j.state === "stuck", "stuck");
    const failed = job.checks.find((c: any) => c.check === "scenarios");
    expect(failed.exit_status).not.toBe(0);
    expect(failed.output.length).toBeLessThanOrEqual(4000);
    const next = lastUser(workerRequests()[2]);
    expect(next).toContain("The scenarios check failed");
    expect(next).toContain("AssertionError");
    expect(next).toContain("+ 'HELLO ANN!'");
    expect(next).toContain("- 'HELLO, ANN!'");
    // the timing line and the runner banner were dropped by the old trim; short output is now sent whole
    expect(next).toContain("executing your code");
    expect(next).toContain("$ bun --bun cucumber-js");
    expect(next).toContain(failed.output);
  }, 240000);

  it("M51zzw-AC2: longer output reaches the worker as the failure lines plus their nearest neighbours, within 4 000 characters", async () => {
    const id = await approved([goodPlan, edit("src/greet.ts", "", THROWING), finish, ...Array(12).fill("oops")]);
    const job = await waitUntil(id, (j) => j.state === "stuck", "stuck");
    const failed = job.checks.find((c: any) => c.check === "scenarios");
    expect(failed.exit_status).not.toBe(0);
    expect(failed.output.length).toBeLessThanOrEqual(4000);
    const next = lastUser(workerRequests()[2]);
    expect(next).toContain("The scenarios check failed");
    expect(next).toContain(failed.output);
    expect(failed.output).toContain("error: the loud mode broke for Ann");
    // neutral lines next to the failure line are filled in; far-away ones are not
    expect(failed.output).toContain("neutral detail line 59 ");
    expect(failed.output).toContain("neutral detail line 61 ");
    expect(failed.output).not.toContain("neutral detail line 30 ");
    expect(failed.output).not.toContain("neutral detail line 100 ");
  }, 240000);
});
