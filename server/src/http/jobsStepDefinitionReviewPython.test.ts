import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/** M51q / FR78 (B): the new step definitions are reviewed by a fresh-context job-model call after lint/typecheck and before the red gate. */

const base = mkdtempSync(join(tmpdir(), "jobs-sdr-py-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const replies: string[] = [];
const requests: any[] = [];
/** Replies in this set end with done_reason "length", as Ollama reports a reply that hit its output limit. */
const cutOffReplies = new Set<string>();
const fakeOllama = {
  chat: (request: any) => {
    requests.push(JSON.parse(JSON.stringify(request)));
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield {
        message: { role: "assistant", content },
        done: true,
        done_reason: cutOffReplies.has(content) ? "length" : "stop",
        load_duration: 11,
        prompt_eval_count: 22,
        prompt_eval_duration: 33,
        eval_count: 44,
        eval_duration: 55,
      };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
setValidToken("t");
// stepDefinitionReview is not set: the default (on) is what production runs. Only this review is under test.
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, jobsDir, worktreesDir: join(base, "worktrees") } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitFor(id: string, state: string, waitingFor?: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (job.state === state && (waitingFor === undefined || job.waiting_for === waitingFor)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${state} ${JSON.stringify(job.events)}`);
    await Bun.sleep(50);
  }
}

/** A frozen job goes straight on to planning (unscripted replies are "{}", so it ends stuck at the plan): wait for that, so it cannot take the next test's replies. */
async function waitForFrozen(id: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    const frozen = job.events.some((e: any) => e.kind === "checks_frozen");
    if (frozen && job.state === "stuck") return job;
    if (job.state === "stuck") throw new Error(`job stuck before the checks were frozen: ${JSON.stringify(job.events)}`);
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted frozen checks`);
    await Bun.sleep(50);
  }
}

const askQ = JSON.stringify({ questions: [] });
const proposal = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      given: [{ phrase: 'the name "{name}"', args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }],
    },
  ],
});
const header = (names: string) => `from typing import Any\n\nfrom behave import ${names}  # pyright: ignore[reportUnknownVariableType]\n\n\n`;
const good = JSON.stringify({
  files: [
    {
      path: "features/steps/shout_steps.py",
      content: header("then") + '# PY-NEW-STEP-MARKER-8813\n@then(\'the greeting shouts "{expected}"\')\ndef step_check(context: Any, expected: str) -> None:\n    assert context.greeting == expected\n',
    },
  ],
});
// a project with no step library has to define every step the scenario uses as new
const bareProposal = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      given: [{ new_step: 'the name is "Ann"' }],
      when: [{ new_step: "I greet them" }],
      then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }],
    },
  ],
});
const goodBare = JSON.stringify({
  files: [
    {
      path: "features/steps/shout_steps.py",
      content:
        header("given, then, when") +
        '# PY-NEW-STEP-MARKER-8813\n@given(\'the name is "{name}"\')\ndef step_name(context: Any, name: str) -> None:\n    context.name = name\n\n\n' +
        '@when("I greet them")\ndef step_greet(context: Any) -> None:\n    context.greeting = "nothing yet"\n\n\n' +
        '@then(\'the greeting shouts "{expected}"\')\ndef step_check(context: Any, expected: str) -> None:\n    assert context.greeting == expected\n',
    },
  ],
});
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
const isReview = (r: any) => r.format?.properties?.verdict !== undefined;
const eventsOf = (job: any, kind: string): string[] => job.events.filter((e: any) => e.kind === kind).map((e: any) => e.detail);
const gitIn = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", ...args], { cwd });
  return new TextDecoder().decode(r.stdout) + new TextDecoder().decode(r.stderr);
};

async function review(project: string, proposalJson: string = proposal, written: string = good): Promise<{ user: string; system: string; job: any }> {
  replies.length = 0;
  replies.push(askQ, proposalJson);
  const id = ((await (await post("/v1/jobs", { project, request: "greet someone loudly" })).json()) as any).id as string;
  await waitFor(id, "waiting_for_you", "approval");
  replies.push(written, pass);
  const from = requests.length;
  expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
  const job = await waitForFrozen(id);
  const sent = requests.slice(from).filter(isReview);
  expect(sent).toHaveLength(1);
  return { user: sent[0].messages[1].content as string, system: sent[0].messages[0].content as string, job };
}

describe("M51x step-definition review sees existing step files (Python)", () => {
  it("setup: a ready Python project with an existing step-definition file, and one with none", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    const folder = (await createProject(configFile, { name: "demo", language: "python" })).folder;
    writeFileSync(join(folder, "features/steps/zz_library_steps.py"), "# PY-EXISTING-LIBRARY-MARKER-6604\n");
    gitIn(folder, "add", "-A");
    gitIn(folder, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "library");
    const bare = (await createProject(configFile, { name: "bare", language: "python" })).folder;
    // behave needs the steps folder to exist, so it keeps one non-code file
    gitIn(bare, "rm", "-r", "-q", "-f", "--ignore-unmatch", "features/steps");
    mkdirSync(join(bare, "features/steps"), { recursive: true });
    writeFileSync(join(bare, "features/steps/README.md"), "Step definitions go here.\n");
    gitIn(bare, "add", "-A");
    gitIn(bare, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "--allow-empty", "-m", "no step files");
  }, 240000);

  it("M51x-AC1: the request carries the existing Python step files as already in the project and not under review, apart from the new file under review", async () => {
    const { user } = await review("demo");
    const existingAt = user.indexOf("The project's existing step-definition files");
    const reviewAt = user.indexOf("The new step definitions to review");
    expect(existingAt).toBeGreaterThan(-1);
    expect(reviewAt).toBeGreaterThan(existingAt);
    const existingSection = user.slice(existingAt, reviewAt);
    const reviewSection = user.slice(reviewAt);
    expect(existingSection).toContain("already in the project");
    expect(existingSection).toContain("not under review");
    expect(existingSection).toContain("features/steps/zz_library_steps.py");
    expect(existingSection).toContain("PY-EXISTING-LIBRARY-MARKER-6604");
    expect(existingSection).not.toContain("PY-NEW-STEP-MARKER-8813");
    expect(reviewSection).toContain("features/steps/shout_steps.py");
    expect(reviewSection).toContain("PY-NEW-STEP-MARKER-8813");
    expect(reviewSection).not.toContain("PY-EXISTING-LIBRARY-MARKER-6604");
  }, 240000);

  it("M51x-AC2: the Python review's instructions name the existing files as the step library's code and defining a step again as a reason to fail", async () => {
    const { system } = await review("demo");
    expect(system).toContain("step library's code");
    expect(system).toContain("are not under review");
    expect(system).toContain("defines again a step that the existing step-definition files already define");
    expect(system).toContain("red gate requires each new scenario to fail before the change is made");
  }, 240000);

  it("M51x-AC3: a Python project with no existing step-definition files still gets its review, and the request says there are none", async () => {
    const { user, job } = await review("bare", bareProposal, goodBare);
    expect(user).toContain("The project has no existing step-definition files.");
    expect(user).toContain("PY-NEW-STEP-MARKER-8813");
    expect(eventsOf(job, "step_definition_review")).toEqual(["attempt 1: review: passed"]);
  }, 240000);
});
