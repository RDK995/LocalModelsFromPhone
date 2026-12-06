import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63ze-T1 / FR131: a job whose 4 step-definition attempts (FR67) all fail is sent back once to the scenario proposer instead of
 * being made stuck; after the owner approves the rewrite it gets a fresh 4 attempts and a second exhaustion makes it stuck. Through the
 * server API with a scripted fake Ollama and a real temp project. Scenario review (FR78 (A)) is on; the step-definition review is off.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-untestable-"));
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

const unusable = "{}";
const ann = { phrase: "the name {string}", args: ["Ann"] };
const greetThem = { phrase: "I greet them", args: [] as string[] };
const scenario = (name: string, step: string, label = "new") => ({ name, label, given: [ann], when: [greetThem], then: [{ new_step: step }] });
const proposal = (feature: string, ...extra: unknown[]) =>
  JSON.stringify({ feature, scenarios: [scenario("Shout at Ann", 'the greeting shouts "HELLO, ANN!"'), ...extra] });
const noQuestions = JSON.stringify({ questions: [] });
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
const NOTE = "These checks were sent back and rewritten because tests could not be written for them.";

const isProposalRequest = (r: any) => r.format?.properties?.scenarios !== undefined;
const isScenarioReview = (r: any) => r.format?.properties?.verdict !== undefined;
const stepCalls = (job: any) => job.model_calls.filter((c: any) => c.step === "step_definitions").length;

async function newJobWaitingForApproval(): Promise<string> {
  replies.length = 0;
  replies.push(noQuestions, proposal("Greeting"), pass);
  const job = (await (await post("/v1/jobs", { project: "tsdemo", request: "shout the greeting" })).json()) as any;
  await waitForApproval(job.id, 1);
  return job.id;
}
const fourFailures = () => replies.push(unusable, unusable, unusable, unusable);

describe("M63ze: step-definition exhaustion sends the checks back once", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "tsdemo", language: "typescript" });
  }, 480000);

  it("M63ze-AC1: 4 failed attempts send the checks back, not stuck; the rewrite is reviewed and offered with a note; not an owner rejection; rejection keeps the note", async () => {
    const id = await newJobWaitingForApproval();
    fourFailures();
    replies.push(proposal("Greeting rewritten"), pass);
    const from = requests.length;
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const offered = await waitForApproval(id, 2);
    expect(offered.state).toBe("waiting_for_you");
    expect(stepCalls(offered)).toBe(4);
    const sent = offered.proposals[0].untestable_sent_back;
    expect(sent.reasons.length).toBe(4);
    sent.reasons.forEach((r: string, i: number) => expect(r).toContain(`attempt ${i + 1}:`));
    expect(offered.proposals[0].decision.kind).toBe("approved");
    expect(offered.proposals[0].checks_sent_back).toBeUndefined();
    expect(offered.events.some((e: any) => e.kind === "checks_sent_back_untestable")).toBe(true);
    expect(offered.proposals[1].untestable_note).toEqual({ note: NOTE, reasons: sent.reasons });
    expect(offered.proposals[1].sent_back).toBeUndefined();
    expect(offered.proposals.filter((p: any) => p.decision?.kind === "rejected").length).toBe(0);
    expect(offered.stuck ?? null).toBeNull();

    const after = requests.slice(from);
    const proposalRequests = after.filter(isProposalRequest);
    expect(proposalRequests.length).toBe(1);
    const asked = JSON.stringify(proposalRequests[0].messages);
    for (const r of sent.reasons) expect(asked).toContain(JSON.stringify(r).slice(1, -1));
    expect(asked).toContain("Rewrite the checks so that a test can prove each one.");
    expect(after.filter(isScenarioReview).length).toBe(1);
    expect(offered.worktree).toBeNull();
    expect(git(projectFolder, "log", "--oneline", "--all").includes("ken-code: checks frozen")).toBe(false);

    // An owner rejection is handled as usual, and the re-proposal still carries the note; 3 owner rejections end the job.
    for (let n = 1; n <= 2; n++) {
      replies.push(proposal(`Greeting ${n}`), pass);
      expect((await post(`/v1/jobs/${id}/reject`, { note: `No ${n}.` })).status).toBe(200);
      const again = await waitForApproval(id, n + 2);
      expect(again.proposals[n + 1].untestable_note.note).toBe(NOTE);
    }
    expect((await post(`/v1/jobs/${id}/reject`, { note: "No 3." })).status).toBe(200);
    const done = await waitUntil(id, (j) => j.state === "not_agreed", "not agreed");
    expect(done.proposals.filter((p: any) => p.decision?.kind === "rejected").length).toBe(3);
  }, 600000);

  it("M63ze-AC1: a feature job's feature checks are rewritable for this send-back only, and the rewrite replaces them", async () => {
    const id = await newJobWaitingForApproval();
    git(projectFolder, "branch", "featbranch");
    const file = join(jobsDir, `${id}.json`);
    const raw = onDisk(id);
    raw.feature = { id: "feat-1", index: 1, total: 1, branch: "featbranch" };
    raw.feature_checks = [scenario("Shout at Ann", 'the greeting shouts "HELLO, ANN!"')];
    writeFileSync(file, JSON.stringify(raw));
    fourFailures();
    replies.push(proposal("Greeting rewritten").replace("Shout at Ann", "Shout loudly at Ann"), pass);
    const from = requests.length;
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const offered = await waitForApproval(id, 2);
    expect(offered.proposals[0].untestable_sent_back.feature_checks[0].name).toBe("Shout at Ann");
    expect(offered.proposals[1].proposal.scenarios[0].name).toBe("Shout loudly at Ann");
    expect(offered.proposals[1].proposal.scenarios[0].label).toBe("new");
    expect(offered.feature_checks[0].name).toBe("Shout at Ann");
    const asked = JSON.stringify(requests.slice(from).filter(isProposalRequest)[0].messages);
    expect(asked).toContain("For this rewrite only");
    expect(asked).toContain("Shout at Ann");
  }, 600000);

  it("M63ze-AC2: after the owner approves the rewrite there are 4 fresh attempts; a second exhaustion makes the job stuck as today; no third round", async () => {
    const id = await newJobWaitingForApproval();
    fourFailures();
    replies.push(proposal("Greeting rewritten"), pass);
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    await waitForApproval(id, 2);
    fourFailures();
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await waitForStuck(id);
    expect(stepCalls(job)).toBe(8);
    expect(job.proposals.length).toBe(2);
    expect(job.proposals.filter((p: any) => p.untestable_sent_back).length).toBe(1);
    expect(job.proposals[0].untestable_sent_back.reasons.length).toBe(4);
    expect(job.proposals[1].untestable_sent_back).toBeUndefined();
    expect(job.events.filter((e: any) => e.kind === "checks_sent_back_untestable").length).toBe(1);
    expect(job.stuck.reason).toBe("The step definitions failed their checks 4 times; the last failure was the reply being rejected.");
    expect(job.stuck.steps_tried.length).toBe(4);
    expect(job.proposals.filter((p: any) => p.decision?.kind === "rejected").length).toBe(0);
    expect(git(projectFolder, "log", "--oneline", "--all").includes("ken-code: checks frozen")).toBe(false);
  }, 600000);

  it("M63ze-AC2: this send-back does not use the mislabel/locked-check cap", async () => {
    const id = await newJobWaitingForApproval();
    const raw = onDisk(id);
    // Two locked-check send-backs already used: the shared cap of 2 is reached.
    raw.locked_check_send_backs = [{}, {}];
    writeFileSync(join(jobsDir, `${id}.json`), JSON.stringify(raw));
    fourFailures();
    replies.push(proposal("Greeting rewritten"), pass);
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const offered = await waitForApproval(id, 2);
    expect(offered.proposals[0].untestable_sent_back.reasons.length).toBe(4);
  }, 600000);
});
