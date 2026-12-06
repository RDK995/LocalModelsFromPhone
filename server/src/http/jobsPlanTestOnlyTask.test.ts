import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { NEW_TEST_SAME_TASK_RULE, UNIT_TEST_FILE_RULE } from "../jobs/taskPlan";

/**
 * M51zi-AC1 / AC2 / AC3 (API part): a later task that only adds a new test file for code an earlier task
 * changes is sent back with the reason; the retry request carries the reason and fix wording; the planning
 * request carries the new-test-in-the-same-task sentence.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-plan-testonly-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content, thinking: "hmm" }, done: true };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir: join(base, "worktrees"), taskLimits: { taskAttemptCap: 1 } },
});
afterAll(() => server.stop(true));
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}`);
    await Bun.sleep(50);
  }
}

const pyProposal = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "A scenario",
      given: [{ phrase: 'the name "{name}"', args: ["Alice"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: 'the greeting shouts "HELLO, ALICE!"' }],
    },
  ],
});
const PY_HEADER = `from typing import Any

from behave import then  # pyright: ignore[reportUnknownVariableType]

`;
const pySteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout_steps.py",
      content: `${PY_HEADER}@then('the greeting shouts "{expected}"')\ndef step_check(context: Any, expected: str) -> None:\n    assert context.greeting == expected\n`,
    },
  ],
});
const codeOnly = { goal: "write farewell", files: ["src/kit/farewell.py"], unit_test_command: "uv run pytest tests/test_farewell.py", scenarios: ["A scenario"] };
const testOnly = { goal: "test farewell", files: ["tests/test_farewell.py"], unit_test_command: "uv run pytest tests/test_farewell.py", scenarios: [] };
const good = { goal: "write farewell", files: ["src/kit/farewell.py", "tests/test_farewell.py"], unit_test_command: "uv run pytest tests/test_farewell.py", scenarios: ["A scenario"] };
const invented = { ...good, scenarios: ["A scenario", "Invented"] };
const plan = (...tasks: object[]) => JSON.stringify({ tasks });

async function approved(afterApprove: string[]): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), pyProposal);
  const job = (await (await post("/v1/jobs", { project: "pydemo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(pySteps, ...afterApprove);
  requests.length = 0;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const planRequests = () => requests.filter((r) => r.format?.properties?.tasks);
const kinds = (job: any) => job.events.map((e: any) => e.kind);

describe("plan check fix wording and test-only tasks (M51zi)", () => {
  it("setup: a ready Python project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "pydemo", language: "python" });
  }, 240000);

  it("M51zi-AC1: a later task that only adds a new test file for code an earlier task changes is sent back with the reason, the retry request carries it, and a plan with the test in the code's task is accepted", async () => {
    const id = await approved([plan(codeOnly, testOnly), plan(good)]);
    const job = await waitUntil(id, (j) => kinds(j).includes("plan_accepted"), "plan_accepted");
    const calls = job.model_calls.filter((c: any) => c.step === "plan");
    expect(calls[0].outcome).toBe("invalid");
    expect(calls[0].detail).toContain("Task 2 only adds the new test file(s)");
    expect(calls[0].detail).toContain("Put a new test in the same task as the code it tests");
    const plans = planRequests();
    expect(plans[1].messages[1].content).toContain("Your previous plan was rejected");
    expect(plans[1].messages[1].content).toContain("Put a new test in the same task as the code it tests");
    expect(job.plan.tasks.length).toBe(1);
    expect(job.plan.tasks[0].files).toContain("tests/test_farewell.py");
    const started = await waitUntil(id, (j) => j.model_calls.some((c: any) => c.step === "worker"), "a worker turn for task 1");
    expect(started.model_calls.some((c: any) => c.step === "worker")).toBe(true);
    // Let the job settle so its later task turns do not consume the replies or requests of the next test.
    await waitUntil(id, (j) => j.state !== "queued" && j.state !== "running", "the job to settle");
  }, 240000);

  it("M51zi-AC2: the retry request after a rejected plan contains how to fix it", async () => {
    const id = await approved([plan(invented), plan(good)]);
    await waitUntil(id, (j) => kinds(j).includes("plan_accepted"), "plan_accepted");
    const plans = planRequests();
    expect(plans[1].messages[1].content).toContain('Task 1 names the scenario "Invented", which is not one of the approved scenarios.');
    expect(plans[1].messages[1].content).toContain('Use the exact name of an approved scenario, or remove "Invented" from task 1.');
    await waitUntil(id, (j) => j.state !== "queued" && j.state !== "running", "the job to settle");
  }, 240000);

  it("M51zi-AC3: the planning request says a new test goes in the same task as the code it tests", async () => {
    const id = await approved([plan(good)]);
    await waitUntil(id, (j) => kinds(j).includes("plan_accepted"), "plan_accepted");
    const [p] = planRequests();
    const system: string = p.messages[0].content;
    expect(system).toContain(NEW_TEST_SAME_TASK_RULE);
    expect(system).toContain("same task as the code it tests");
    expect(system).not.toContain(UNIT_TEST_FILE_RULE);
    await waitUntil(id, (j) => j.state !== "queued" && j.state !== "running", "the job to settle");
  }, 240000);
});
