import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/** FR127 / M63y-AC1: every served job says which actions it would accept, from the same rules the routes refuse with. */

const base = mkdtempSync(join(tmpdir(), "jobs-actions-served-"));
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
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir: join(base, "wt"), taskLimits: { taskTurnCap: 2, taskWallMs: 600_000, taskAttemptCap: 1 } },
});
afterAll(() => server.stop(true));
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const post = (path: string, body?: unknown) => fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });
const getJob = async (id: string) => (await (await get(`/v1/jobs/${id}`)).json()) as any;

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = await getJob(id);
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}`);
    await Bun.sleep(50);
  }
}
const settled = (id: string, state: string) => waitUntil(id, (j) => j.state === state || j.state === "ready_for_sign_off" || j.state === "stuck", state);

const noQuestions = JSON.stringify({ questions: [] });
const badProposal = (when: string) =>
  JSON.stringify({ feature: "Greeting", scenarios: [{ name: "Greet", given: [{ new_step: "a name is set" }], when: [{ new_step: when }], then: [{ new_step: "the greeting is polite" }] }] });
const shout = JSON.stringify({
  feature: "Greeting",
  scenarios: [{ name: "Shout at Ann", given: [{ phrase: "the name {string}", args: ["Ann"] }], when: [{ phrase: "I greet them", args: [] }], then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }] }],
});
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const goodSteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const goodPlan = JSON.stringify({ tasks: [{ goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] }] });
const finish = JSON.stringify({ action: "finish", summary: "done" });

/** A job driven to stuck with its work space and frozen checks: the worker only finishes, so the scenario fails. */
async function stuckJob(): Promise<any> {
  replies.length = 0;
  replies.push(noQuestions, shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "approval");
  replies.push(goodSteps, goodPlan, finish);
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  const stuck = await settled(job.id, "stuck");
  expect(stuck.state).toBe("stuck");
  return stuck;
}

/** FR131: this job is recorded as already sent back once for untestable checks, so its first exhaustion of the 4 step-definition attempts makes it stuck. */
function alreadySentBackOnce(id: string): void {
  const file = join(base, "jobs", `${id}.json`);
  const stored = JSON.parse(readFileSync(file, "utf-8"));
  stored.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  writeFileSync(file, JSON.stringify(stored));
}

const NONE = { send_back: false, throw_away: false, delete: false, stop: false, resume: false };

describe("served job actions (FR127)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63y-AC1: a job stuck at its scenario proposal (no work space) is refused send back and throw away in plain words; delete works", async () => {
    replies.length = 0;
    replies.push(noQuestions, badProposal('I call farewell("Ken")'), badProposal('I call farewell/"Ken'), badProposal('I call farewell\\"Ken'));
    const made = (await (await post("/v1/jobs", { project: "demo", request: "greet people" })).json()) as any;
    const id = made.id as string;
    const stuck = await waitUntil(id, (j) => j.state === "stuck", "stuck");
    expect(stuck.worktree).toBeNull();
    expect(stuck.frozen_checks).toBeNull();
    expect(stuck.actions).toEqual({ send_back: false, throw_away: false, delete: true, stop: false, resume: false });
    expect(stuck.work_started).toBe(false);

    const sent = await post(`/v1/jobs/${id}/send-back`, { note: "try again" });
    expect(sent.status).toBe(409);
    const sentBody = (await sent.json()) as any;
    expect(sentBody.error).toBe("wrong_state");
    expect(sentBody.message).toBe(
      "This job got stuck before its work space was made, so there is no work to send back; only a job that is ready for sign-off, or stuck after its work started, can be sent back. Delete it instead, or if it belongs to a feature, try again from the feature.",
    );
    expect(sentBody.message).toContain("work space");
    expect(sentBody.message).toContain("Delete");

    const thrown = await post(`/v1/jobs/${id}/throw-away`, { confirm: true });
    expect(thrown.status).toBe(409);
    const thrownBody = (await thrown.json()) as any;
    expect(thrownBody.error).toBe("wrong_state");
    expect(thrownBody.message).toBe(
      "This job got stuck before its work space was made, so there is no work to throw away; only a job that is ready for sign-off, or stuck after its work started, can be thrown away. Delete it instead, or if it belongs to a feature, try again from the feature.",
    );

    const after = await getJob(id);
    expect(after.state).toBe("stuck");
    expect(after.decisions).toEqual(stuck.decisions);
    expect(after.events).toEqual(stuck.events);

    const deleted = await post(`/v1/jobs/${id}/delete`);
    expect(deleted.status).toBe(200);
    const listed = (await (await get("/v1/jobs")).json()) as any;
    expect(listed.jobs.some((j: any) => j.id === id)).toBe(false);
  }, 240000);

  it("a job that has not started offers only delete; the list items carry actions and work_started too", async () => {
    replies.length = 0;
    replies.push(noQuestions, shout);
    const made = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    const waiting = await waitUntil(made.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
    expect(waiting.actions).toEqual({ ...NONE, delete: true });
    expect(waiting.work_started).toBe(false);
    expect((await post(`/v1/jobs/${made.id}/stop`)).status).toBe(409);
    expect((await post(`/v1/jobs/${made.id}/resume`)).status).toBe(409);
    expect((await post(`/v1/jobs/${made.id}/send-back`, { note: "n" })).status).toBe(409);
    expect((await post(`/v1/jobs/${made.id}/throw-away`, { confirm: true })).status).toBe(409);

    const listed = (await (await get("/v1/jobs")).json()) as any;
    const item = listed.jobs.find((j: any) => j.id === made.id);
    expect(item.actions).toEqual({ ...NONE, delete: true });
    expect(item.work_started).toBe(false);
    for (const j of listed.jobs) {
      expect(typeof j.work_started).toBe("boolean");
      expect(Object.keys(j.actions).sort()).toEqual(["delete", "resume", "send_back", "stop", "throw_away"]);
    }
    expect((await post(`/v1/jobs/${made.id}/delete`)).status).toBe(200);
  }, 240000);

  it("a stuck job with its work space and frozen checks offers send back and throw away; after the limit send back is gone", async () => {
    const stuck = await stuckJob();
    const id = stuck.id as string;
    expect(stuck.frozen_checks).not.toBeNull();
    expect(stuck.actions).toEqual({ send_back: true, throw_away: true, delete: true, stop: false, resume: false });
    expect(stuck.work_started).toBe(true);
    const listed = (await (await get("/v1/jobs")).json()) as any;
    expect(listed.jobs.find((j: any) => j.id === id).actions).toEqual(stuck.actions);

    // two send-backs, each ending stuck again (the worker only finishes)
    for (const n of [1, 2]) {
      replies.length = 0;
      replies.push(goodPlan, finish);
      const res = await post(`/v1/jobs/${id}/send-back`, { note: `N${n}` });
      expect(res.status).toBe(200);
      const body = (await res.json()) as any;
      expect(body.actions).toEqual({ ...NONE, stop: true });
      await waitUntil(id, (j) => j.state === "stuck" && j.decisions.length === n && j.events.at(-1).kind === "stuck" && j.stuck !== null, "stuck again");
    }
    const limited = await getJob(id);
    expect(limited.actions).toEqual({ send_back: false, throw_away: true, delete: true, stop: false, resume: false });
    const refused = await post(`/v1/jobs/${id}/send-back`, { note: "N3" });
    expect(refused.status).toBe(409);
    expect(((await refused.json()) as any).error).toBe("send_back_limit");

    const thrown = await post(`/v1/jobs/${id}/throw-away`, { confirm: true });
    expect(thrown.status).toBe(200);
    expect(((await thrown.json()) as any).actions).toEqual({ ...NONE, delete: true });
  }, 480000);

  it("a stuck job with a work space but no frozen checks offers throw away but not send back", async () => {
    const pendingSteps = JSON.stringify({ files: [{ path: "features/steps/shout.steps.ts", content: `${HEAD}Then("the greeting shouts {string}", (_expected: string) => {\n  assert.ok(true);\n  return "pending";\n});\n` }] });
    const noAssertionSteps = JSON.stringify({ files: [{ path: "features/steps/shout.steps.ts", content: `${HEAD}Then("the greeting shouts {string}", (_expected: string) => {});\n` }] });
    const wontCompileSteps = JSON.stringify({ files: [{ path: "features/steps/shout.steps.ts", content: `${HEAD}const broken: number = "not a number";\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(broken, expected);\n});\n` }] });
    replies.length = 0;
    replies.push(noQuestions, shout);
    const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "approval");
    alreadySentBackOnce(job.id);
    replies.push(pendingSteps, noAssertionSteps, wontCompileSteps);
    expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
    const stuck = await waitUntil(job.id, (j) => j.state === "stuck", "stuck at the red gate");
    expect(stuck.frozen_checks).toBeNull();
    expect(stuck.worktree).not.toBeNull();
    expect(stuck.actions).toEqual({ send_back: false, throw_away: true, delete: true, stop: false, resume: false });
    expect(stuck.work_started).toBe(true);
    const sent = await post(`/v1/jobs/${job.id}/send-back`, { note: "again" });
    expect(sent.status).toBe(409);
    expect(((await sent.json()) as any).message).toBe("The job got stuck before its checks were frozen; it can only be thrown away.");
    expect((await post(`/v1/jobs/${job.id}/throw-away`, { confirm: true })).status).toBe(200);
  }, 240000);
});
