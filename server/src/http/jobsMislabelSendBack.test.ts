import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51zza / FR67 (amended 2026-10-20, "Mislabelled scenarios go back"): the same scenario showing the same mislabel sign on two
 * red-gate runs in a row sends the job back to the scenario proposer, through the server API with a scripted fake Ollama, a real
 * temp project and the real red gate. Scenario review (FR78 (A)) is on, as in production; the step-definition review is off.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-mislabel-"));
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
const onDisk = (id: string) => JSON.parse(readFileSync(join(jobsDir, `${id}.json`), "utf-8"));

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
/** A frozen job goes on to planning; unscripted replies are "{}", so it ends stuck at the plan. */
const waitForFrozen = (id: string) => waitUntil(id, (j) => j.state === "stuck" && j.events.some((e: any) => e.kind === "checks_frozen"), "frozen checks, then stuck at the plan");

function git(cwd: string, ...args: string[]): string {
  const r = Bun.spawnSync(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe" });
  return r.stdout.toString();
}

const projectFolder = join(base, "root", "tsdemo");
/** Neither a worktree nor the ken-code/<id> branch of the job exists in the project. */
function expectNoWorktreeOrBranch(id: string, offered: { worktree: unknown }) {
  expect(offered.worktree).toBeNull();
  expect(git(projectFolder, "worktree", "list")).not.toContain(id);
  expect(git(projectFolder, "branch", "--list", `ken-code/${id}`).trim()).toBe("");
}

const reply = (content: string) => JSON.stringify({ files: [{ path: "features/steps/mislabel.steps.ts", content }] });
const TS_HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const steps = (shoutBody: string, politeBody: string) =>
  reply(
    `${TS_HEAD}Then("the greeting shouts {string}", (expected: string) => {\n  ${shoutBody}\n});\n` +
      `Then("the greeting is polite", () => {\n  ${politeBody}\n});\n`
  );
const SHOUT_FAILS = 'assert.equal("nothing yet", expected);';
const SHOUT_PASSES = "assert.ok(expected.length > 0);";
/** The new scenario fails on its Then assertion and the keeps_working one passes: the red gate passes. */
const good = steps(SHOUT_FAILS, "assert.equal(1, 1);");
/** After a send-back "Shout at Ann" is keeps working (it passes) and the extra new scenario "Shout at Bob" fails: the red gate passes. */
const goodAfterSendBack = steps('assert.equal(expected, "HELLO, ANN!");', "assert.equal(1, 1);");
/** Mislabel sign: the new scenario passes before the work. */
const newPasses = steps(SHOUT_PASSES, "assert.equal(1, 1);");
/** Mislabel sign: the keeps_working scenario fails. */
const keepsFails = steps(SHOUT_FAILS, "assert.equal(1, 2);");
/** Not usable: no files. Fails before the red gate, so it is not a red-gate run. */
const unusable = "{}";

const ann = { phrase: "the name {string}", args: ["Ann"] };
const greetThem = { phrase: "I greet them", args: [] as string[] };
const proposal = (feature: string) =>
  JSON.stringify({
    feature,
    scenarios: [
      { name: "Shout at Ann", label: "new", given: [ann], when: [greetThem], then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }] },
      { name: "Greet Ann politely", label: "keeps_working", given: [ann], when: [greetThem], then: [{ new_step: "the greeting is polite" }] },
    ],
  });
/** A rewrite after a send-back: the server relabels "Shout at Ann" as keeps working (it passed before the work), so one more new scenario keeps the proposal valid. */
const proposalWithExtraNew = (feature: string) => {
  const p = JSON.parse(proposal(feature));
  p.scenarios.push({ name: "Shout at Bob", label: "new", given: [{ phrase: "the name {string}", args: ["Bob"] }], when: [greetThem], then: [{ new_step: 'the greeting shouts "HELLO, BOB!"' }] });
  return JSON.stringify(p);
};
const noQuestions = JSON.stringify({ questions: [] });
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
const fail = JSON.stringify({ verdict: "fail", reasons: [{ scenario: "Shout at Ann", reason: "The label looks wrong." }] });

const isProposalRequest = (r: any) => r.format?.properties?.scenarios !== undefined;
/** The step-definition review is off here, so every verdict request is a scenario review. */
const isScenarioReview = (r: any) => r.format?.properties?.verdict !== undefined;
const gateEvents = (job: any): string[] => job.events.filter((e: any) => e.kind === "red_gate").map((e: any) => e.detail as string);

/** FR131: these tests are about the stuck record, so the job is recorded as already sent back once for untestable checks; its first exhaustion of the 4 step-definition attempts makes it stuck. */
function alreadySentBackOnce(id: string): void {
  const file = join(base, "jobs", `${id}.json`);
  const stored = JSON.parse(readFileSync(file, "utf-8"));
  stored.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  writeFileSync(file, JSON.stringify(stored));
}

async function newJobWaitingForApproval(): Promise<string> {
  replies.length = 0;
  replies.push(noQuestions, proposal("Greeting"), pass);
  const job = (await (await post("/v1/jobs", { project: "tsdemo", request: "shout the greeting" })).json()) as any;
  await waitForApproval(job.id, 1);
  return job.id;
}

describe("M51zza: mislabelled scenarios go back to the proposer", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "tsdemo", language: "typescript" });
  }, 480000);

  it("M51zza-AC3: a send-back is scenario-reviewed, offered with a sent_back note, is not an owner rejection, and the approved checks get a fresh 4 attempts; nothing is committed before the red gate passes", async () => {
    const id = await newJobWaitingForApproval();
    expect(onDisk(id).proposals[0].sent_back).toBeUndefined();
    // Round 1: the new scenario passes on two red-gate runs in a row. Then the proposer rewrites; the first rewrite fails review.
    replies.push(newPasses, newPasses, proposalWithExtraNew("Greeting rewritten"), fail, proposalWithExtraNew("Greeting shouted"), pass);
    const from = requests.length;
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const offered = await waitForApproval(id, 2);

    // Sent back on the SECOND red-gate run, not after 4 attempts.
    expect(gateEvents(offered).length).toBe(2);
    expect(offered.model_calls.filter((c: any) => c.step === "step_definitions").length).toBe(2);
    const sentBack = offered.events.filter((e: any) => e.kind === "checks_sent_back");
    expect(sentBack.length).toBe(1);
    expect(sentBack[0].detail).toContain("Shout at Ann");
    expect(sentBack[0].detail).toContain("passed before the work although marked new");

    // The re-offered proposal carries the sent-back note in the job API.
    const note = offered.proposals[1].sent_back;
    expect(note.reasons).toEqual([{ scenario: "Shout at Ann", sign: "new_passed", reason: expect.stringContaining("passed before the work although marked new") }]);
    expect(note.reasons[0].reason).toContain("Shout at Ann");
    expect(note.output).toContain("Shout at Ann");
    expect(note.output.length).toBeGreaterThan(0);
    expect(note.output.length).toBeLessThanOrEqual(4000);
    expect(offered.proposals[1].proposal.feature).toBe("Greeting shouted");
    // The superseded proposal is not an owner rejection.
    expect(offered.proposals[0].decision.kind).toBe("approved");
    expect(offered.proposals.filter((p: any) => p.decision?.kind === "rejected").length).toBe(0);

    // The proposer was told which scenario and what happened, with the red-gate output; FR78 (A) review ran on both versions.
    const after = requests.slice(from);
    const proposalRequests = after.filter(isProposalRequest);
    expect(proposalRequests.length).toBe(2);
    const asked = JSON.stringify(proposalRequests[0].messages);
    expect(asked).toContain("Shout at Ann");
    expect(asked).toContain("passed before the work although marked new");
    expect(asked).toContain("It must fail first");
    expect(JSON.stringify(proposalRequests[1].messages)).toContain("The label looks wrong.");
    expect(after.filter(isScenarioReview).length).toBe(2);

    // Nothing in the project changed: the job's worktree and branch were removed with the send-back, and nothing was committed.
    expectNoWorktreeOrBranch(id, offered);
    expect(git(projectFolder, "log", "--oneline", "--all").includes("ken-code: checks frozen")).toBe(false);

    // The owner can still reject 2 times without the job ending not agreed: the send-back is not one of the 3 rejections.
    replies.push(proposalWithExtraNew("Greeting again"), pass);
    expect((await post(`/v1/jobs/${id}/reject`, { note: "Try again." })).status).toBe(200);
    const third = await waitForApproval(id, 3);
    expect(third.proposals[2].sent_back).toBeUndefined();
    replies.push(proposalWithExtraNew("Greeting final"), pass);
    expect((await post(`/v1/jobs/${id}/reject`, { note: "Once more." })).status).toBe(200);
    const fourth = await waitForApproval(id, 4);
    expect(fourth.state).toBe("waiting_for_you");

    // Approved: a fresh 4 attempts (three unusable replies, then good checks on the 4th), and the checks commit only then.
    replies.push(unusable, unusable, unusable, goodAfterSendBack);
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const frozen = await waitForFrozen(id);
    expect(frozen.model_calls.filter((c: any) => c.step === "step_definitions").length).toBe(6);
    expect(gateEvents(frozen)[gateEvents(frozen).length - 1]).toContain("attempt 4: passed");
    expect(frozen.approved_scenarios.proposal.feature).toBe("Greeting final");
    const wt = frozen.worktree.path;
    expect(readFileSync(join(wt, `features/job-${id}.feature`), "utf-8")).toContain("Feature: Greeting final");
    expect(git(wt, "rev-parse", "HEAD~1").trim()).toBe(frozen.worktree.base_commit);
    expect(git(wt, "rev-parse", "HEAD").trim()).toBe(frozen.frozen_checks.commit);
    expect(frozen.events.filter((e: any) => e.kind === "checks_sent_back").length).toBe(1);
  }, 600000);

  it("M51zza-AC4: a third mislabel sign after 2 send-backs makes the job stuck with a reason naming the send-backs", async () => {
    const id = await newJobWaitingForApproval();
    for (let n = 1; n <= 2; n++) {
      replies.push(keepsFails, keepsFails, proposal(`Greeting ${n}`), pass);
      expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
      const offered = await waitForApproval(id, n + 1);
      expect(offered.proposals[n].sent_back.reasons).toEqual([
        { scenario: "Greet Ann politely", sign: "keeps_working_failed", reason: expect.stringContaining("failed although marked keeps working") },
      ]);
    }
    replies.push(keepsFails, keepsFails);
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await waitForStuck(id);
    expect(job.events.filter((e: any) => e.kind === "checks_sent_back").length).toBe(2);
    expect(gateEvents(job).length).toBe(6);
    expect(job.stuck.reason).toContain("sent back 2 times");
    expect(job.stuck.reason).toContain("Greet Ann politely");
    expect(job.stuck.failing_check).toBe("red_gate");
    expect(job.stuck.output).toContain("Greet Ann politely");
    expect(job.stuck.output.length).toBeLessThanOrEqual(4000);
    expect(job.stuck.steps_tried.length).toBe(2);
    expect(job.proposals.filter((p: any) => p.decision?.kind === "rejected").length).toBe(0);
    expect(git(job.worktree.path, "rev-parse", "HEAD").trim()).toBe(job.worktree.base_commit);
  }, 600000);

  it("M51zza-AC4: a mislabel sign followed by a different result does not send the job back; 4 attempts then stuck as before", async () => {
    const id = await newJobWaitingForApproval();
    alreadySentBackOnce(id);
    replies.push(newPasses, keepsFails, newPasses, keepsFails);
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await waitForStuck(id);
    expect(job.events.filter((e: any) => e.kind === "checks_sent_back").length).toBe(0);
    expect(gateEvents(job).length).toBe(4);
    expect(job.proposals.length).toBe(1);
    expect(job.stuck.reason).toBe("The step definitions failed their checks 4 times; the last failure was the red gate.");
  }, 600000);

  it("M51zza: an attempt that fails before the red gate neither breaks nor extends a streak", async () => {
    const id = await newJobWaitingForApproval();
    replies.push(newPasses, unusable, newPasses, proposalWithExtraNew("Greeting again"), pass);
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const offered = await waitForApproval(id, 2);
    expect(gateEvents(offered).length).toBe(2);
    expect(offered.model_calls.filter((c: any) => c.step === "step_definitions").length).toBe(3);
    expect(offered.events.filter((e: any) => e.kind === "checks_sent_back").length).toBe(1);
    expect(offered.proposals[1].sent_back.reasons[0].scenario).toBe("Shout at Ann");
  }, 600000);

  it("M51zza: after a send-back, cancel while waiting for approval succeeds and leaves no worktree or branch", async () => {
    const id = await newJobWaitingForApproval();
    replies.push(newPasses, newPasses, proposalWithExtraNew("Greeting again"), pass);
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const offered = await waitForApproval(id, 2);
    expectNoWorktreeOrBranch(id, offered);
    const cancelled = await post(`/v1/jobs/${id}/cancel`);
    expect(cancelled.status).toBe(200);
    const job = (await cancelled.json()) as any;
    expect(job.state).toBe("thrown_away");
    expect(job.events.some((e: any) => e.kind === "cancelled")).toBe(true);
    expectNoWorktreeOrBranch(id, job);
  }, 600000);

  it("M51zza: after a send-back, 3 owner rejections make the job not agreed and leave no worktree or branch", async () => {
    const id = await newJobWaitingForApproval();
    replies.push(newPasses, newPasses, proposalWithExtraNew("Greeting again"), pass);
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    await waitForApproval(id, 2);
    for (let n = 1; n <= 2; n++) {
      replies.push(proposalWithExtraNew(`Greeting ${n}`), pass);
      expect((await post(`/v1/jobs/${id}/reject`, { note: `No ${n}.` })).status).toBe(200);
      const waiting = await waitForApproval(id, n + 2);
      expect(waiting.state).toBe("waiting_for_you");
    }
    expect((await post(`/v1/jobs/${id}/reject`, { note: "No 3." })).status).toBe(200);
    const job = await waitUntil(id, (j) => j.state === "not_agreed", "not agreed");
    expect(job.proposals.filter((p: any) => p.decision?.kind === "rejected").length).toBe(3);
    expectNoWorktreeOrBranch(id, job);
  }, 600000);
});
