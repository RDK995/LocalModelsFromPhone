import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { delimiter, join } from "path";
import { tmpdir } from "os";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51zc-AC1 (FR63, FR70, AC47): a plan's `unit_test_command` of bare `pytest tests/test_greet.py` (run 6 job 05)
 * is run as `uv run pytest tests/test_greet.py`, so it passes with a server PATH that has no pytest on it
 * instead of exiting 127. The real `uv` and a real Python kit project are used (nothing is stubbed).
 */

const base = mkdtempSync(join(tmpdir(), "jobs-uv-run-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
const fakeOllama = {
  chat: () => {
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true };
    })();
  },
} as unknown as OllamaStateClient;

// FR41 log lines go to console.log as JSON; keep the test output readable.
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
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir: join(base, "worktrees"), taskLimits: { taskAttemptCap: 1, taskTurnCap: 8, taskWallMs: 120000 } },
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
    if (job.state === "failed") throw new Error(`job failed, wanted ${what}: ${JSON.stringify(job.events.slice(-3))}`);
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-3), job.checks.slice(-3)])}`);
    await Bun.sleep(50);
  }
}

const proposal = JSON.stringify({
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
const steps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout_steps.py",
      content: `from typing import Any

from behave import then  # pyright: ignore[reportUnknownVariableType]

from kit.greet import greet


@then('the greeting shouts "{expected}"')
def step_check(context: Any, expected: str) -> None:
    shout: Any = greet  # greet takes no loud flag until the task adds it
    try:
        result = shout(context.name, True)
    except TypeError:
        result = None
    assert result == expected
`,
    },
  ],
});
// run 6 job 05's form: a bare pytest, as the plan prompt and the allow-list offer it
const plan = JSON.stringify({ tasks: [{ goal: "shout the greeting", files: ["src/kit/greet.py"], unit_test_command: "pytest tests/test_greet.py", scenarios: ["A scenario"] }] });
const GREET = 'def greet(name: str, loud: bool = False) -> str:\n    if loud:\n        return f"HELLO, {name.upper()}!"\n    return f"Hello, {name}!"\n';
const edit = JSON.stringify({ action: "edit", path: "src/kit/greet.py", content: GREET });
const finish = JSON.stringify({ action: "finish", summary: "done" });

/** The current PATH without any directory that holds a `pytest` executable (the server's PATH, per the diagnosis). */
function pathWithoutPytest(): string {
  const dirs = (process.env.PATH ?? "").split(delimiter).filter((d) => d !== "");
  return dirs.filter((d) => Bun.which("pytest", { PATH: d }) === null).join(delimiter);
}

describe("a bare pytest in a Python plan runs as uv run pytest (M51zc-AC1)", () => {
  it("passes on code that passes its tests with no pytest on PATH, and the check record names `uv run pytest tests/test_greet.py`", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "pydemo", language: "python" });

    const savedPath = process.env.PATH;
    const PATH = pathWithoutPytest();
    expect(Bun.which("pytest", { PATH })).toBeNull();
    expect(Bun.which("uv", { PATH })).not.toBeNull();
    try {
      replies.length = 0;
      replies.push(JSON.stringify({ questions: [] }), proposal);
      const created = (await (await post("/v1/jobs", { project: "pydemo", request: "shout at people" })).json()) as any;
      await waitUntil(created.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
      replies.push(steps, plan, edit, finish);
      process.env.PATH = PATH;
      expect((await post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);
      const job = await waitUntil(created.id, (j) => j.checks.some((c: any) => c.task === 0 && c.check === "unit") || j.state === "stuck", "the unit check");
      const unit = job.checks.find((c: any) => c.task === 0 && c.check === "unit");
      expect(unit).toMatchObject({ check: "unit", command: "uv run pytest tests/test_greet.py", exit_status: 0 });
    } finally {
      process.env.PATH = savedPath;
    }
  }, 480000);
});
