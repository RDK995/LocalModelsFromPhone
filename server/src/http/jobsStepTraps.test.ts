import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51zzt-AC1/AC2 (FR88): the known-trap check, through the server API with a scripted fake Ollama. A step-definition reply with a
 * known trap goes back to the model with a plain-words reason naming file, step and trap and uses one attempt; a correct file of
 * the same shape reaches the red gate with no trap event.
 */
const base = mkdtempSync(join(tmpdir(), "jobs-step-traps-"));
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

describe("M51zzt: known-trap check (Python)", () => {
  const name = (n: string) => ({ phrase: 'the name "{name}"', args: [n] });
  const proposal = JSON.stringify({
    feature: "Greeting",
    scenarios: [{ name: "A scenario", given: [name("Alice")], when: [{ phrase: "I greet them", args: [] }], then: [{ new_step: 'the greeting shouts "HELLO, ALICE!"' }] }],
  });
  const header = "from typing import Any\n\nfrom behave import then  # pyright: ignore[reportUnknownVariableType]\n\n\n";
  const path = "features/steps/shout_steps.py";
  const good = reply(path, header + "@then('the greeting shouts \"{expected}\"')\ndef step_check(context: Any, expected: str) -> None:\n    assert context.greeting == expected\n");
  const extraParam = reply(
    path,
    header + "@then('the greeting shouts \"{expected}\"')\ndef step_check(context: Any, expected: str, other: str) -> None:\n    assert context.greeting == expected + other\n"
  );
  const catchAll = reply(path, header + "@then(\"{anything}\")\ndef step_check(context: Any, anything: str) -> None:\n    assert context.greeting == anything\n");

  it("setup: a ready Python project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root-py"), projects: [] }));
    await createProject(configFile, { name: "demo-py", language: "python" });
  }, 240000);

  it("M51zzt-AC1: a function with more parameters than the pattern supplies goes back, naming file, step and trap, and uses an attempt", async () => {
    const { id, from } = await approved("demo-py", proposal, [extraParam, good]);
    const job = await waitForFrozen(id);
    const checks = events(job, "step_trap_check");
    expect(checks.length).toBe(1);
    expect(checks[0]).toStartWith("attempt 1: failed");
    for (const text of [path, "@then('the greeting shouts \"{expected}\"')", "trap (1)", "takes 2 parameters after context but the pattern supplies 1"]) expect(checks[0]).toContain(text);
    expect(events(job, "red_gate").join("\n")).not.toContain("attempt 1");
    expect(events(job, "red_gate").join("\n")).toContain("attempt 2: passed");
    expect(stepRequests(from).length).toBe(2);
    expect(secondRequest(from)).toContain("takes 2 parameters after context but the pattern supplies 1");
    expect(secondRequest(from)).toContain(path);
  }, 240000);

  it("M51zzt-AC1: the correct file of the same shape reaches the red gate with no trap event", async () => {
    const { id } = await approved("demo-py", proposal, [good]);
    const job = await waitForFrozen(id);
    expect(events(job, "step_trap_check")).toEqual([]);
    expect(events(job, "red_gate").join("\n")).toContain("attempt 1: passed");
  }, 240000);

  it("M51zzt-AC2: a pattern that is only a placeholder goes back as trap (5)", async () => {
    const { id, from } = await approved("demo-py", proposal, [catchAll, good]);
    const job = await waitForFrozen(id);
    const checks = events(job, "step_trap_check");
    expect(checks.length).toBe(1);
    expect(checks[0]).toContain("trap (5)");
    expect(checks[0]).toContain(path);
    expect(checks[0]).toContain("@then(\"{anything}\")");
    expect(secondRequest(from)).toContain("trap (5)");
    expect(events(job, "red_gate").join("\n")).toContain("attempt 2: passed");
  }, 240000);
});

describe("M51zzt: known-trap check (TypeScript)", () => {
  const head = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
  const path = "features/steps/shout.steps.ts";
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
  const count = JSON.stringify({
    feature: "Greeting",
    scenarios: [
      {
        name: "Count the shouts",
        given: [{ phrase: "the name {string}", args: ["Ann"] }],
        when: [{ phrase: "I greet them", args: [] }],
        then: [{ new_step: "the shout count is 3" }],
      },
    ],
  });
  const good = reply(path, `${head}Then("the greeting shouts {string}", (expected: string) => {\n  assert.equal("nothing yet", expected);\n});\n`);
  const extraParam = reply(path, `${head}Then("the greeting shouts {string}", (expected: string, other: string) => {\n  assert.equal(other, expected);\n});\n`);
  const goodCount = reply(path, `${head}Then("the shout count is {int}", (expected: number) => {\n  assert.equal(0, expected);\n});\n`);
  // The step matching check catches a lone {string} definition first; trap (2) is for one that sits beside a definition that does fit the sentence.
  const quotedCount = reply(
    path,
    `${head}Then("the shout count is {int}", (expected: number) => {\n  assert.equal(0, expected);\n});\n` +
      `Then("the shout count is {string}", (expected: string) => {\n  assert.equal("0", expected);\n});\n`
  );
  const catchAll = reply(path, `${head}Then("{}", (anything: string) => {\n  assert.equal("nothing yet", anything);\n});\n`);

  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root-ts"), projects: [] }));
    await createProject(configFile, { name: "demo-ts", language: "typescript" });
  }, 240000);

  it("M51zzt-AC1: trap (1) still goes back through the step parameter check, now naming the file", async () => {
    const { id, from } = await approved("demo-ts", shout, [extraParam, good]);
    const job = await waitForFrozen(id);
    const checks = events(job, "step_parameter_check");
    expect(checks.length).toBe(1);
    expect(checks[0]).toContain(`in ${path}: Then("the greeting shouts {string}"): its function declares 2 parameters but its Cucumber expression supplies 1`);
    expect(events(job, "step_trap_check")).toEqual([]);
    expect(secondRequest(from)).toContain(`in ${path}`);
    expect(events(job, "red_gate").join("\n")).toContain("attempt 2: passed");
  }, 240000);

  it("M51zzt-AC1: the correct file of the same shape reaches the red gate with no trap event", async () => {
    const { id } = await approved("demo-ts", shout, [good]);
    const job = await waitForFrozen(id);
    expect(events(job, "step_trap_check")).toEqual([]);
    expect(events(job, "step_parameter_check")).toEqual([]);
    expect(events(job, "red_gate").join("\n")).toContain("attempt 1: passed");
  }, 240000);

  it("M51zzt-AC2: a {string} where the approved scenario has no quoted text goes back as trap (2); {int} passes", async () => {
    const { id, from } = await approved("demo-ts", count, [quotedCount, goodCount]);
    const job = await waitForFrozen(id);
    const checks = events(job, "step_trap_check");
    expect(checks.length).toBe(1);
    for (const text of [path, 'Then("the shout count is {string}")', "trap (2)", "the shout count is 3"]) expect(checks[0]).toContain(text);
    expect(events(job, "red_gate").join("\n")).not.toContain("attempt 1");
    expect(events(job, "red_gate").join("\n")).toContain("attempt 2: passed");
    expect(secondRequest(from)).toContain("trap (2)");
    expect(stepRequests(from).length).toBe(2);
  }, 240000);

  it("M51zzt-AC2: a pattern that is only a placeholder goes back as trap (5)", async () => {
    const { id, from } = await approved("demo-ts", shout, [catchAll, good]);
    const job = await waitForFrozen(id);
    const checks = events(job, "step_trap_check");
    expect(checks.length).toBe(1);
    expect(checks[0]).toContain("trap (5)");
    expect(checks[0]).toContain(path);
    expect(checks[0]).toContain('Then("{}")');
    expect(secondRequest(from)).toContain("trap (5)");
    expect(events(job, "red_gate").join("\n")).toContain("attempt 2: passed");
  }, 240000);
});
