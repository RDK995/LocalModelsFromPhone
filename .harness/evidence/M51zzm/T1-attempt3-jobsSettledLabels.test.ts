import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51zzm / FR67 + FR78 (A) (amended 2026-10-22, "The red gate settles a 'new' label that already passes"): after a send-back for a new
 * scenario that passed before the work, the server keeps that scenario keeps_working by name. Through the server API with a scripted
 * fake Ollama, a real temp project and the real red gate. Scenario review (FR78 (A)) is on, as in production; the step-definition review is off.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-settled-"));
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
const noQuestions = JSON.stringify({ questions: [] });
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
const fail = JSON.stringify({ verdict: "fail", reasons: [{ scenario: "Shout at Ann", reason: "The label looks wrong." }] });

const isProposalRequest = (r: any) => r.format?.properties?.scenarios !== undefined;
/** The step-definition review is off here, so every verdict request is a scenario review. */
const isScenarioReview = (r: any) => r.format?.properties?.verdict !== undefined;
const gateEvents = (job: any): string[] => job.events.filter((e: any) => e.kind === "red_gate").map((e: any) => e.detail as string);

async function newJobWaitingForApproval(): Promise<string> {
  replies.length = 0;
  replies.push(noQuestions, proposal("Greeting"), pass);
  const job = (await (await post("/v1/jobs", { project: "tsdemo", request: "shout the greeting" })).json()) as any;
  await waitForApproval(job.id, 1);
  return job.id;
}


/** A three-scenario proposal: the same two as `proposal`, plus a second new scenario. */
const whisperStep = { new_step: 'the greeting whispers "hello, ann!"' };
const scenario = (name: string, label: string, then: unknown) => ({ name, label, given: [ann], when: [greetThem], then: [then] });
const shoutThen = { new_step: 'the greeting shouts "HELLO, ANN!"' };
const politeThen = { new_step: "the greeting is polite" };
const custom = (feature: string, scenarios: unknown[]) => JSON.stringify({ feature, scenarios });
/** All message text of a recorded request, unescaped. */
const textOf = (r: any): string => r.messages.map((m: any) => m.content).join("\n");
const labels = (offered: any, n: number): Record<string, string> =>
  Object.fromEntries(offered.proposals[n - 1].proposal.scenarios.map((s: any) => [s.name, s.label]));
const stepsThree = (shout: string, polite: string, whisper: string) =>
  reply(
    `${TS_HEAD}Then("the greeting shouts {string}", (expected: string) => {\n  ${shout}\n});\n` +
      `Then("the greeting is polite", () => {\n  ${polite}\n});\n` +
      `Then("the greeting whispers {string}", (expected: string) => {\n  ${whisper}\n});\n`
  );
const WHISPER_FAILS = 'assert.equal("nothing yet", expected);';
/** Send the first approved proposal back for "Shout at Ann" (new, but it passes). Resolves with the job offered with proposal 2. */
async function sendBackForShout(id: string, rewrite: string, ...more: string[]): Promise<any> {
  replies.push(newPasses, newPasses, rewrite, ...more);
  expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
  return waitForApproval(id, 2);
}
const bothNew = (feature: string) =>
  custom(feature, [scenario("Shout at Ann", "new", shoutThen), scenario("Greet Ann politely", "new", politeThen)]);

describe("M51zzm: the red gate settles a 'new' label that already passes", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "tsdemo", language: "typescript" });
  }, 480000);

  it("M51zzm-AC1: the settled scenario is keeps_working in the rewrite and every later rewrite, a renamed one is not locked", async () => {
    const id = await newJobWaitingForApproval();
    const offered = await sendBackForShout(id, bothNew("Rewrite 1"), pass);
    expect(labels(offered, 2)).toEqual({ "Shout at Ann": "keeps_working", "Greet Ann politely": "new" });
    expect(offered.proposals[1].feature).toContain("@keeps_working");
    // The record survives a save and load.
    expect(labels(onDisk(id), 2)["Shout at Ann"]).toBe("keeps_working");

    // A later rewrite (after an owner rejection): the proposer says new again, the server still sets it.
    replies.push(bothNew("Rewrite 2"), pass);
    expect((await post(`/v1/jobs/${id}/reject`, { note: "Again." })).status).toBe(200);
    const second = await waitForApproval(id, 3);
    expect(labels(second, 3)).toEqual({ "Shout at Ann": "keeps_working", "Greet Ann politely": "new" });

    // A renamed scenario is a different scenario: not locked.
    replies.push(custom("Rewrite 3", [scenario("Shout loudly at Ann", "new", shoutThen), scenario("Greet Ann politely", "keeps_working", politeThen)]), pass);
    expect((await post(`/v1/jobs/${id}/reject`, { note: "Again." })).status).toBe(200);
    const third = await waitForApproval(id, 4);
    expect(labels(third, 4)).toEqual({ "Shout loudly at Ann": "new", "Greet Ann politely": "keeps_working" });
  }, 600000);

  it("M51zzm-AC1: a rewrite left with no new scenario by the relabelling is refused by code and proposed again", async () => {
    const id = await newJobWaitingForApproval();
    const from = requests.length;
    // First rewrite: Shout at Ann new, Greet keeps working -> after relabelling nothing is new -> refused (not reviewed); then a good one.
    const offered = await sendBackForShout(id, proposal("Refused"), bothNew("Accepted"), pass);
    const after = requests.slice(from).filter(isProposalRequest);
    expect(after.length).toBe(2);
    const retry = textOf(after[1]);
    expect(retry).toContain("Every scenario is labelled keeps_working");
    expect(retry).toContain('The server set "Shout at Ann" to keeps_working');
    expect(offered.proposals[1].proposal.feature).toBe("Accepted");
    expect(offered.proposals[1].review_objection).toBeUndefined();
    expect(requests.slice(from).filter(isScenarioReview).length).toBe(1);
  }, 600000);

  it("M51zzm-AC2: the review request carries the sent-back note and the settled scenario; a label objection cannot change it; the review loop and owner-sees-objection are as before", async () => {
    const id = await newJobWaitingForApproval();
    const objection = JSON.stringify({ verdict: "fail", reasons: [{ scenario: "Shout at Ann", reason: "It should be new, not keeps working." }] });
    const from = requests.length;
    // Reviews 1..4 all object (3 rewrites, then the owner sees the last version with the objection).
    const offered = await sendBackForShout(id, bothNew("Rewrite 1"), objection, bothNew("Rewrite 2"), objection, bothNew("Rewrite 3"), objection, bothNew("Rewrite 4"), objection);
    const after = requests.slice(from);
    const reviews = after.filter(isScenarioReview);
    expect(reviews.length).toBe(4);
    for (const r of reviews) {
      const text = textOf(r);
      expect(text).toContain("passed before the work although marked new");
      expect(text).toContain('settled the label of these scenarios as "keeps_working"');
      expect(text).toContain('"Shout at Ann"');
      expect(text).toContain("Rule (6) does not apply");
    }
    expect(after.filter(isProposalRequest).length).toBe(4);
    expect(offered.proposals.length).toBe(2);
    expect(offered.proposals[1].proposal.feature).toBe("Rewrite 4");
    expect(labels(offered, 2)["Shout at Ann"]).toBe("keeps_working");
    expect(offered.proposals[1].review_objection.reasons[0].reason).toContain("should be new");
    expect(offered.proposals.filter((p: any) => p.decision?.kind === "rejected").length).toBe(0);
  }, 600000);

  it("M51zzm-AC3: the owner's note names the relabelled scenario and why; a failing keeps_working scenario is sent back with its label left to the proposer", async () => {
    const id = await newJobWaitingForApproval();
    const offered = await sendBackForShout(id, bothNew("Rewrite"), pass);
    const reason = offered.proposals[1].sent_back.reasons[0].reason as string;
    expect(reason).toContain("Shout at Ann");
    expect(reason).toContain("The server set its label to keeps working because it passed before the work.");

    // A keeps_working scenario that fails: sent back as before; the proposer's new label on it stays.
    const id2 = await newJobWaitingForApproval();
    replies.push(keepsFails, keepsFails, bothNew("Rewrite"), pass);
    expect((await post(`/v1/jobs/${id2}/approve`)).status).toBe(200);
    const again = await waitForApproval(id2, 2);
    const note = again.proposals[1].sent_back;
    expect(note.reasons).toEqual([{ scenario: "Greet Ann politely", sign: "keeps_working_failed", reason: expect.stringContaining("failed although marked keeps working") }]);
    expect(note.reasons[0].reason).not.toContain("The server set");
    expect(labels(again, 2)).toEqual({ "Shout at Ann": "new", "Greet Ann politely": "new" });
  }, 600000);

  it("M51zzm-AC3: the 2-send-back cap per job is unchanged", async () => {
    const id = await newJobWaitingForApproval();
    const three = (feature: string) =>
      custom(feature, [scenario("Shout at Ann", "new", shoutThen), scenario("Greet Ann politely", "keeps_working", politeThen), scenario("Whisper at Ann", "new", whisperStep)]);
    // Send-back 1 settles "Shout at Ann"; send-back 2 and the stuck job are for "Greet Ann politely" (keeps working, fails).
    const threeFails = stepsThree(SHOUT_PASSES, "assert.equal(1, 2);", WHISPER_FAILS);
    const first = await sendBackForShout(id, three("Three 1"), pass);
    expect(labels(first, 2)).toEqual({ "Shout at Ann": "keeps_working", "Greet Ann politely": "keeps_working", "Whisper at Ann": "new" });
    replies.push(threeFails, threeFails, three("Three 2"), pass);
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const second = await waitForApproval(id, 3);
    expect(second.events.filter((e: any) => e.kind === "checks_sent_back").length).toBe(2);
    replies.push(threeFails, threeFails);
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const stuck = await waitForStuck(id);
    expect(stuck.stuck.reason).toContain("sent back 2 times");
    expect(stuck.events.filter((e: any) => e.kind === "checks_sent_back").length).toBe(2);
  }, 600000);
});
