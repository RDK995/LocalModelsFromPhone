import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzze-AC3 (FR175 (2), AC174 (c)): after a task is split, only the first sub-task inherits the parent's ladder (its attempt
 * count and last failure); the other sub-tasks start with a fresh one, so their first worker request carries no
 * "The previous attempt failed" note and one failed attempt is a task_retry, not a task_question.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-split-fresh-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true };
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
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir: join(base, "wt"), taskLimits: { clock: () => 0, taskTurnCap: 4, taskWallMs: 600_000, redGreen: true } },
});
afterAll(() => server.stop(true));
const post = (path: string, body?: unknown) => fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-4), job.model_calls.slice(-3)])}`);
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

const NEW_TEST = "src/shout.test.ts";
const SUB_TEST = "src/loud.test.ts";
const GOALS = ["make greet take a loud flag", "tidy greet", "document greet"];
const task = (goal: string, testFile: string, over: object = {}) => ({
  goal,
  files: ["src/greet.ts"],
  test_file: testFile,
  unit_test_command: `bun test ${testFile}`,
  scenarios: ["Shout at Ann"],
  ...over,
});
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const failingTest = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n`;
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const NOTE = "The previous attempt failed";

const threeWaySplit = planOf(
  task(GOALS[0], SUB_TEST),
  task(GOALS[1], "src/tidy.test.ts", { scenarios: [] }),
  task(GOALS[2], "src/docs.test.ts", { scenarios: [] })
);
const requestsFor = (goal: string) => requests.filter((r) => JSON.stringify(r).includes(goal));

describe("only the first sub-task of a split inherits the parent's ladder (M63zzze)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63zzze-AC3: sub-task 1 carries the parent's failure; sub-task 2 starts clean and one failed attempt is a retry, not a question", async () => {
    replies.length = 0;
    replies.push(JSON.stringify({ questions: [] }), shout);
    const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    replies.push(
      goodSteps,
      planOf(task("shout the greeting", NEW_TEST)),
      finish, // attempt 1: no test change, sent back inside the attempt (FR208 (2))
      finish, // attempt 1: second no test change, so the attempt ends
      finish, // attempt 2: no test change, sent back inside the attempt
      finish, // attempt 2: second no test change, so the attempt ends
      edit(NEW_TEST, failingTest), // attempt 3: red passes
      finish,
      edit("src/greet.ts", GREET_LOUD), // green runs out of turns
      edit("src/greet.ts", GREET_LOUD + "// still going\n"),
      threeWaySplit,
      edit(SUB_TEST, failingTest), // sub-task 1: red
      finish,
      edit("src/greet.ts", GREET_LOUD), // sub-task 1: green
      finish,
      finish // sub-task 2, attempt 1: no test change, so it fails
    );
    requests.length = 0;
    expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
    const done = await waitUntil(
      job.id,
      (j) => {
        const splitAt = j.events.findIndex((e: any) => e.kind === "task_split");
        return j.state === "stuck" || (splitAt >= 0 && j.events.slice(splitAt).some((e: any) => e.kind === "task_retry" || e.kind === "task_question")) || (j.state === "waiting_for_you" && j.waiting_for === "task_question");
      },
      "sub-task 2's first failure"
    );
    const splitAt = done.events.findIndex((e: any) => e.kind === "task_split");
    expect(splitAt).toBeGreaterThanOrEqual(0);
    // the events up to sub-task 2's first failed attempt's outcome (the fake model keeps answering "{}" after that, so later events are not the question here)
    const rest = done.events.slice(splitAt + 1);
    const outcomeAt = rest.findIndex((e: any) => e.kind === "task_retry" || e.kind === "task_question");
    const after = rest.slice(0, outcomeAt + 1);
    const sub1 = requestsFor(GOALS[0]);
    const sub2 = requestsFor(GOALS[1]);
    expect({
      sub1FirstRequestCarriesParentFailure: JSON.stringify(sub1[0] ?? null).includes(NOTE),
      sub2FirstRequestCarriesNote: JSON.stringify(sub2[0] ?? null).includes(NOTE),
      sub2Retried: after.some((e: any) => e.kind === "task_retry" && e.detail.startsWith("task 2:")),
      questionAsked: after.some((e: any) => e.kind === "task_question"),
    }).toEqual({ sub1FirstRequestCarriesParentFailure: true, sub2FirstRequestCarriesNote: false, sub2Retried: true, questionAsked: false });
  }, 240000);
});
