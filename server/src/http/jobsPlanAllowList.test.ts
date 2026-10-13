import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51l-AC1 / AC2: a plan whose unit_test_command the allow-list refuses is sent back with the reason,
 * and the plan request names the allowed unit test commands for the project's language.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-plan-allow-"));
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
  jobs: { jobsDir: join(base, "jobs"), worktreesDir: join(base, "worktrees"), taskLimits: { taskAttemptCap: 1 } },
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

// Python fixtures (as in jobsPackages.test.ts)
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

from behave import given, then, when  # pyright: ignore[reportUnknownVariableType, reportUnusedImport]

from kit.greet import greet  # pyright: ignore[reportUnusedImport]

`;
const pySteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout_steps.py",
      content: `${PY_HEADER}@then('the greeting shouts "{expected}"')\ndef step_check(context: Any, expected: str) -> None:\n    assert context.greeting == expected\n`,
    },
  ],
});
const pyTask = (unit_test_command: string) => ({ goal: "shout the greeting", files: ["src/kit/greet.py"], unit_test_command, scenarios: ["A scenario"] });
const planOf = (task: object) => JSON.stringify({ tasks: [task] });

const tsProposal = JSON.stringify({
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
const tsSteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});

async function approved(project: string, proposal: string, steps: string, afterApprove: string[]): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposal);
  const job = (await (await post("/v1/jobs", { project, request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(steps, ...afterApprove);
  requests.length = 0;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const planRequests = () => requests.filter((r) => r.format?.properties?.tasks);
const kinds = (job: any) => job.events.map((e: any) => e.kind);

describe("plan unit_test_command against the allow-list (M51l)", () => {
  it("setup: a ready TypeScript project and a ready Python project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    await createProject(configFile, { name: "pydemo", language: "python" });
  }, 240000);

  it("M51l-AC1: a Python plan with 'python -m pytest' is rejected naming it, the retry carries the reason, and 'uv run pytest' is accepted", async () => {
    const bad = pyTask("python -m pytest tests/test_greet.py -q");
    const good = pyTask("uv run pytest tests/test_greet.py -q");
    const id = await approved("pydemo", pyProposal, pySteps, [planOf(bad), planOf(good)]);
    const job = await waitUntil(id, (j) => kinds(j).includes("plan_accepted"), "plan_accepted");
    const calls = job.model_calls.filter((c: any) => c.step === "plan");
    expect(calls[0].outcome).toBe("invalid");
    expect(calls[0].detail).toContain('"python -m pytest tests/test_greet.py -q" is not allowed');
    expect(kinds(job)).toContain("plan_rejected");
    const plans = planRequests();
    expect(plans[0].messages[1].content).not.toContain("rejected");
    expect(plans[1].messages[1].content).toContain("Your previous plan was rejected");
    expect(plans[1].messages[1].content).toContain('"python -m pytest tests/test_greet.py -q" is not allowed');
    expect(job.plan.tasks[0].unit_test_command).toBe("uv run pytest tests/test_greet.py -q");
  }, 240000);

  it("M51l-AC2: the plan request names the allowed unit test commands of a Python project", async () => {
    const id = await approved("pydemo", pyProposal, pySteps, [planOf(pyTask("uv run pytest"))]);
    await waitUntil(id, (j) => kinds(j).includes("plan_accepted"), "plan_accepted");
    const [p] = planRequests();
    expect(p.messages[0].content).toContain("uv run pytest");
    expect(p.messages[0].content).toContain("pytest");
    expect(p.messages[0].content).not.toContain("bun test");
  }, 240000);

  it("M51l-AC2: the plan request names the allowed unit test commands of a TypeScript project", async () => {
    const task = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] };
    const id = await approved("demo", tsProposal, tsSteps, [planOf(task)]);
    await waitUntil(id, (j) => kinds(j).includes("plan_accepted"), "plan_accepted");
    const [p] = planRequests();
    expect(p.messages[0].content).toContain("bun test");
    expect(p.messages[0].content).not.toContain("uv run pytest");
  }, 240000);
});
