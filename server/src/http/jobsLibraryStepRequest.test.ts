import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * FR84 / AC54 / M51zk: while writing step definitions the model may ask to replace a library step the approved scenarios use.
 * The job waits for the owner (allow / refuse routes); the answer is told to the model within the SAME FR67 attempt; at most
 * 2 requests per job reach the owner (a third is refused by code); the job record keeps every request, answer and both codes.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-lsr-"));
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

async function waitFor(id: string, state: string, waitingFor?: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (job.state === state && (waitingFor === undefined || job.waiting_for === waitingFor)) return job;
    // A job that has stopped on its own (stuck) will never reach the wanted state: fail now instead of polling to the deadline.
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

const shout = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] as string[] }],
      then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }],
    },
  ],
});
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const good = JSON.stringify({
  files: [{ path: "features/steps/shout.steps.ts", content: `${HEAD}Then("the greeting shouts {string}", (expected: string) => {\n  assert.equal("nothing yet", expected);\n});\n` }],
});
const NEW_CODE = 'When("I greet them", () => {\n  greeting = greet(name).trim();\n});';
const replaceReq = (step = "When I greet them") =>
  JSON.stringify({ replace_library_step: { step, reason: "the shouting Then cannot read what this When sets", code: NEW_CODE } });

let folder = "";
const gitIn = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd });

async function approved(stepReplies: string[]): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitFor(job.id, "waiting_for_you");
  replies.push(...stepReplies);
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const writerRequests = (from: number) => requests.slice(from).filter((r) => r.format?.properties?.files !== undefined);
const textOf = (r: any) => r.messages.map((m: any) => m.content).join("\n");
const eventKinds = (job: any, kind: string) => job.events.filter((e: any) => e.kind === kind);

describe("M51zk library-step replacement request", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    folder = (await createProject(configFile, { name: "demo", language: "typescript" })).folder;
    expect(gitIn(folder, "status").exitCode).toBe(0);
  }, 240000);

  it("M51zk-AC1: a replacement request pauses the job as waiting for you, and the job shows the step, reason, old and new code", async () => {
    const from = requests.length;
    const id = await approved([replaceReq(), good]);
    const job = await waitFor(id, "waiting_for_you", "library_step");
    expect(job.library_step_requests).toHaveLength(1);
    const r = job.library_step_requests[0];
    expect(r).toMatchObject({ n: 1, step: "When I greet them", pattern: "I greet them", reason: "the shouting Then cannot read what this When sets", new_code: NEW_CODE, decision: null });
    expect(r.where).toBe("features/steps/greet.steps.ts");
    expect(r.old_code).toContain('When("I greet them", () => {');
    expect(r.old_code).toContain("greeting = greet(name);");
    expect(r.old_code).not.toContain("the greeting is {string}");
    expect(eventKinds(job, "library_step_requested")).toHaveLength(1);
    expect(writerRequests(from)).toHaveLength(1);
    expect((await post(`/v1/jobs/${id}/library-step/refuse`)).status).toBe(200);
    await waitForFrozen(id);
  }, 240000);

  it("M51zk-AC2: refuse tells the model and the same attempt carries on (no attempt used); the record keeps the request and the answer", async () => {
    const id = await approved([replaceReq(), good]);
    await waitFor(id, "waiting_for_you", "library_step");
    const from = requests.length;
    const res = await post(`/v1/jobs/${id}/library-step/refuse`);
    expect(res.status).toBe(200);
    const answered = (await res.json()) as any;
    expect(answered.waiting_for).toBeNull();
    const job = await waitForFrozen(id);
    const asked = writerRequests(from);
    expect(asked).toHaveLength(1);
    expect(textOf(asked[0])).toContain('The owner refused replacing the library step "When I greet them". Keep the library definition and reply with your step files without replacing it.');
    expect(asked[0].messages.some((m: any) => m.role === "assistant" && m.content.includes("replace_library_step"))).toBe(true);
    expect(job.model_calls.filter((c: any) => c.step === "step_definitions").map((c: any) => c.outcome)).toEqual(["ok", "ok"]);
    expect(eventKinds(job, "step_definitions_rejected")).toHaveLength(0);
    expect(eventKinds(job, "red_gate").map((e: any) => e.detail)).toEqual(["attempt 1: passed"]);
    expect(eventKinds(job, "library_step_refused")).toHaveLength(1);
    expect(job.library_step_requests[0].decision).toMatchObject({ kind: "refuse" });
  }, 240000);

  it("M51zk-AC2: allow tells the model it was allowed and the same attempt carries on", async () => {
    const id = await approved([replaceReq(), good]);
    await waitFor(id, "waiting_for_you", "library_step");
    const from = requests.length;
    expect((await post(`/v1/jobs/${id}/library-step/allow`)).status).toBe(200);
    const job = await waitForFrozen(id);
    const asked = writerRequests(from);
    expect(asked).toHaveLength(1);
    expect(textOf(asked[0])).toContain('The owner allowed replacing the library step "When I greet them". Its replacement is now in features/steps/greet.steps.ts in place of the old definition; do not define that step again in your files. Reply with your step files.');
    expect(job.model_calls.filter((c: any) => c.step === "step_definitions")).toHaveLength(2);
    expect(eventKinds(job, "step_definitions_rejected")).toHaveLength(0);
    expect(eventKinds(job, "red_gate").map((e: any) => e.detail)).toEqual(["attempt 1: passed"]);
    expect(eventKinds(job, "library_step_allowed")).toHaveLength(1);
    expect(job.library_step_requests[0].decision).toMatchObject({ kind: "allow" });
  }, 240000);

  it("M51zk-AC3/AC4: a third request in a job is refused by code without pausing; the record holds all three with both code versions", async () => {
    const id = await approved([replaceReq(), replaceReq(), replaceReq(), good]);
    await waitFor(id, "waiting_for_you", "library_step");
    expect((await post(`/v1/jobs/${id}/library-step/refuse`)).status).toBe(200);
    await waitFor(id, "waiting_for_you", "library_step");
    const from = requests.length;
    expect((await post(`/v1/jobs/${id}/library-step/allow`)).status).toBe(200);
    const job = await waitForFrozen(id);
    const asked = writerRequests(from);
    expect(asked).toHaveLength(2);
    expect(textOf(asked[1])).toContain(
      "At most 2 library-step replacement requests are allowed in a job, and this job has used them. Keep the library definition and reply with your step files without replacing it."
    );
    expect(eventKinds(job, "library_step_requested")).toHaveLength(2);
    expect(eventKinds(job, "library_step_refused_by_code")).toHaveLength(1);
    expect(job.library_step_requests.map((r: any) => r.decision.kind)).toEqual(["refuse", "allow", "refused_by_code"]);
    for (const r of job.library_step_requests) {
      expect(r.old_code).toContain('When("I greet them"');
      expect(r.new_code).toBe(NEW_CODE);
      expect(r.attempt).toBe(1);
      expect(typeof r.decision.at).toBe("string");
    }
    expect(job.library_step_requests[2].decision.reason).toContain("At most 2");
    expect(eventKinds(job, "red_gate").map((e: any) => e.detail)).toEqual(["attempt 1: passed"]);
    // the stored record is the same as the view
    const stored = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    expect(stored.library_step_requests).toEqual(job.library_step_requests);
  }, 240000);

  it("M51zk: a fourth request reply within one attempt is an invalid reply that uses the attempt", async () => {
    const id = await approved([replaceReq(), replaceReq(), replaceReq(), replaceReq(), good]);
    await waitFor(id, "waiting_for_you", "library_step");
    expect((await post(`/v1/jobs/${id}/library-step/refuse`)).status).toBe(200);
    await waitFor(id, "waiting_for_you", "library_step");
    expect((await post(`/v1/jobs/${id}/library-step/refuse`)).status).toBe(200);
    const job = await waitForFrozen(id);
    expect(eventKinds(job, "step_definitions_rejected")[0].detail).toContain("attempt 1: At most 3 library-step replacement requests may be sent in one step-definition attempt");
    expect(eventKinds(job, "red_gate").map((e: any) => e.detail)).toEqual(["attempt 2: passed"]);
  }, 240000);

  it("M51zk: allow and refuse on a job that is not waiting for a library step are 409; an unknown job is 404", async () => {
    const id = await approved([good]);
    const job = await waitForFrozen(id);
    expect(job.state).toBe("stuck");
    for (const verb of ["allow", "refuse"]) {
      expect((await post(`/v1/jobs/${id}/library-step/${verb}`)).status).toBe(409);
      expect((await post(`/v1/jobs/no-such-job/library-step/${verb}`)).status).toBe(404);
    }
  }, 240000);

  it("M51zk (amended M51zzs): a request for a step that is not a library step the scenarios use does not pause, uses no attempt, and is recorded as refused by code", async () => {
    const id = await approved([replaceReq("When I never greet anyone"), good]);
    const job = await waitForFrozen(id);
    expect(job.library_step_requests ?? []).toHaveLength(0);
    expect(job.library_step_refusals).toHaveLength(1);
    expect(job.library_step_refusals[0].kind).toBe("unused_step");
    expect(job.library_step_refusals[0].refusal).toContain('The step "When I never greet anyone" is not a step the approved scenarios use');
    expect(eventKinds(job, "library_step_requested")).toHaveLength(0);
    expect(eventKinds(job, "library_step_refused_by_code")[0].detail).toContain('The step "When I never greet anyone" is not a step the approved scenarios use');
    expect(eventKinds(job, "step_definitions_rejected")).toHaveLength(0);
    expect(eventKinds(job, "red_gate").map((e: any) => e.detail)).toEqual(["attempt 1: passed"]);
  }, 240000);

  it("M51zk-FR84: while a job waits for a library-step answer, a second approved job stays queued (the queue holds)", async () => {
    const id = await approved([replaceReq(), good]);
    await waitFor(id, "waiting_for_you", "library_step");
    // the paused job makes no model calls, so the second job's replies go first
    replies.unshift(JSON.stringify({ questions: [] }), shout);
    const second = (await (await post("/v1/jobs", { project: "demo", request: "another" })).json()) as any;
    await waitFor(second.id, "waiting_for_you", "approval");
    expect((await post(`/v1/jobs/${second.id}/approve`)).status).toBe(200);
    await Bun.sleep(200);
    expect(((await (await get(`/v1/jobs/${second.id}`)).json()) as any).state).toBe("queued");
    expect((await post(`/v1/jobs/${second.id}/cancel`)).status).toBe(200);
    expect((await post(`/v1/jobs/${id}/library-step/refuse`)).status).toBe(200);
    await waitForFrozen(id);
  }, 240000);
});
