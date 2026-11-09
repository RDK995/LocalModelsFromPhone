import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { RED_GREEN_CONFIG_ONLY_RULE, RED_GREEN_TEST_COMMAND_RULE, RED_GREEN_TEST_FILE_RULE, RED_GREEN_TEST_NOT_COUNTED_RULE } from "../jobs/taskPlan";

/**
 * M63p-T1 (FR118): a job planned under the red/green rule asks for a test_file per task, accepts 2 files plus the test file, and the server fills in a source task's missing test file (FR178).
 */

const base = mkdtempSync(join(tmpdir(), "jobs-plan-redgreen-"));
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
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir: join(base, "worktrees"), taskLimits: { taskAttemptCap: 1, redGreen: true } },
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
const good = { goal: "write farewell", files: ["src/kit/farewell.py", "src/kit/util.py"], test_file: "tests/test_farewell.py", unit_test_command: "uv run pytest tests/test_farewell.py", scenarios: ["A scenario"] };
const noTestFile = { goal: "write farewell", files: ["src/kit/farewell.py"], unit_test_command: "uv run pytest tests/test_farewell.py", scenarios: ["A scenario"] };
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

describe("red/green planning (M63p T1)", () => {
  it("setup: a ready Python project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "pydemo", language: "python" });
  }, 240000);

  it("the plan request carries no test_file in its format and none of the red/green sentences; a plan with 2 files plus a test file is accepted without a re-plan", async () => {
    const id = await approved([plan(good)]);
    const job = await waitUntil(id, (j) => kinds(j).includes("plan_accepted"), "plan_accepted");
    const [p] = planRequests();
    expect(p.format.properties.tasks.items.properties.test_file).toBeUndefined();
    expect(p.format.properties.tasks.items.properties.unit_test_command).toBeUndefined();
    expect(p.format.properties.tasks.items.required).toEqual(["goal", "files", "scenarios"]);
    expect(p.format.properties.tasks.items.properties.files.maxItems).toBe(2);
    const system: string = p.messages[0].content;
    for (const rule of [RED_GREEN_TEST_FILE_RULE, RED_GREEN_TEST_COMMAND_RULE, RED_GREEN_TEST_NOT_COUNTED_RULE, RED_GREEN_CONFIG_ONLY_RULE]) expect(system).not.toContain(rule);
    expect(kinds(job)).not.toContain("plan_rejected");
    expect(job.task_rule).toBe("red_green");
    expect(job.plan.tasks[0].files).toEqual(good.files);
    expect(job.plan.tasks[0].test_file).toBe("tests/test_farewell.py");
    await waitUntil(id, (j) => j.state !== "queued" && j.state !== "running", "the job to settle");
  }, 240000);

  it("a source task without test_file has it filled in and is accepted on the first plan call", async () => {
    const id = await approved([plan(noTestFile)]);
    const job = await waitUntil(id, (j) => kinds(j).includes("plan_accepted"), "plan_accepted");
    const calls = job.model_calls.filter((c: any) => c.step === "plan");
    expect(calls[0].outcome).toBe("ok");
    expect(planRequests().length).toBe(1);
    expect(kinds(job)).not.toContain("plan_rejected");
    expect(job.plan.tasks[0].test_file).toBe("tests/test_farewell.py");
    expect(job.plan.tasks[0].unit_test_command).toBe("uv run pytest tests/test_farewell.py");
    const added = job.events.filter((e: any) => e.kind === "plan_test_file_added");
    expect(added.length).toBe(1);
    expect(added[0].detail).toContain("task 1");
    expect(added[0].detail).toContain("tests/test_farewell.py");
    await waitUntil(id, (j) => j.state !== "queued" && j.state !== "running", "the job to settle");
  }, 240000);
});
