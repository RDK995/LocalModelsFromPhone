import { describe, it, expect, afterAll } from "bun:test";
import { createHash } from "crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

// M51o (FR79): the step files get safe fixes, then the project's lint and typecheck, before the red gate; one budget of 4 attempts.
const base = mkdtempSync(join(tmpdir(), "jobs-sfc-"));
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
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir } });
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
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${state}`);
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

const library = (when: string) => ({ phrase: when, args: [] as string[] });
const proposal = (given: unknown, then: unknown) =>
  JSON.stringify({ feature: "Greeting", scenarios: [{ name: "A scenario", given: [given], when: [library("I greet them")], then: [then] }] });
const shoutTs = proposal({ phrase: "the name {string}", args: ["Ann"] }, { new_step: 'the greeting shouts "HELLO, ANN!"' });
const shoutPy = proposal({ phrase: 'the name "{name}"', args: ["Alice"] }, { new_step: 'the greeting shouts "HELLO, ALICE!"' });

const reply = (path: string, content: string) => JSON.stringify({ files: [{ path, content }] });

// TypeScript replies.
const TS_HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const tsThen = `Then("the greeting shouts {string}", (expected: string) => {\n  assert.equal("nothing yet", expected);\n});\n`;
const tsGood = reply("features/steps/shout.steps.ts", TS_HEAD + tsThen);
const tsTypeError = reply("features/steps/shout.steps.ts", `${TS_HEAD}const n: number = "a";\nassert.ok(n);\n${tsThen}`);
// Passes lint and typecheck, but defines nothing the feature uses: the red gate fails it.
// Parentheses in a pattern are not modelled by the step matching check, so it stays silent and the red gate reports "undefined".
const tsGateFail = reply("features/steps/other.steps.ts", `${TS_HEAD}Then("something (unrelated)", () => {\n  assert.ok(true);\n});\n`);

// Python replies.
const PY_HEAD = `from typing import Any

from behave import then  # pyright: ignore[reportUnknownVariableType]

`;
const pyThen = (body: string) =>
  `@then('the greeting shouts "{expected}"')\ndef step_check(context: Any, expected: str) -> None:\n${body}\n`;
const pyGood = reply("features/steps/shout_steps.py", PY_HEAD + pyThen("    assert context.greeting == expected"));
const pyUndefinedName = reply("features/steps/shout_steps.py", PY_HEAD + pyThen("    assert undefined_thing == expected"));

const sha = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");

/** FR131: these tests are about the stuck record, so the job is recorded as already sent back once for untestable checks; its first exhaustion of the 4 step-definition attempts makes it stuck. */
function alreadySentBackOnce(id: string): void {
  const file = join(base, "jobs", `${id}.json`);
  const stored = JSON.parse(readFileSync(file, "utf-8"));
  stored.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  writeFileSync(file, JSON.stringify(stored));
}

/** Create a job on `project`, get its proposal approved, and script the step-definition replies. Returns the job id and the request index where step definitions begin. */
async function approved(project: string, proposalJson: string, stepReplies: string[]): Promise<{ id: string; from: number }> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposalJson);
  const job = (await (await post("/v1/jobs", { project, request: "shout at people" })).json()) as any;
  await waitFor(job.id, "waiting_for_you");
  replies.push(...stepReplies);
  const from = requests.length;
  alreadySentBackOnce(job.id);
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return { id: job.id, from };
}
const eventsOf = (job: any, kind: string): string[] => job.events.filter((e: any) => e.kind === kind).map((e: any) => e.detail);
const stepRequests = (from: number) => requests.slice(from).filter((r) => r.format?.properties?.files);

describe("M51o: step files are tidied, linted and typechecked before the red gate", () => {
  it("setup: a ready TypeScript project and a ready Python project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "tsdemo", language: "typescript" });
    await createProject(configFile, { name: "pydemo", language: "python" });
  }, 480000);

  it("M51o-AC1: a Python reply with an unused import (in a form M51k leaves), unsorted imports and a formatting fault is fixed; the fixed file is proved and locked", async () => {
    const messy =
      "from behave import then  # pyright: ignore[reportUnknownVariableType]\n" +
      "from typing import (\n    Any,\n    Optional,\n)\n\n\n" +
      pyThen("    assert   context.greeting==expected");
    const { id } = await approved("pydemo", shoutPy, [reply("features/steps/shout_steps.py", messy)]);
    const job = await waitForFrozen(id);
    const onDisk = readFileSync(join(job.worktree.path, "features/steps/shout_steps.py"), "utf-8");
    expect(onDisk).not.toBe(messy);
    expect(onDisk).not.toContain("Optional");
    expect(onDisk).toContain("assert context.greeting == expected");
    expect(onDisk.indexOf("from typing")).toBeLessThan(onDisk.indexOf("from behave"));
    expect(eventsOf(job, "step_definitions_unused_imports_removed")).toEqual([]);
    const checks = eventsOf(job, "step_file_checks");
    expect(checks.length).toBe(1);
    expect(checks[0]).toContain("attempt 1: passed");
    expect(checks[0]).toContain("safe fixes changed features/steps/shout_steps.py");
    expect(checks[0]).toContain("safe fixes resolved F401 in features/steps/shout_steps.py");
    expect(eventsOf(job, "red_gate")).toEqual(["attempt 1: passed"]);
    const locked = job.frozen_checks.files.find((f: any) => f.path === "features/steps/shout_steps.py");
    expect(locked.sha256).toBe(sha(join(job.worktree.path, "features/steps/shout_steps.py")));
    expect(locked.sha256).not.toBe(createHash("sha256").update(messy).digest("hex"));
  }, 240000);

  it("M51o-AC2 (TypeScript): a type error the safe fixes do not clear goes back to the model; the red gate does not run for it; the corrected reply reaches the red gate", async () => {
    const { id, from } = await approved("tsdemo", shoutTs, [tsTypeError, tsGood]);
    const job = await waitForFrozen(id);
    const checks = eventsOf(job, "step_file_checks");
    expect(checks[0]).toContain("attempt 1: failed (typecheck)");
    expect(checks[0]).toContain("features/steps/shout.steps.ts");
    expect(checks[1]).toContain("attempt 2: passed");
    const gate = eventsOf(job, "red_gate");
    expect(gate.some((d) => d.startsWith("attempt 1"))).toBe(false);
    expect(gate).toEqual(["attempt 2: passed"]);
    const sent = stepRequests(from);
    expect(sent.length).toBe(2);
    const retry = sent[1].messages.at(-1).content as string;
    expect(retry).toContain("typecheck");
    expect(retry).toContain("features/steps/shout.steps.ts");
    expect(retry).toContain("number");
    expect(sent[1].messages.at(-2)).toEqual({ role: "assistant", content: tsTypeError });
    expect(job.frozen_checks).not.toBeNull();
  }, 240000);

  it("M51o-AC2 (Python): an undefined name the safe fixes do not clear goes back to the model; the red gate does not run for it; the corrected reply reaches the red gate", async () => {
    const { id, from } = await approved("pydemo", shoutPy, [pyUndefinedName, pyGood]);
    const job = await waitForFrozen(id);
    const checks = eventsOf(job, "step_file_checks");
    expect(checks[0]).toContain("attempt 1: failed (lint)");
    expect(checks[0]).toContain("F821");
    expect(checks[1]).toContain("attempt 2: passed");
    expect(eventsOf(job, "red_gate")).toEqual(["attempt 2: passed"]);
    const sent = stepRequests(from);
    expect(sent.length).toBe(2);
    const retry = sent[1].messages.at(-1).content as string;
    expect(retry).toContain("lint");
    expect(retry).toContain("features/steps/shout_steps.py");
    expect(retry).toContain("undefined_thing");
    expect(job.frozen_checks).not.toBeNull();
  }, 240000);

  it("M51o-AC3: lint/typecheck and red-gate failures share one budget; the fourth failure in total makes the job stuck, with the reason recorded", async () => {
    const { id, from } = await approved("tsdemo", shoutTs, [tsTypeError, tsGateFail, tsTypeError, tsGateFail]);
    const job = await waitFor(id, "stuck");
    expect(stepRequests(from).length).toBe(4);
    expect(job.model_calls.filter((c: any) => c.step === "step_definitions").length).toBe(4);
    expect(eventsOf(job, "step_file_checks").map((d) => d.split("\n")[0].split(";")[0])).toEqual([
      "attempt 1: failed (typecheck)",
      "attempt 2: passed",
      "attempt 3: failed (typecheck)",
      "attempt 4: passed",
    ]);
    expect(eventsOf(job, "red_gate").map((d) => d.split("\n")[0])).toEqual(["attempt 2: failed", "attempt 4: failed"]);
    expect(job.stuck.reason).toBe("The step definitions failed their checks 4 times; the last failure was the red gate.");
    expect(job.stuck.failing_check).toBe("red_gate");
    expect(job.stuck.output).not.toBe("");
    expect(job.stuck.steps_tried.length).toBe(4);
    expect(job.stuck.steps_tried[0]).toContain("attempt 1: typecheck failed - ");
    expect(job.stuck.steps_tried[1]).toContain("attempt 2: red gate failed - ");
    expect(job.frozen_checks).toBeNull();
    expect(existsSync(join(job.worktree.path, "features/steps/shout.steps.ts"))).toBe(false);
    expect(existsSync(join(job.worktree.path, "features/steps/other.steps.ts"))).toBe(false);
  }, 240000);

  it("M51o-AC3: when the fourth failure is a lint/typecheck failure, the stuck record names it", async () => {
    const { id } = await approved("tsdemo", shoutTs, [tsGateFail, tsGateFail, tsGateFail, tsTypeError]);
    const job = await waitFor(id, "stuck");
    expect(job.stuck.reason).toBe("The step definitions failed their checks 4 times; the last failure was the typecheck.");
    expect(job.stuck.failing_check).toBe("step_file_checks");
    expect(job.stuck.output).toContain("features/steps/shout.steps.ts");
    expect(job.stuck.steps_tried.length).toBe(4);
    expect(job.stuck.steps_tried[3]).toContain("attempt 4: typecheck failed - ");
  }, 240000);

  it("M51o-AC3: three mixed failures and a pass on the fourth attempt locks the checks", async () => {
    const { id } = await approved("tsdemo", shoutTs, [tsTypeError, tsGateFail, tsTypeError, tsGood]);
    const job = await waitForFrozen(id);
    expect(job.events.map((e: any) => e.kind)).toContain("checks_frozen");
    expect(eventsOf(job, "red_gate").map((d) => d.split("\n")[0])).toEqual(["attempt 2: failed", "attempt 4: passed"]);
    expect(job.model_calls.filter((c: any) => c.step === "step_definitions").length).toBe(4);
    expect(job.frozen_checks.files.map((f: any) => f.path)).toContain("features/steps/shout.steps.ts");
  }, 240000);
});
