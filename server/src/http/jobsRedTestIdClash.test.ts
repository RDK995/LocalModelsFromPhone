import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/** M63zzzzzzl T4 (FR249 (4), AC248): a red test whose test id is not the one the approved scenarios name goes back to red once. */

const base = mkdtempSync(join(tmpdir(), "jobs-redtestid-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content, thinking: "hmm" }, done: true, load_duration: 1, prompt_eval_count: 2, prompt_eval_duration: 3, eval_count: 4, eval_duration: 5 };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 3, redGreen: true } } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) => fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 120000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}; ${JSON.stringify(job.events.map((e: any) => e.kind))}`);
    await Bun.sleep(50);
  }
}

const WANT = "delete-button-item1";
const scenarios = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: `the page has an element "button" with the attribute "data-testid" set to "${WANT}"` }],
    },
  ],
});
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const goodSteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the page has an element {string} with the attribute {string} set to {string}", (_tag: string, _attr: string, _value: string) => {\n  assert.equal(loud("Ann", true), "HELLO, ANN!");\n});\n`,
    },
  ],
});
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const LOUD = "src/loud.test.ts";
const testWith = (id: string): string =>
  `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\nconst getByTestId = (id: string): string => id;\ntest("loud", () => {\n  const loud = greet as (name: string, loud?: boolean) => string;\n  expect(getByTestId(${id})).toBeTruthy();\n  expect(loud("Ann", true)).toBe("HELLO, ANN!");\n});\n`;
const WRONG = testWith("`delete-item-${1}`");
const RIGHT = testWith(`"${WANT}"`);
const GREET_LOUD = edit("src/greet.ts", "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n");
const task = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const lastUser = (r: any) => r.messages.at(-1).content as string;
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const sendBacks = (job: any) => job.events.filter((e: any) => e.kind === "red_test_send_back" && String(e.detail).includes("test id"));

async function approved(afterApprove: string[]): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), scenarios);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(goodSteps, ...afterApprove);
  requests.length = 0;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}

describe("a red test with the wrong test id (FR249 (4))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("goes back to red once with the scenario's id in the feedback; the second red reply is accepted", async () => {
    const id = await approved([planOf(task), edit(LOUD, WRONG), finish, edit(LOUD, RIGHT), finish, GREET_LOUD, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "past red");
    expect(sendBacks(job).length).toBe(1);
    expect(sendBacks(job)[0].detail).toContain(WANT);
    const sent = workerRequests().filter((r) => lastUser(r).includes(WANT) && lastUser(r).includes("delete-item-${1}"));
    expect(sent.length).toBe(1);
    expect(lastUser(sent[0])).toContain(`Use ${WANT}`);
    expect(job.protected_tests.map((t: any) => t.path)).toEqual([LOUD]);
    expect(job.task_stages.map((s: any) => `${s.stage}:${s.result}`)[0]).toBe("red:passed");
    expect(job.state).toBe("ready_for_sign_off");
  }, 240000);

  it("keeps today's path when the first red reply already uses the scenario's id", async () => {
    const id = await approved([planOf(task), edit(LOUD, RIGHT), finish, GREET_LOUD, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "past red");
    expect(sendBacks(job).length).toBe(0);
    expect(job.state).toBe("ready_for_sign_off");
  }, 240000);
});
