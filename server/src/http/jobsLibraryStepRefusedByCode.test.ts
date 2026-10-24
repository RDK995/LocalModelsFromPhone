import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51zzv-AC3 / FR84 (amended 2026-10-24): a library-step request the server refuses by itself (the step is not one an approved
 * scenario uses; or it has no library definition) gets a true plain-words reason, uses no FR67 attempt, does not count toward the
 * 2 requests per job, and is recorded with its own kind. A request that reaches the owner still counts. The per-attempt reply cap's
 * refusal names the per-attempt cap.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-lsrc-"));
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

async function approved(project: string, proposal: string, stepReplies: string[]): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposal);
  const job = (await (await post("/v1/jobs", { project, request: "shout at people" })).json()) as any;
  await waitFor(job.id, "waiting_for_you");
  replies.push(...stepReplies);
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}


/** Waits until the nth library-step request is on the record, still waiting for the owner. */
async function waitForPending(id: string, n: number): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    const last = job.library_step_requests?.[n - 1];
    if (last && last.decision === null && job.state === "waiting_for_you" && job.waiting_for === "library_step") return job;
    if (job.state === "stuck") throw new Error(`job stopped ${job.state}/${job.waiting_for}: ${JSON.stringify(job.events.slice(-3))}`);
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.waiting_for}, wanted request ${n} pending`);
    await Bun.sleep(50);
  }
}
const valid = () => ask('Then the greeting is "{expected}"', PY_CODE);

describe("M51zzv-AC3 library-step requests refused by code", () => {
  it("setup: a ready Python project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    const py = (await createProject(configFile, { name: "pydemo", language: "python" })).folder;
    expect(gitIn(py, "status").exitCode).toBe(0);
  }, 240000);

  it("an unused step is refused by code: own record kind, true reason, not an owner request, no attempt used", async () => {
    const id = await approved("pydemo", pyProposal, [ask('Then I never greet anyone "{x}"', PY_CODE), pyGood]);
    const job = await waitForFrozen(id);
    expect(job.library_step_requests ?? []).toHaveLength(0);
    expect(job.library_step_refusals).toHaveLength(1);
    expect(job.library_step_refusals[0]).toMatchObject({ n: 1, attempt: 1, kind: "unused_step", step: 'Then I never greet anyone "{x}"' });
    expect(job.library_step_refusals[0].reason).toBe("the shouting Then cannot read what the library Then reads");
    expect(job.library_step_refusals[0].refusal).toContain("is not a step the approved scenarios use");
    expect(job.library_step_refusals[0].refusal).toContain('Then the greeting is "Hello, Ann!"');
    expect(eventKinds(job, "library_step_refused_by_code")).toHaveLength(1);
    expect(eventKinds(job, "library_step_requested")).toHaveLength(0);
    expect(eventKinds(job, "step_definitions_rejected")).toHaveLength(0);
    expect(eventKinds(job, "red_gate").map((e: any) => e.detail)).toEqual(["attempt 1: passed"]);
  }, 240000);

  it("a step with no library definition is refused by code in the same attempt (no attempt used), with its own kind", async () => {
    // The proposal's new_step ('the greeting shouts "HELLO, ANN!"') is approved but has no library definition yet.
    const from = requests.length;
    const id = await approved("pydemo", pyProposal, [ask('Then the greeting shouts "HELLO, ANN!"', PY_CODE), pyGood]);
    const job = await waitForFrozen(id);
    expect(job.library_step_requests ?? []).toHaveLength(0);
    expect(job.library_step_refusals).toHaveLength(1);
    expect(job.library_step_refusals[0]).toMatchObject({ n: 1, attempt: 1, kind: "no_library_definition", step: 'Then the greeting shouts "HELLO, ANN!"' });
    expect(job.library_step_refusals[0].refusal).toContain("is not defined in the project's step library");
    expect(eventKinds(job, "library_step_refused_by_code")).toHaveLength(1);
    expect(eventKinds(job, "step_definitions_rejected")).toHaveLength(0);
    expect(eventKinds(job, "red_gate").map((e: any) => e.detail)).toEqual(["attempt 1: passed"]);
    expect(job.model_calls.filter((c: any) => c.step === "step_definitions").map((c: any) => c.outcome)).toEqual(["ok", "ok"]);
    expect(writerRequests(from).filter((r) => textOf(r).includes("is not defined in the project's step library"))).toHaveLength(1);
  }, 240000);

  it("code refusals do not count toward the 2: after two of them, two requests still reach the owner", async () => {
    const id = await approved("pydemo", pyProposal, [
      ask("Then I never greet anyone", PY_CODE),
      ask('Then the greeting shouts "HELLO, ANN!"', PY_CODE),
      valid(),
      valid(), // the 4th request of attempt 1: ends it at the per-attempt reply cap
      valid(), // attempt 2: the second request to reach the owner
      pyGood,
    ]);
    await waitForPending(id, 1);
    expect((await post(`/v1/jobs/${id}/library-step/refuse`)).status).toBe(200);
    await waitForPending(id, 2);
    expect((await post(`/v1/jobs/${id}/library-step/refuse`)).status).toBe(200);
    const job = await waitForFrozen(id);
    expect(job.library_step_refusals.map((r: any) => r.kind)).toEqual(["unused_step", "no_library_definition"]);
    expect(job.library_step_requests.map((r: any) => r.decision.kind)).toEqual(["refuse", "refuse"]);
    expect(job.library_step_requests.map((r: any) => r.attempt)).toEqual([1, 2]);
    expect(eventKinds(job, "library_step_requested")).toHaveLength(2);
  }, 240000);

  it("requests answered by the owner do count: a third owner-bound request is refused by the per-job cap", async () => {
    const id = await approved("pydemo", pyProposal, [valid(), valid(), valid(), pyGood]);
    await waitForPending(id, 1);
    expect((await post(`/v1/jobs/${id}/library-step/refuse`)).status).toBe(200);
    await waitForPending(id, 2);
    expect((await post(`/v1/jobs/${id}/library-step/refuse`)).status).toBe(200);
    const job = await waitForFrozen(id);
    expect(job.library_step_requests.map((r: any) => r.decision.kind)).toEqual(["refuse", "refuse", "refused_by_code"]);
    expect(job.library_step_requests[2].decision.reason).toContain("allowed in a job");
    expect(job.library_step_requests[2].where).not.toBe("");
    expect(job.library_step_refusals ?? []).toHaveLength(0);
    expect(eventKinds(job, "library_step_requested")).toHaveLength(2);
  }, 240000);

  it("the per-attempt reply cap's refusal names the per-attempt cap, not the per-job one", async () => {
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
    expect(rejected[0].detail).toContain("in one step-definition attempt");
    expect(rejected[0].detail).not.toContain("allowed in a job");
    expect(job.library_step_refusals).toHaveLength(3);
    expect(job.library_step_requests ?? []).toHaveLength(0);
    expect(eventKinds(job, "red_gate").map((e: any) => e.detail)).toContain("attempt 2: passed");
  }, 240000);
});
