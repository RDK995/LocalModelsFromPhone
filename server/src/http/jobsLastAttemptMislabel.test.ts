import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzj / FR156 part 1: on the last step-definition attempt a red-gate run whose only signs are new scenarios that passed before the
 * work sends the checks back at once (the FR67 mislabel send-back), through the server API with a scripted fake Ollama, a real temp
 * project and the real red gate. Scenario review is on; the step-definition review is off.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-last-attempt-mislabel-"));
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


const TS_HEAD = 'import assert from "node:assert/strict";\nimport { Given, Then } from "@cucumber/cucumber";\n';
const FILE_STEP = "the file vite.config.ts exists";
/** Ann's shout passes or fails as asked; Bob's shout always fails on its assertion; the polite step passes or fails as asked. */
function stepFile(opts: { annPasses: boolean; politeOk: boolean; throwingGiven?: boolean }): string {
  const ann = opts.annPasses ? "assert.ok(true);" : 'assert.equal("nothing yet", expected);';
  const content =
    TS_HEAD +
    (opts.throwingGiven ? `Given("${FILE_STEP}", () => {\n  throw new Error("vite.config.ts does not exist");\n});\n` : "") +
    `Then("the greeting shouts {string}", (expected: string) => {\n  if (expected === "HELLO, ANN!") { ${ann} } else { assert.equal("nothing yet", expected); }\n});\n` +
    `Then("the greeting is polite", () => {\n  ${opts.politeOk ? "assert.equal(1, 1);" : "assert.equal(1, 2);"}\n});\n`;
  return JSON.stringify({ files: [{ path: "features/steps/lastattempt.steps.ts", content }] });
}
/** Ann passes before the work, Bob fails properly, the keeps_working scenario passes. */
const annPasses = stepFile({ annPasses: true, politeOk: true });
/** Ann passes and the keeps_working scenario fails. */
const annPassesPoliteFails = stepFile({ annPasses: true, politeOk: false });
/** Nothing passes and the keeps_working scenario fails (a keeps_working_failed sign only). */
const politeFails = stepFile({ annPasses: false, politeOk: false });
/** Ann passes, and Bob's Given throws a non-crash error. */
const annPassesGivenThrows = stepFile({ annPasses: true, politeOk: true, throwingGiven: true });
const unusable = "{}";

const ann = { phrase: "the name {string}", args: ["Ann"] };
const bob = { phrase: "the name {string}", args: ["Bob"] };
const greetThem = { phrase: "I greet them", args: [] as string[] };
const scenarios = (bobGiven: unknown = bob) => [
  { name: "Shout at Ann", label: "new", given: [ann], when: [greetThem], then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }] },
  { name: "Shout at Bob", label: "new", given: [bobGiven], when: [greetThem], then: [{ new_step: 'the greeting shouts "HELLO, BOB!"' }] },
  { name: "Greet Ann politely", label: "keeps_working", given: [ann], when: [greetThem], then: [{ new_step: "the greeting is polite" }] },
];
const proposal = (feature: string, bobGiven?: unknown) => JSON.stringify({ feature, scenarios: scenarios(bobGiven) });
const noQuestions = JSON.stringify({ questions: [] });
const pass = JSON.stringify({ verdict: "pass", reasons: [] });

const isProposalRequest = (r: any) => r.format?.properties?.scenarios !== undefined;
const gateEvents =(job: any): string[] => job.events.filter((e: any) => e.kind === "red_gate").map((e: any) => e.detail as string);
const stepCalls = (job: any) => job.model_calls.filter((c: any) => c.step === "step_definitions").length;
const sentBackEvents = (job: any) => job.events.filter((e: any) => e.kind === "checks_sent_back").length;
const approve = async (id: string) => expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
const labelsOf = (job: any, n: number): Record<string, string> =>
  Object.fromEntries(job.proposals[n - 1].proposal.scenarios.map((s: any) => [s.name, s.label]));

/** FR131: the job is recorded as already sent back once for untestable checks, so exhausting the 4 attempts makes it stuck. */
function alreadySentBackOnce(id: string): void {
  const file = join(jobsDir, `${id}.json`);
  const stored = JSON.parse(readFileSync(file, "utf-8"));
  stored.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  writeFileSync(file, JSON.stringify(stored));
}

async function newJob(bobGiven?: unknown): Promise<string> {
  replies.length = 0;
  replies.push(noQuestions, proposal("Greeting", bobGiven), pass);
  const job = (await (await post("/v1/jobs", { project: "tsdemo", request: "shout the greeting" })).json()) as any;
  await waitForApproval(job.id, 1);
  return job.id;
}

describe("M63zzj: a new scenario that passed on the last red-gate run goes back", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "tsdemo", language: "typescript" });
  }, 480000);

  it("M63zzj-AC1 attempts 1-3 fail before the red gate and the only red-gate run has one new scenario passing: sent back as a mislabel, not stuck, not untestable", async () => {
    const id = await newJob();
    replies.push(unusable, unusable, unusable, annPasses, proposal("Greeting again"), pass);
    const from = requests.length;
    await approve(id);
    const offered = await waitForApproval(id, 2);
    expect(stepCalls(offered)).toBe(4);
    expect(gateEvents(offered).length).toBe(1);
    expect(offered.stuck ?? null).toBeNull();
    expect(offered.proposals[0].untestable_sent_back).toBeUndefined();
    expect(offered.proposals[0].checks_sent_back).toBeDefined();
    expect(sentBackEvents(offered)).toBe(1);
    const note = offered.proposals[1].sent_back;
    expect(note.reasons.length).toBe(1);
    expect(note.reasons[0].scenario).toBe("Shout at Ann");
    expect(note.reasons[0].sign).toBe("new_passed");
    expect(note.reasons[0].reason).toContain("passed before the work");
    expect(note.reasons[0].reason).toContain("last red-gate run");
    expect(note.reasons[0].reason).toContain("The server set its label to keeps working because it passed before the work.");
    // The next proposal carries the scenario as keeps_working; the one that failed properly is still new.
    expect(labelsOf(offered, 2)).toEqual({ "Shout at Ann": "keeps_working", "Shout at Bob": "new", "Greet Ann politely": "keeps_working" });
    const asked = JSON.stringify(requests.slice(from).filter(isProposalRequest)[0].messages);
    expect(asked).toContain("passed before the work on the last red-gate run");
    // Nothing is left in the project.
    expect(offered.worktree).toBeNull();
  }, 600000);

  it("M63zzj-AC2 (i) the same last-attempt sign after 2 send-backs already used makes the job stuck as today", async () => {
    const id = await newJob();
    for (let n = 1; n <= 2; n++) {
      replies.push(politeFails, politeFails, proposal(`Greeting ${n}`), pass);
      await approve(id);
      await waitForApproval(id, n + 1);
    }
    replies.push(unusable, unusable, unusable, annPasses);
    await approve(id);
    const job = await waitForStuck(id);
    expect(sentBackEvents(job)).toBe(2);
    expect(job.proposals.length).toBe(3);
    expect(job.stuck).toBeDefined();
  }, 600000);

  it("M63zzj-AC2 (ii) a last-attempt run that also has a keeps_working_failed sign keeps today's outcome", async () => {
    const id = await newJob();
    alreadySentBackOnce(id);
    replies.push(unusable, unusable, unusable, annPassesPoliteFails);
    await approve(id);
    const job = await waitForStuck(id);
    expect(sentBackEvents(job)).toBe(0);
    expect(job.proposals.length).toBe(1);
    expect(job.stuck.reason).toBe("The step definitions failed their checks 4 times; the last failure was the red gate.");
  }, 600000);

  it("M63zzj-AC2 (iii) a last-attempt run that also has a non-crash given_when_error keeps today's outcome", async () => {
    const id = await newJob({ new_step: FILE_STEP });
    alreadySentBackOnce(id);
    replies.push(unusable, unusable, unusable, annPassesGivenThrows);
    await approve(id);
    const job = await waitForStuck(id);
    expect(sentBackEvents(job)).toBe(0);
    expect(job.proposals.length).toBe(1);
    expect(job.stuck.reason).toBe("The step definitions failed their checks 4 times; the last failure was the red gate.");
  }, 600000);

  it("M63zzj-AC2 (iv) a new_passed sign on an earlier attempt alone still needs two red-gate runs in a row", async () => {
    const id = await newJob();
    alreadySentBackOnce(id);
    // Attempt 1 has the sign, attempt 2 is a different result, attempts 3 and 4 do not reach the red gate: no streak, and the sign was not on the last attempt.
    replies.push(annPasses, politeFails, unusable, unusable);
    await approve(id);
    const job = await waitForStuck(id);
    expect(sentBackEvents(job)).toBe(0);
    expect(gateEvents(job).length).toBe(2);
    expect(job.stuck.reason).toBe("The step definitions failed their checks 4 times; the last failure was the reply being rejected.");
  }, 600000);
});
