import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51zf-AC1: when a Python task's scenarios check fails at a `Then` step whose assert has no message
 * (run 7 job 06: behave prints a bare `ASSERT FAILED:`), the next worker turn is told which scenario
 * and which step failed, not only the assertion line. behave really runs; nothing is stubbed.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-failure-scenario-"));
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

// Run 7 job 06's form: the frozen Given sets the name to None, and the Then is the kit's message-less assert.
const proposal = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Greet with no name",
      given: [{ new_step: "no name is given" }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ phrase: 'the greeting is "{expected}"', args: ["Hello, friend!"] }],
    },
  ],
});
const steps = JSON.stringify({
  files: [
    {
      path: "features/steps/no_name_steps.py",
      content: `from typing import Any

from behave import given  # pyright: ignore[reportUnknownVariableType]


@given("no name is given")
def step_no_name(context: Any) -> None:
    context.name = None
`,
    },
  ],
});
const plan = JSON.stringify({ tasks: [{ goal: "default the name to friend", files: ["src/kit/greet.py"], unit_test_command: "uv run pytest tests/test_greet.py", scenarios: ["Greet with no name"] }] });
// run 7 job 06's mistake: greet(name='friend') still gets None passed in, so it returns "Hello, None!"
const GREET = 'def greet(name: str | None = "friend") -> str:\n    return f"Hello, {name}!"\n';
const edit = JSON.stringify({ action: "edit", path: "src/kit/greet.py", content: GREET });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const lastUser = (r: any) => r.messages.at(-1).content as string;

describe("the failing scenario and step reach the worker (M51zf)", () => {
  it("setup: a ready Python project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "pydemo", language: "python" });
  }, 240000);

  it("M51zf-AC1: a message-less assert failing at a Then step sends the worker the Scenario: line and the Then step line as well as ASSERT FAILED:", async () => {
    replies.length = 0;
    replies.push(JSON.stringify({ questions: [] }), proposal);
    const created = (await (await post("/v1/jobs", { project: "pydemo", request: "default the name to friend" })).json()) as any;
    await waitUntil(created.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    replies.push(steps, plan, edit, finish, ...Array(12).fill("oops"));
    requests.length = 0;
    expect((await post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);
    const job = await waitUntil(created.id, (j) => j.state === "stuck", "stuck");
    const failed = job.checks.find((c: any) => c.task === 0 && c.check === "scenarios");
    expect(failed.exit_status).not.toBe(0);
    const next = lastUser(workerRequests()[2]);
    expect(next).toContain("The scenarios check failed");
    expect(next).toContain("ASSERT FAILED");
    expect(next).toMatch(/Scenario: Greet with no name/);
    expect(next).toContain('Then the greeting is "Hello, friend!"');
    expect(next).not.toContain("Given no name is given");
  }, 480000);
});
