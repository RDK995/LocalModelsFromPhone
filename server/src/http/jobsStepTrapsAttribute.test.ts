import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51zzt-AC3 / AC4 (FR88), trap (3): a new step stores its result under an attribute the later library step does not read, through
 * the server API with a scripted fake Ollama. The trap goes back to the model with a plain-words reason naming file, step and trap
 * and uses one attempt; a correct file of the same shape passes untouched; a file the check cannot read for certain (a dynamic
 * attribute) is left alone and reaches the red gate.
 */
const base = mkdtempSync(join(tmpdir(), "jobs-step-traps-attribute-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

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

const configFile = join(base, "projects.json");
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir: join(base, "worktrees") },
});
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitFor(id: string, state: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (job.state === state) return job;
    if (job.state === "failed") throw new Error(`job ${job.state}, wanted ${state}: ${JSON.stringify(job.events)}`);
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${state}`);
    await Bun.sleep(50);
  }
}
/** A job that passes the red gate goes straight on to planning (unscripted replies are "{}", so it ends stuck at the plan). */
async function waitForFrozen(id: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (job.events.some((e: any) => e.kind === "checks_frozen") && job.state === "stuck") return job;
    if (job.state === "stuck") throw new Error(`job stuck before the checks were frozen: ${JSON.stringify(job.events)}`);
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted frozen checks`);
    await Bun.sleep(50);
  }
}

async function approved(project: string, proposal: string, stepReplies: string[]): Promise<{ id: string; from: number }> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposal);
  const job = (await (await post("/v1/jobs", { project, request: "greet someone loudly" })).json()) as any;
  await waitFor(job.id, "waiting_for_you");
  replies.push(...stepReplies);
  const from = requests.length;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return { id: job.id, from };
}
const reply = (path: string, content: string) => JSON.stringify({ files: [{ path, content }] });
const events = (job: any, kind: string): string[] => job.events.filter((e: any) => e.kind === kind).map((e: any) => e.detail as string);
const stepRequests = (from: number) => requests.slice(from).filter((r) => r.format?.properties?.files);
const secondRequest = (from: number): string => stepRequests(from)[1].messages.at(-1).content as string;
const git = (cwd: string, ...args: string[]): void => {
  const r = Bun.spawnSync(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe" });
  if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")} failed: ${r.stderr.toString()}`);
};

describe("M51zzt: known-trap check, trap (3) (Python)", () => {
  const proposal = JSON.stringify({
    feature: "Greeting",
    scenarios: [
      { name: "Loud", given: [{ phrase: 'the name "{name}"', args: ["Ken"] }], when: [{ new_step: "I greet them loudly" }], then: [{ phrase: 'the greeting is "{expected}"', args: ["HELLO, KEN!"] }] },
    ],
  });
  const path = "features/steps/loud_steps.py";
  const make = (body: string) =>
    reply(path, `from typing import Any\n\nfrom behave import when  # pyright: ignore[reportUnknownVariableType]\n\n\n@when("I greet them loudly")\ndef step_loud(context: Any) -> None:\n${body}\n`);
  const trapped = make('    context.result = "hello"');
  const good = make('    context.greeting = "hello"');
  const dynamic = make('    attr = "greet" + "ing"\n    setattr(context, attr, "hello")');

  it("setup: a ready Python project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root-py"), projects: [] }));
    await createProject(configFile, { name: "demo-py", language: "python" });
  }, 240000);

  it("M51zzt-AC3: a result stored where the library Then does not read goes back, naming file, step and trap, and uses an attempt", async () => {
    const { id, from } = await approved("demo-py", proposal, [trapped, good]);
    const job = await waitForFrozen(id);
    const checks = events(job, "step_trap_check");
    expect(checks.length).toBe(1);
    for (const text of [path, '@when("I greet them loudly")', "trap (3)", "context.result", "context.greeting", "features/steps/greet_steps.py"]) expect(checks[0]).toContain(text);
    expect(events(job, "red_gate").join("\n")).not.toContain("attempt 1");
    expect(events(job, "red_gate").join("\n")).toContain("attempt 2: passed");
    expect(stepRequests(from).length).toBe(2);
    expect(secondRequest(from)).toContain("trap (3)");
  }, 240000);

  it("M51zzt-AC3: the correct file of the same shape (attributes agree) passes untouched", async () => {
    const { id } = await approved("demo-py", proposal, [good]);
    const job = await waitForFrozen(id);
    expect(events(job, "step_trap_check")).toEqual([]);
    expect(events(job, "red_gate").join("\n")).toContain("attempt 1: passed");
  }, 240000);

  it("M51zzt-AC4: a file with a dynamic attribute (setattr) is left alone and reaches the red gate", async () => {
    const { id } = await approved("demo-py", proposal, [dynamic]);
    const job = await waitForFrozen(id);
    expect(events(job, "step_trap_check")).toEqual([]);
    expect(events(job, "red_gate").join("\n")).toContain("attempt 1: passed");
  }, 240000);
});

describe("M51zzt: known-trap check, trap (3) (TypeScript)", () => {
  const library =
    'import assert from "node:assert/strict";\nimport { Given, Then } from "@cucumber/cucumber";\n\n' +
    'Given("the name {string}", function (this: Record<string, string>, value: string) {\n  this.name = value;\n});\n\n' +
    'Then("the greeting is {string}", function (this: Record<string, string>, expected: string) {\n  assert.equal(this.greeting, expected);\n});\n';
  const proposal = JSON.stringify({
    feature: "Greeting",
    scenarios: [
      { name: "Loud", given: [{ phrase: "the name {string}", args: ["Ken"] }], when: [{ new_step: "I greet them loudly" }], then: [{ phrase: "the greeting is {string}", args: ["HELLO, KEN!"] }] },
    ],
  });
  const path = "features/steps/loud.steps.ts";
  const make = (body: string) =>
    reply(path, `import { When } from "@cucumber/cucumber";\n\nWhen("I greet them loudly", function (this: Record<string, string>) {\n${body}\n});\n`);
  const trapped = make('  this.result = "hello";');
  const good = make('  this.greeting = "hello";');
  const dynamic = make('  this["result"] = "hello";');

  it("setup: a ready TypeScript project whose library step reads this.greeting", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root-ts"), projects: [] }));
    const project = await createProject(configFile, { name: "demo-ts", language: "typescript" });
    writeFileSync(join(project.folder, "features", "steps", "greet.steps.ts"), library);
    git(project.folder, "add", "-A");
    git(project.folder, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "library step reads this.greeting");
  }, 240000);

  it("M51zzt-AC3: a result stored where the library Then does not read goes back, naming file, step and trap, and uses an attempt", async () => {
    const { id, from } = await approved("demo-ts", proposal, [trapped, good]);
    const job = await waitForFrozen(id);
    const checks = events(job, "step_trap_check");
    expect(checks.length).toBe(1);
    for (const text of [path, 'When("I greet them loudly")', "trap (3)", "this.result", "this.greeting", "features/steps/greet.steps.ts"]) expect(checks[0]).toContain(text);
    expect(events(job, "red_gate").join("\n")).not.toContain("attempt 1");
    expect(events(job, "red_gate").join("\n")).toContain("attempt 2: passed");
    expect(stepRequests(from).length).toBe(2);
    expect(secondRequest(from)).toContain("trap (3)");
  }, 240000);

  it("M51zzt-AC3: the correct file of the same shape (attributes agree) passes untouched", async () => {
    const { id } = await approved("demo-ts", proposal, [good]);
    const job = await waitForFrozen(id);
    expect(events(job, "step_trap_check")).toEqual([]);
    expect(events(job, "red_gate").join("\n")).toContain("attempt 1: passed");
  }, 240000);

  it("M51zzt-AC4: a file with a dynamic attribute (this[key]) is left alone and reaches the red gate", async () => {
    const { id } = await approved("demo-ts", proposal, [dynamic]);
    const job = await waitForFrozen(id);
    expect(events(job, "step_trap_check")).toEqual([]);
    expect(events(job, "red_gate").join("\n")).toContain("attempt 1: passed");
  }, 240000);
});
