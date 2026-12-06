import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51zzs / FR84: a replacement request may name the library step by its PATTERN form (`Then the greeting is "{expected}"`), accepted
 * like the sentence form. A request naming a step no approved scenario uses is refused by code with a true reason that lists the
 * approved steps of the same kind; it uses none of FR67's attempts and counts toward the at most 2 requests per job.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-lsp-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(JSON.parse(JSON.stringify(request)));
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

async function waitFor(id: string, state: string, waitingFor?: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (job.state === state && (waitingFor === undefined || job.waiting_for === waitingFor)) return job;
    if (job.state === "stuck") throw new Error(`job stopped ${job.state}/${job.waiting_for}, wanted ${state}/${waitingFor}: ${JSON.stringify(job.events.slice(-3))}`);
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.waiting_for}, wanted ${state}/${waitingFor}`);
    await Bun.sleep(50);
  }
}

/** A frozen job goes straight on to planning (unscripted replies are "{}", so it ends stuck at the plan): wait for that. */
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

const gitIn = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd });
const writerRequests = (from: number) => requests.slice(from).filter((r) => r.format?.properties?.files !== undefined);
const textOf = (r: any) => r.messages.map((m: any) => m.content).join("\n");
const eventKinds = (job: any, kind: string) => job.events.filter((e: any) => e.kind === kind);

// ---- Python (behave kit): the library Then is `the greeting is "{expected}"`
const pyProposal = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      given: [{ phrase: 'the name "{name}"', args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] as string[] }],
      then: [{ phrase: 'the greeting is "{expected}"', args: ["Hello, Ann!"] }, { new_step: 'the greeting shouts "HELLO, ANN!"' }],
    },
  ],
});
const pyHeader = "from typing import Any\n\nfrom behave import then  # pyright: ignore[reportUnknownVariableType]\n\n\n";
const pyGood = JSON.stringify({
  files: [
    {
      path: "features/steps/shout_steps.py",
      content: pyHeader + '@then(\'the greeting shouts "{expected}"\')\ndef step_shout(context: Any, expected: str) -> None:\n    assert context.greeting == expected\n',
    },
  ],
});
const PY_CODE = '@then(\'the greeting is "{expected}"\')\ndef step_check(context: Any, expected: str) -> None:\n    assert context.greeting.strip() == expected';
const ask = (step: string, code: string) => JSON.stringify({ replace_library_step: { step, reason: "the shouting Then cannot read what the library Then reads", code } });

// ---- TypeScript (cucumber kit): the library Then is `the greeting is {string}`
const tsProposal = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] as string[] }],
      then: [{ phrase: "the greeting is {string}", args: ["Hello, Ann!"] }, { new_step: 'the greeting shouts "HELLO, ANN!"' }],
    },
  ],
});
const TS_HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const tsGood = JSON.stringify({
  files: [{ path: "features/steps/shout.steps.ts", content: `${TS_HEAD}Then("the greeting shouts {string}", (expected: string) => {\n  assert.equal("nothing yet", expected);\n});\n` }],
});
const TS_CODE = 'Then("the greeting is {string}", (expected: string) => {\n  assert.equal(greeting.trim(), expected);\n});';

async function approved(project: string, proposal: string, stepReplies: string[]): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposal);
  const job = (await (await post("/v1/jobs", { project, request: "shout at people" })).json()) as any;
  await waitFor(job.id, "waiting_for_you");
  replies.push(...stepReplies);
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}

describe("M51zzs library-step request by pattern form, and refusal of an unused step", () => {
  it("setup: a ready Python project and a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    const py = (await createProject(configFile, { name: "pydemo", language: "python" })).folder;
    expect(gitIn(py, "status").exitCode).toBe(0);
    const ts = (await createProject(configFile, { name: "tsdemo", language: "typescript" })).folder;
    expect(gitIn(ts, "status").exitCode).toBe(0);
  }, 240000);

  it("M51zzs-AC1 (Python): a request naming the library step by its pattern form pauses the job as waiting for you, with the sentence form shown", async () => {
    const id = await approved("pydemo", pyProposal, [ask('Then the greeting is "{expected}"', PY_CODE), pyGood]);
    const job = await waitFor(id, "waiting_for_you", "library_step");
    expect(job.library_step_requests).toHaveLength(1);
    const r = job.library_step_requests[0];
    expect(r).toMatchObject({ n: 1, step: 'Then the greeting is "Hello, Ann!"', pattern: 'the greeting is "{expected}"', where: "features/steps/greet_steps.py", new_code: PY_CODE, decision: null });
    expect(r.old_code).toContain("@then('the greeting is \"{expected}\"')");
    expect(r.old_code).not.toContain("I greet them");
    expect(eventKinds(job, "library_step_requested")).toHaveLength(1);
    expect(eventKinds(job, "step_definitions_rejected")).toHaveLength(0);
    expect((await post(`/v1/jobs/${id}/library-step/refuse`)).status).toBe(200);
    await waitForFrozen(id);
  }, 240000);

  it("M51zzs-AC1 (TypeScript): the pattern form `Then the greeting is {string}` is accepted the same way", async () => {
    const id = await approved("tsdemo", tsProposal, [ask("Then the greeting is {string}", TS_CODE), tsGood]);
    const job = await waitFor(id, "waiting_for_you", "library_step");
    expect(job.library_step_requests).toHaveLength(1);
    expect(job.library_step_requests[0]).toMatchObject({
      step: 'Then the greeting is "Hello, Ann!"',
      pattern: "the greeting is {string}",
      where: "features/steps/greet.steps.ts",
      new_code: TS_CODE,
      decision: null,
    });
    expect(job.library_step_requests[0].old_code).toContain('Then("the greeting is {string}"');
    expect(eventKinds(job, "library_step_requested")).toHaveLength(1);
    expect((await post(`/v1/jobs/${id}/library-step/refuse`)).status).toBe(200);
    await waitForFrozen(id);
  }, 240000);

  it("M51zzs-AC2: an unused step is refused by code with a true reason listing the same-kind sentences, in the same attempt, with no pause", async () => {
    const id = await approved("pydemo", pyProposal, [ask('Then I never greet anyone "{x}"', PY_CODE), pyGood]);
    const from = requests.length;
    const job = await waitForFrozen(id);
    const asked = writerRequests(from);
    // FR84 amended 2026-10-24: a code refusal is recorded in library_step_refusals, not as an owner request with empty fields.
    const reason = job.library_step_refusals[0].refusal as string;
    expect(job.library_step_requests).toHaveLength(0);
    expect(job.library_step_refusals).toHaveLength(1);
    expect(job.library_step_refusals[0]).toMatchObject({ n: 1, attempt: 1, kind: "unused_step", step: 'Then I never greet anyone "{x}"' });
    expect(reason).toContain('The step "Then I never greet anyone "{x}"" is not a step the approved scenarios use');
    expect(reason).toContain('Then the greeting is "Hello, Ann!"');
    expect(reason).toContain('Then the greeting shouts "HELLO, ANN!"');
    expect(reason).not.toContain("I greet them");
    expect(reason).not.toContain("Given");
    expect(eventKinds(job, "library_step_refused_by_code")).toHaveLength(1);
    expect(eventKinds(job, "library_step_requested")).toHaveLength(0);
    expect(eventKinds(job, "step_definitions_rejected")).toHaveLength(0);
    expect(eventKinds(job, "red_gate").map((e: any) => e.detail)).toEqual(["attempt 1: passed"]);
    expect(job.model_calls.filter((c: any) => c.step === "step_definitions").map((c: any) => c.outcome)).toEqual(["ok", "ok"]);
    // the worker was told the reason within the same attempt
    const told = asked.filter((r) => textOf(r).includes("is not a step the approved scenarios use"));
    expect(told).toHaveLength(1);
    expect(textOf(told[0])).toContain(reason);
  }, 240000);

  it("M51zzs-AC2: two unused-step refusals do not count toward the 2 requests (FR84 amended 2026-10-24): a valid request after them reaches the owner", async () => {
    const id = await approved("pydemo", pyProposal, [
      ask("Then I never greet anyone", PY_CODE),
      ask("When I never leave", PY_CODE),
      ask('Then the greeting is "{expected}"', PY_CODE),
      pyGood,
    ]);
    await waitFor(id, "waiting_for_you", "library_step");
    expect((await post(`/v1/jobs/${id}/library-step/refuse`)).status).toBe(200);
    const job = await waitForFrozen(id);
    expect(job.library_step_refusals.map((r: any) => r.kind)).toEqual(["unused_step", "unused_step"]);
    expect(job.library_step_refusals[1].refusal).toContain("When");
    expect(job.library_step_requests.map((r: any) => r.decision.kind)).toEqual(["refuse"]);
    expect(eventKinds(job, "library_step_requested")).toHaveLength(1);
    expect(eventKinds(job, "library_step_refused_by_code")).toHaveLength(2);
    expect(eventKinds(job, "step_definitions_rejected")).toHaveLength(0);
    expect(eventKinds(job, "red_gate").map((e: any) => e.detail)).toEqual(["attempt 1: passed"]);
  }, 240000);

  it("M51zzs-AC2: unused-step refusals stay under the per-attempt reply cap (MAX_LIBRARY_STEP_REPLIES_PER_ATTEMPT = 3): a 4th request ends the attempt invalid, and the next attempt passes", async () => {
    // MAX_LIBRARY_STEP_REPLIES_PER_ATTEMPT is 3 in server/src/jobs/jobs.ts: the 4th request in one attempt hits `++requestReplies > 3`.
    const id = await approved("pydemo", pyProposal, [
      ask('Then I never greet anyone "{x}"', PY_CODE),
      ask("When I never leave", PY_CODE),
      ask("Then I never greet anyone", PY_CODE),
      ask("When I never leave again", PY_CODE),
      pyGood,
    ]);
    const job = await waitForFrozen(id);
    const rejected = eventKinds(job, "step_definitions_rejected");
    expect(rejected).toHaveLength(1);
    expect(rejected[0].detail).toContain("attempt 1:");
    // FR84 amended 2026-10-24: the per-attempt cap's refusal names the per-attempt cap, not the per-job one.
    expect(rejected[0].detail).toContain("At most 3 library-step replacement requests may be sent in one step-definition attempt");
    // the first three requests were refused by code (unused step); the fourth was cut off by the cap before it was recorded
    expect(job.library_step_refusals.map((r: any) => r.kind)).toEqual(["unused_step", "unused_step", "unused_step"]);
    expect(job.library_step_requests).toHaveLength(0);
    expect(eventKinds(job, "library_step_requested")).toHaveLength(0);
    expect(eventKinds(job, "red_gate").map((e: any) => e.detail)).toContain("attempt 2: passed");
  }, 240000);

  it("M51zzs-AC2: a request for an approved step with no library definition is refused by code in the same attempt (FR84 amended 2026-10-24): no attempt used, own record, and the same attempt passes", async () => {
    // The pyProposal scenario's `new_step` ('the greeting shouts "HELLO, ANN!"') is approved but has no library definition yet.
    const id = await approved("pydemo", pyProposal, [ask('Then the greeting shouts "HELLO, ANN!"', PY_CODE), pyGood]);
    const job = await waitForFrozen(id);
    expect(eventKinds(job, "step_definitions_rejected")).toHaveLength(0);
    expect(job.library_step_refusals).toHaveLength(1);
    expect(job.library_step_refusals[0].kind).toBe("no_library_definition");
    expect(job.library_step_refusals[0].refusal).toContain("is not defined in the project's step library");
    expect(job.library_step_requests).toHaveLength(0);
    expect(eventKinds(job, "library_step_requested")).toHaveLength(0);
    expect(eventKinds(job, "library_step_refused_by_code")).toHaveLength(1);
    expect(eventKinds(job, "red_gate").map((e: any) => e.detail)).toEqual(["attempt 1: passed"]);
  }, 240000);
});
