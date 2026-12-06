import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzi / FR155 parts 1 and 2: a Given that failed the red gate with a non-crash error is recorded on the job; a proposal that holds it
 * as a Given or When is rejected; two red-gate runs in a row failing the same way before the work stop the step-definition attempts.
 * Through the server API with a scripted fake Ollama and a real temp project. Scenario review is on; the step-definition review is off.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-impossible-given-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(JSON.parse(JSON.stringify(request)));
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true, done_reason: "stop" };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { stepDefinitionReview: false, jobsDir, worktreesDir } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitUntil(id: string, done: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (done(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state} (${JSON.stringify(job.events.map((e: any) => e.kind))}), wanted ${what}`);
    await Bun.sleep(50);
  }
}
const waitForApproval = (id: string, proposals: number) =>
  waitUntil(id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval" && j.proposals.length === proposals, `proposal ${proposals} waiting for approval`);
const waitForStuck = (id: string) => waitUntil(id, (j) => j.state === "stuck", "stuck");

const isProposalRequest = (r: any) => r.format?.properties?.scenarios !== undefined;
const stepCalls = (job: any) => job.model_calls.filter((c: any) => c.step === "step_definitions").length;
const noQuestions = JSON.stringify({ questions: [] });
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
const unusable = "{}";

const FILE_STEP = "the file vite.config.ts exists";
const OTHER_STEP = "the port 8080 is free";
const greetThem = { phrase: "I greet them", args: [] as string[] };
const scenarioOf = (given: unknown[], then: unknown[], name = "Shout at Ann") => ({ name, label: "new", given, when: [greetThem], then });
const proposalOf = (feature: string, ...scenarios: unknown[]) => JSON.stringify({ feature, scenarios });
const shoutThen = { new_step: 'the greeting shouts "HELLO, ANN!"' };
const fileGiven = { new_step: FILE_STEP };
const otherGiven = { new_step: OTHER_STEP };
const checkedInThen = { new_step: "vite.config.ts is in the project" };

const HEAD = 'import assert from "node:assert/strict";\nimport { Given, Then } from "@cucumber/cucumber";\n';
const THEN_DEF = `Then("the greeting shouts {string}", (expected: string) => {\n  assert.equal("nothing yet", expected);\n});\n`;
const stepFile = (body: string) => JSON.stringify({ files: [{ path: "features/steps/impossible.steps.ts", content: `${HEAD}${body}${THEN_DEF}` }] });
const givenThrowing = (sentence: string, error: string) => `Given("${sentence}", () => {\n  throw ${error};\n});\n`;
const givenOk = (sentence: string) => `Given("${sentence}", () => {});\n`;
const missingFile = stepFile(givenThrowing(FILE_STEP, 'new Error("vite.config.ts does not exist")'));
const otherError = stepFile(givenThrowing(FILE_STEP, 'new Error("vite.config.ts is empty")'));
const crash = stepFile(givenThrowing(FILE_STEP, 'new TypeError("config.read is not a function")'));
const secondGivenFails = stepFile(givenOk(FILE_STEP) + givenThrowing(OTHER_STEP, 'new Error("port 8080 is in use")'));
const firstGivenFails = stepFile(givenThrowing(FILE_STEP, 'new Error("vite.config.ts does not exist")') + givenOk(OTHER_STEP));

const reasonFor = (step: string, error: string) =>
  `The step "${step}" failed before the work in the red gate (${error}). What the job creates cannot be a Given; check it in a Then step instead.`;

async function newJob(proposal: string): Promise<string> {
  replies.length = 0;
  replies.push(noQuestions, proposal, pass);
  const job = (await (await post("/v1/jobs", { project: "tsdemo", request: "check the config" })).json()) as any;
  await waitForApproval(job.id, 1);
  return job.id;
}
function markSentBackOnce(id: string): void {
  const file = join(jobsDir, `${id}.json`);
  const stored = JSON.parse(readFileSync(file, "utf-8"));
  stored.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  writeFileSync(file, JSON.stringify(stored));
}
const approve = async (id: string) => expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);

describe("M63zzi: a Given that cannot work before the work", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "tsdemo", language: "typescript" });
  }, 480000);

  it("M63zzi-AC1 a non-crash given_when_error is recorded on the job with its step and error first line", async () => {
    const id = await newJob(proposalOf("Config", scenarioOf([fileGiven], [shoutThen])));
    replies.push(missingFile, unusable, unusable, unusable, proposalOf("Config again", scenarioOf([checkedInThen], [shoutThen])), pass);
    await approve(id);
    const offered = await waitForApproval(id, 2);
    expect(offered.red_gate_given_errors).toEqual([{ step: FILE_STEP, error: "vite.config.ts does not exist" }]);
  }, 600000);

  it("M63zzi-AC1 a crash error (TypeError) is not recorded", async () => {
    const id = await newJob(proposalOf("Config", scenarioOf([fileGiven], [shoutThen])));
    replies.push(crash, unusable, unusable, unusable, proposalOf("Config again", scenarioOf([checkedInThen], [shoutThen])), pass);
    await approve(id);
    const offered = await waitForApproval(id, 2);
    expect(offered.red_gate_given_errors ?? []).toEqual([]);
  }, 600000);

  it("M63zzi-AC2 a rewrite repeating the recorded Given is rejected with the stated reason; a rewrite checking it in a Then is offered", async () => {
    const id = await newJob(proposalOf("Config", scenarioOf([fileGiven], [shoutThen])));
    replies.push(
      missingFile, unusable, unusable, unusable,
      proposalOf("Config repeat", scenarioOf([fileGiven], [shoutThen])),
      proposalOf("Config in a Then", scenarioOf([otherGiven], [checkedInThen])),
      pass
    );
    const from = requests.length;
    await approve(id);
    const offered = await waitForApproval(id, 2);
    expect(offered.proposals[0].untestable_sent_back).toBeDefined();
    expect(offered.proposals[1].proposal.feature).toBe("Config in a Then");
    const proposalRequests = requests.slice(from).filter(isProposalRequest);
    expect(proposalRequests.length).toBe(2);
    const second = JSON.stringify(proposalRequests[1].messages);
    expect(second).toContain(JSON.stringify(reasonFor(FILE_STEP, "vite.config.ts does not exist")).slice(1, -1));
    expect(offered.events.filter((e: any) => e.kind === "proposal_rejected").length).toBe(1);
    expect(offered.proposals.filter((p: any) => p.decision?.kind === "rejected").length).toBe(0);
  }, 600000);

  it("M63zzi-AC3 two red-gate runs in a row failing on the same Given with the same error send the checks back after the second run", async () => {
    const id = await newJob(proposalOf("Config", scenarioOf([fileGiven], [shoutThen])));
    replies.push(missingFile, missingFile, proposalOf("Config in a Then", scenarioOf([otherGiven], [checkedInThen])), pass);
    await approve(id);
    const offered = await waitForApproval(id, 2);
    expect(stepCalls(offered)).toBe(2);
    expect(offered.proposals[0].untestable_sent_back).toBeDefined();
    expect(offered.stuck ?? null).toBeNull();
  }, 600000);

  it("M63zzi-AC3 an attempt that did not reach the red gate between the two runs does not break the run", async () => {
    const id = await newJob(proposalOf("Config", scenarioOf([fileGiven], [shoutThen])));
    replies.push(missingFile, unusable, missingFile, proposalOf("Config in a Then", scenarioOf([otherGiven], [checkedInThen])), pass);
    await approve(id);
    const offered = await waitForApproval(id, 2);
    expect(stepCalls(offered)).toBe(3);
    expect(offered.proposals[0].untestable_sent_back).toBeDefined();
  }, 600000);

  it("M63zzi-AC3 when the send-back was already used the job is stuck in the red gate, naming the step", async () => {
    const id = await newJob(proposalOf("Config", scenarioOf([fileGiven], [shoutThen])));
    markSentBackOnce(id);
    replies.push(missingFile, missingFile);
    await approve(id);
    const job = await waitForStuck(id);
    expect(stepCalls(job)).toBe(2);
    expect(job.stuck.failing_check).toBe("red_gate");
    expect(job.stuck.reason).toContain(FILE_STEP);
    expect(job.stuck.reason).toContain("failed the same way twice before the work");
  }, 600000);

  it("M63zzi-AC3 a different error on the second run keeps the attempts going", async () => {
    const id = await newJob(proposalOf("Config", scenarioOf([fileGiven], [shoutThen])));
    markSentBackOnce(id);
    replies.push(missingFile, otherError, unusable, unusable);
    await approve(id);
    const job = await waitForStuck(id);
    expect(stepCalls(job)).toBe(4);
    expect(job.stuck.reason).toBe("The step definitions failed their checks 4 times; the last failure was the reply being rejected.");
  }, 600000);

  it("M63zzi-AC3 a different step on the second run keeps the attempts going", async () => {
    const id = await newJob(proposalOf("Config", scenarioOf([fileGiven, otherGiven], [shoutThen])));
    markSentBackOnce(id);
    replies.push(firstGivenFails, secondGivenFails, unusable, unusable);
    await approve(id);
    const job = await waitForStuck(id);
    expect(stepCalls(job)).toBe(4);
    expect(job.stuck.reason).toBe("The step definitions failed their checks 4 times; the last failure was the reply being rejected.");
  }, 600000);
});
