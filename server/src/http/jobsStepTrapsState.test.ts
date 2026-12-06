import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51zzt-AC3 (FR88), trap (4): module-level state a step changes and nothing resets per scenario, through the server API with a scripted fake Ollama. A step-definition reply with a
 * known trap goes back to the model with a plain-words reason naming file, step and trap and uses one attempt; a correct file of
 * the same shape reaches the red gate with no trap event.
 */
const base = mkdtempSync(join(tmpdir(), "jobs-step-traps-state-"));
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

describe("M51zzt: known-trap check, trap (4) (Python)", () => {
  const proposal = JSON.stringify({
    feature: "Greeting",
    scenarios: [{ name: "A scenario", given: [{ phrase: 'the name "{name}"', args: ["Alice"] }], when: [{ phrase: "I greet them", args: [] }], then: [{ new_step: 'the greeting shouts "HELLO, ALICE!"' }] }],
  });
  const header = "from typing import Any\n\nfrom behave import then  # pyright: ignore[reportUnknownVariableType]\n\n\n";
  const path = "features/steps/shout_steps.py";
  const good = reply(path, header + "@then('the greeting shouts \"{expected}\"')\ndef step_check(context: Any, expected: str) -> None:\n    assert context.greeting == expected\n");
  const leaky = reply(
    path,
    header +
      "greeting = \"\"\n\n\n@then('the greeting shouts \"{expected}\"')\ndef step_check(context: Any, expected: str) -> None:\n    global greeting\n    greeting = expected\n    assert greeting == \"nothing yet\"\n"
  );

  it("setup: a ready Python project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root-py"), projects: [] }));
    await createProject(configFile, { name: "demo-py", language: "python" });
  }, 240000);

  it("M51zzt-AC3: module-level state changed by a step and never reset goes back, naming file, step and trap, and uses an attempt", async () => {
    const { id, from } = await approved("demo-py", proposal, [leaky, good]);
    const job = await waitForFrozen(id);
    const checks = events(job, "step_trap_check");
    expect(checks.length).toBe(1);
    for (const text of [path, "@then('the greeting shouts \"{expected}\"')", "trap (4)", "greeting is kept at module level"]) expect(checks[0]).toContain(text);
    expect(events(job, "red_gate").join("\n")).not.toContain("attempt 1");
    expect(events(job, "red_gate").join("\n")).toContain("attempt 2: passed");
    expect(stepRequests(from).length).toBe(2);
    expect(secondRequest(from)).toContain("trap (4)");
  }, 240000);

  it("M51zzt-AC3: the correct file of the same shape (state kept on context) passes untouched", async () => {
    const { id } = await approved("demo-py", proposal, [good]);
    const job = await waitForFrozen(id);
    expect(events(job, "step_trap_check")).toEqual([]);
    expect(events(job, "red_gate").join("\n")).toContain("attempt 1: passed");
  }, 240000);
});

describe("M51zzt: known-trap check, trap (4) (TypeScript)", () => {
  const head = 'import assert from "node:assert/strict";\nimport { Before, Then, When } from "@cucumber/cucumber";\n';
  const path = "features/steps/shout.steps.ts";
  const shout = JSON.stringify({
    feature: "Greeting",
    scenarios: [
      { name: "Shout at Ann", given: [{ phrase: "the name {string}", args: ["Ann"] }], when: [{ new_step: "I shout the greeting" }], then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }] },
    ],
  });
  const steps = `When("I shout the greeting", () => {\n  greeting = "hello";\n});\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal("nothing yet", expected);\n  assert.equal(greeting, "x");\n});\n`;
  const leaky = reply(path, `${head.replace("Before, ", "")}let greeting = "";\n${steps}`);
  const reset = reply(path, `${head}let greeting = "";\nBefore(() => {\n  greeting = "";\n});\n${steps}`);

  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root-ts"), projects: [] }));
    await createProject(configFile, { name: "demo-ts", language: "typescript" });
  }, 240000);

  it("M51zzt-AC3: module-level state changed by a step and never reset goes back, naming file, step and trap, and uses an attempt", async () => {
    const { id, from } = await approved("demo-ts", shout, [leaky, reset]);
    const job = await waitForFrozen(id);
    const checks = events(job, "step_trap_check");
    expect(checks.length).toBe(1);
    for (const text of [path, 'When("I shout the greeting")', "trap (4)", "greeting is kept at module level"]) expect(checks[0]).toContain(text);
    expect(events(job, "red_gate").join("\n")).not.toContain("attempt 1");
    expect(events(job, "red_gate").join("\n")).toContain("attempt 2: passed");
    expect(stepRequests(from).length).toBe(2);
    expect(secondRequest(from)).toContain("trap (4)");
  }, 240000);

  it("M51zzt-AC3: the correct file of the same shape (state reset in a Before hook) passes untouched", async () => {
    const { id } = await approved("demo-ts", shout, [reset]);
    const job = await waitForFrozen(id);
    expect(events(job, "step_trap_check")).toEqual([]);
    expect(events(job, "red_gate").join("\n")).toContain("attempt 1: passed");
  }, 240000);
});
