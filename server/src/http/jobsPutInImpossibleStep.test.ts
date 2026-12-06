import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzk / FR157 part 1: a feature job's proposal is never rejected for a starting step the server put in itself from a saved feature check.
 * A put-in check holding a recorded impossible Given or When opens the untestable send-back (if unused) or makes the job stuck at once, without
 * spending the proposal attempts; a model-written scenario holding one is still rejected, and the message says Given or When by the step's keyword.
 * Through the server API with a scripted fake Ollama and a real temp project.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-put-in-impossible-"));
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
const noQuestions = JSON.stringify({ questions: [] });
const pass = JSON.stringify({ verdict: "pass", reasons: [] });

const READ_STEP = "the config is read";
const FILE_STEP = "the file vite.config.ts exists";
const READ_ERROR = "vite.config.ts does not exist";
const ann = { phrase: "the name {string}", args: ["Ann"] };
const greetThem = { phrase: "I greet them", args: [] as string[] };
const shoutThen = { new_step: 'the greeting shouts "HELLO, ANN!"' };
const scenarioOf = (name: string, given: unknown[], when: unknown[], then: unknown[] = [shoutThen]) => ({ name, label: "new", given, when, then });
const proposalOf = (feature: string, ...scenarios: unknown[]) => JSON.stringify({ feature, scenarios });
/** The feature check whose When the red gate recorded as failing before the work. */
const readCheck = scenarioOf("Read the config", [ann], [{ new_step: READ_STEP }]);
const plainCheck = scenarioOf("Shout at Ann", [ann], [greetThem]);
const onDisk = (id: string) => JSON.parse(readFileSync(join(jobsDir, `${id}.json`), "utf-8"));

/** A job waiting for approval of proposal 1, turned into a feature job with the given saved checks and recorded red-gate errors. */
async function featureJob(checks: unknown[], recorded: Array<{ step: string; error: string }>, sendBackUsed: boolean): Promise<string> {
  replies.length = 0;
  replies.push(noQuestions, proposalOf("Greeting", plainCheck), pass);
  const created = (await (await post("/v1/jobs", { project: "tsdemo", request: "read the config" })).json()) as any;
  await waitForApproval(created.id, 1);
  const raw = onDisk(created.id);
  raw.feature = { id: "feat-1", index: 1, total: 1, branch: "featbranch" };
  raw.feature_checks = checks;
  raw.red_gate_given_errors = recorded;
  if (sendBackUsed) {
    // The send-back was used and closed: an earlier proposal was approved after it, so the feature checks are put in by code again.
    const earlier = structuredClone(raw.proposals[0]);
    earlier.decision = { kind: "approved", at: new Date().toISOString() };
    raw.proposals[0].n = 2;
    raw.proposals.unshift(earlier);
    raw.untestable_review_sent_back = { at: new Date().toISOString(), reasons: ["earlier"], feature_checks: checks };
  }
  writeFileSync(join(jobsDir, `${created.id}.json`), JSON.stringify(raw));
  replies.length = 0;
  return created.id;
}
const reject = async (id: string) => expect((await post(`/v1/jobs/${id}/reject`, { note: "Change it." })).status).toBe(200);

describe("M63zzk: a put-in feature check holding a recorded impossible step", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "tsdemo", language: "typescript" });
  }, 480000);

  it("M63zzk-AC1 send-back already used: the job is stuck at once naming the check and the step, with no proposal attempts spent", async () => {
    const id = await featureJob([readCheck], [{ step: READ_STEP, error: READ_ERROR }], true);
    // The reply's own scenarios are valid; it must not be rejected for the put-in step, nor be asked for three times.
    replies.push(proposalOf("Greeting", scenarioOf("Shout at Bob", [ann], [greetThem])), pass, proposalOf("Greeting", scenarioOf("Shout at Bob", [ann], [greetThem])), pass);
    const from = requests.length;
    await reject(id);
    const job = await waitForStuck(id);
    expect(job.stuck.reason).toContain("Read the config");
    expect(job.stuck.reason).toContain(READ_STEP);
    expect(job.stuck.reason).not.toContain("no usable scenario proposal");
    expect(job.stuck.failing_check).toBe("scenario_proposal");
    expect(requests.slice(from).filter(isProposalRequest).length).toBeLessThan(3);
    expect(job.events.filter((e: any) => e.kind === "proposal_rejected").length).toBe(0);
  }, 600000);

  it("M63zzk-AC2 send-back not yet used: it is opened, naming the check and the step, and the rewritten check is offered", async () => {
    const id = await featureJob([readCheck], [{ step: READ_STEP, error: READ_ERROR }], false);
    const rewritten = scenarioOf("Read the config", [ann], [greetThem]);
    replies.push(proposalOf("Greeting rewritten", rewritten), pass);
    const from = requests.length;
    await reject(id);
    const offered = await waitForApproval(id, 2);
    const opened = offered.events.filter((e: any) => e.kind === "checks_sent_back_untestable");
    expect(opened.length).toBe(1);
    expect(opened[0].detail).toContain("Read the config");
    expect(opened[0].detail).toContain(READ_STEP);
    expect(offered.proposals[1].untestable_note).toBeDefined();
    expect(offered.proposals[1].untestable_note.reasons.join(" ")).toContain("Read the config");
    expect(offered.proposals[1].untestable_note.reasons.join(" ")).toContain(READ_STEP);
    expect(requests.slice(from).filter(isProposalRequest).length).toBe(1);
    expect(offered.events.filter((e: any) => e.kind === "proposal_rejected").length).toBe(0);
  }, 600000);

  it("M63zzk-AC2 a model-written scenario holding a recorded impossible When is still rejected, and the message says When", async () => {
    const id = await featureJob([plainCheck], [{ step: READ_STEP, error: READ_ERROR }], false);
    replies.push(
      proposalOf("Greeting", scenarioOf("Read it", [ann], [{ new_step: READ_STEP }])),
      proposalOf("Greeting again", scenarioOf("Read it in a Then", [ann], [greetThem], [{ new_step: "the config is in the project" }])),
      pass
    );
    const from = requests.length;
    await reject(id);
    const offered = await waitForApproval(id, 2);
    const proposalRequests = requests.slice(from).filter(isProposalRequest);
    expect(proposalRequests.length).toBe(2);
    const second = JSON.stringify(proposalRequests[1].messages);
    expect(second).toContain(`The step \\"${READ_STEP}\\" failed before the work in the red gate (${READ_ERROR}). What the job creates cannot be a When; check it in a Then step instead.`);
    expect(second).not.toContain("cannot be a Given");
    expect(offered.events.filter((e: any) => e.kind === "proposal_rejected").length).toBe(1);
    expect(offered.events.some((e: any) => e.kind === "checks_sent_back_untestable")).toBe(false);
  }, 600000);

  it("M63zzk-AC2 a model-written scenario holding a recorded impossible Given is still rejected, and the message says Given", async () => {
    const id = await featureJob([plainCheck], [{ step: FILE_STEP, error: READ_ERROR }], false);
    replies.push(
      proposalOf("Greeting", scenarioOf("File first", [{ new_step: FILE_STEP }], [greetThem])),
      proposalOf("Greeting again", scenarioOf("File in a Then", [ann], [greetThem], [{ new_step: "vite.config.ts is in the project" }])),
      pass
    );
    const from = requests.length;
    await reject(id);
    await waitForApproval(id, 2);
    const proposalRequests = requests.slice(from).filter(isProposalRequest);
    expect(proposalRequests.length).toBe(2);
    expect(JSON.stringify(proposalRequests[1].messages)).toContain(
      `The step \\"${FILE_STEP}\\" failed before the work in the red gate (${READ_ERROR}). What the job creates cannot be a Given; check it in a Then step instead.`
    );
  }, 600000);
});
