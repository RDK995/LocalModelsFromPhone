import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { FeatureStore } from "../jobs/featureStore";
import { featureChecksOfJob } from "../jobs/featureJobs";
import { createProject } from "../jobs/createProject";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M63zn-T1 / FR139 (AC136): a job-written scenario the scenario review fails with `untestable: true` is removed by code at once, in that
 * review and every later one. Real routes, a scripted fake Ollama, scenario review on.
 */

const base = mkdtempSync(join(tmpdir(), "feature-check-review-send-back-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
const REWRITE = JSON.stringify({ request: "Make greet() able to shout" });
const checkFor = (name: string, step: string) => ({
  name,
  label: "new" as const,
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: step }],
});
const ANN = checkFor("Shout at Ann", 'the loud greeting number 1 reads "HELLO, ANN!"');
const BOB = checkFor("Shout at Bob", 'the loud greeting number 2 reads "HELLO, BOB!"');
const ANN_REWRITTEN = checkFor("Shout loudly at Ann", 'the shouted greeting for Ann reads "HELLO, ANN!"');
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
/** The step definition for the rewritten check (the job's own checks are proved against it), the plan and the code that makes it pass. */
const REWRITTEN_STEPS = JSON.stringify({
  files: [
    {
      path: "features/steps/shouted.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the shouted greeting for Ann reads {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const REWRITTEN_PLAN = JSON.stringify({ tasks: [{ goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout loudly at Ann"] }] });
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const FIX = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const FINISH = JSON.stringify({ action: "finish", summary: "done" });
const planJobs = [
  { title: "Job 1", request: "Do the change number 1", builds_on: [] },
  { title: "Job 2", request: "Do the change number 2", builds_on: [1] },
];
const planReply = JSON.stringify({ too_big: false, title: "Shout option", jobs: planJobs, checks: { feature: "Shout option", scenarios: [ANN, BOB] } });
const checksReply = JSON.stringify({ feature: "Shout option", scenarios: [{ ...ANN, job: 1 }, { ...BOB, job: 2 }] });
const proposalOf = (...scenarios: unknown[]) => JSON.stringify({ feature: "Greeting", scenarios });
const unusable = "{}";
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
const REASON = 'the step "the loud greeting number 1 reads" needs a running server';
const failFor = (scenario: string, untestable = true) => JSON.stringify({ verdict: "fail", reasons: [{ scenario, reason: REASON, ...(untestable ? { untestable: true } : {}) }] });
const OWN = checkFor("Plain hello", "the quiet greeting reads nothing");
let replies: string[] = [];
const requests: any[] = [];
const fake = startFakeOllama({
  installed: [JOB],
  chatReply: (req: any) => {
    requests.push(JSON.parse(JSON.stringify(req)));
    return { message: { role: "assistant", content: replies.shift() ?? "{}" } };
  },
});
afterAll(() => fake.stop());
const client = new OllamaClient(fake.url);
const ollama: OllamaStateClient = {
  chat: (r, s, t) => client.chat(r, s, t),
  tags: () => client.tags(),
  ps: () => client.ps(),
  load: (n, o) => client.load(n, o),
  unload: (n) => client.unload(n),
  show: (n) => client.show(n),
};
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
const featureStore = new FeatureStore(join(base, "features"));
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const generations = new GenerationManager(ollama);
const server = createServer({
  ollama,
  manager: generations,
  models: new ModelManager(ollama, generations, { pollIntervalMs: 10, maxWaitMs: 5000 }),
  port: 0,
  projects: { configFile },
  jobs: {
    jobsDir: join(base, "jobs"),
    featuresDir: join(base, "features"),
    worktreesDir: join(base, "wt"),
    loadJobModel: true,
    featureQuestions: true,
    featurePlanning: true,
    featureJobs: true,
    featureRewrite: true,
    featureChecks: true,
    scenarioReview: true,
    stepDefinitionReview: false,
    queueMode: "start_at_once",
    jobModel: { ok: true, model: JOB, numCtx: 32768, reviewModel: FAKE_REVIEW_MODEL },
  },
});
afterAll(() => server.stop(true));
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });
async function waitFor(path: string, ok: (v: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 120000;
  for (;;) {
    const v = (await (await get(path)).json()) as any;
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`stayed ${v.state}/${v.stage} ${v.pause_reason ?? ""}, wanted ${what} ${JSON.stringify(v.events?.slice(-6))}`);
    await Bun.sleep(20);
  }
}

/** Lets an approved job run out (unscripted replies are "{}", so it ends stuck) so it takes no later test's scripted replies. */
const settle = (jobId: string) => waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "stuck", "stuck");

const isProposalRequest = (r: any) => r.format?.properties?.scenarios !== undefined;
const isScenarioReview = (r: any) => r.format?.properties?.verdict !== undefined;
const textOf = (r: any) => r.messages.map((m: any) => m.content).join("\n");
const stepCalls = (job: any) => job.model_calls.filter((c: any) => c.step === "step_definitions").length;
const SENT_BACK = "A reviewer read your proposal and sent it back";
const REVIEW_TEXT = "so they were sent back to be rewritten. The reviewer's reasons:";

/** A feature of two jobs (checks ANN for job 1, BOB for job 2); job 1 is made and its first proposal is reviewed with `reviews`. */
async function featureJob(afterProposal: string[], waitForProposal: boolean): Promise<{ featureId: string; jobId: string }> {
  for (const f of featureStore.list()) featureStore.update(f.id, { state: "stopped" });
  replies = [ENOUGH, planReply, checksReply];
  const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
  const featureId = ((await made.json()) as any).id as string;
  await waitFor(`/v1/features/${featureId}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  replies = [REWRITE, NO_QUESTIONS, proposalOf(OWN), ...afterProposal];
  requests.length = 0;
  expect((await post(`/v1/features/${featureId}/plan/approve`)).status).toBe(200);
  const f = await waitFor(`/v1/features/${featureId}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
  const jobId = f.jobs[0].id as string;
  if (waitForProposal) await waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you" && j.proposals.length === 1, "proposal 1");
  return { featureId, jobId };
}
const waitProposals = (jobId: string, n: number) =>
  waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you" && j.proposals.length === n, `proposal ${n}`);


const REASON_A = "the step needs a server left running";
const A = checkFor("Server greets", "the development server is started");
const B = checkFor("Quiet hello", "the quiet greeting reads nothing");
const B2 = checkFor("Quiet hello again", "the second quiet greeting reads nothing");
const reasonOf = (scenario: string, reason: string, untestable = false) => ({ scenario, reason, ...(untestable ? { untestable: true } : {}) });
const verdictOf = (...reasons: unknown[]) => JSON.stringify({ verdict: "fail", reasons });
const names = (p: any) => p.proposal.scenarios.map((s: any) => s.name);

async function plainJob(script: string[]): Promise<string> {
  for (const f of featureStore.list()) featureStore.update(f.id, { state: "stopped" });
  requests.length = 0;
  replies = [NO_QUESTIONS, ...script];
  const res = await post("/v1/jobs", { project: "demo", request: "greet people" });
  expect(res.status).toBe(201);
  return ((await res.json()) as any).id as string;
}

describe("M63zn FR139: impossible job-written checks are removed at once", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63zn-AC1: an untestable scenario plus another reason is removed, the rest goes back with the other reason only, and a rewrite that brings it back has it removed again", async () => {
    const id = await plainJob([
      proposalOf(A, B),
      verdictOf(reasonOf("Server greets", REASON_A, true), reasonOf("Quiet hello", "wrong order")),
      proposalOf(A, B2),
      pass,
    ]);
    const offered = await waitProposals(id, 1);
    const proposals = requests.filter(isProposalRequest);
    const reviews = requests.filter(isScenarioReview);
    expect(proposals).toHaveLength(2);
    expect(reviews).toHaveLength(2);
    const second = textOf(proposals[1]);
    expect(second).toContain(SENT_BACK);
    expect(second).toContain("- Quiet hello: wrong order");
    expect(second).not.toContain(`- Server greets: ${REASON_A}\n- Quiet hello`);
    expect(second).toContain("must not be written again");
    expect(second).toContain(`- Server greets: ${REASON_A}`);
    // the rewrite that brought it back was cut before its review
    expect(textOf(reviews[1])).not.toContain("Server greets");
    expect(names(offered.proposals[0])).toEqual(["Quiet hello again"]);
    expect(offered.proposals[0].review_objection).toBeUndefined();
    expect(offered.removed_checks).toEqual([
      { scenario: "Server greets", reason: REASON_A, review: 1 },
      { scenario: "Server greets", reason: REASON_A, review: 2 },
    ]);
    expect(offered.events.filter((e: any) => e.kind === "checks_removed_untestable")).toHaveLength(2);
    expect((await post(`/v1/jobs/${id}/cancel`)).status).toBe(200);
  }, 480000);

  it("M63zn-AC2: when every reason names a removed scenario the rest is offered at once, without the objection, with the plain-words note", async () => {
    const id = await plainJob([proposalOf(A, B), verdictOf(reasonOf("Server greets", REASON_A, true)), proposalOf(B2), pass]);
    const offered = await waitProposals(id, 1);
    expect(requests.filter(isProposalRequest)).toHaveLength(1);
    expect(requests.filter(isScenarioReview)).toHaveLength(1);
    const p = offered.proposals[0];
    expect(names(p)).toEqual(["Quiet hello"]);
    expect(p.review_objection).toBeUndefined();
    expect(p.feature).not.toContain("Server greets");
    expect(p.plain_text.text).not.toContain("development server");
    expect(p.removed_checks_note.removed).toEqual([{ scenario: "Server greets", reason: REASON_A }]);
    expect(p.removed_checks_note.note).toContain("Server greets");
    expect(p.removed_checks_note.note).toContain(REASON_A);
    expect(offered.waiting_for).toBe("approval");
    expect((await post(`/v1/jobs/${id}/cancel`)).status).toBe(200);
  }, 480000);

  it("M63zn-AC2: a removal stays removed after the owner rejects the proposal", async () => {
    const id = await plainJob([proposalOf(A, B), verdictOf(reasonOf("Server greets", REASON_A, true)), proposalOf(A, B2), pass]);
    await waitProposals(id, 1);
    expect((await post(`/v1/jobs/${id}/reject`, { note: "try another" })).status).toBe(200);
    const again = await waitProposals(id, 2);
    expect(names(again.proposals[1])).toEqual(["Quiet hello again"]);
    expect(again.proposals[1].removed_checks_note.removed).toEqual([{ scenario: "Server greets", reason: REASON_A }]);
    expect(again.proposals[1].review_objection).toBeUndefined();
    expect((await post(`/v1/jobs/${id}/cancel`)).status).toBe(200);
  }, 480000);

  it("M63zn-AC4: removing every scenario makes the job stuck with a plain reason naming them, and the job record keeps the removal", async () => {
    const id = await plainJob([proposalOf(A), verdictOf(reasonOf("Server greets", REASON_A, true))]);
    const job = await settle(id);
    expect(job.stuck.reason).toContain("impossible to test");
    expect(job.stuck.reason).toContain("Server greets");
    expect(job.proposals).toHaveLength(0);
    expect(job.removed_checks).toEqual([{ scenario: "Server greets", reason: REASON_A, review: 1 }]);
    expect(requests.filter(isProposalRequest)).toHaveLength(1);
  }, 480000);

  it("M63zn-AC3: a review flagging both a feature check and a job-written scenario removes only the job-written one", async () => {
    const { featureId, jobId } = await featureJob(
      [
        verdictOf(reasonOf("Shout at Ann", REASON, true), reasonOf("Plain hello", "needs a server", true)),
        proposalOf(ANN_REWRITTEN, OWN),
        pass,
      ],
      false
    );
    const offered = await waitProposals(jobId, 1);
    expect(offered.removed_checks.map((r: any) => r.scenario)).toEqual(["Plain hello", "Plain hello"]);
    expect(offered.untestable_review_sent_back.reasons).toEqual([`Shout at Ann: ${REASON}`]);
    expect(offered.feature_checks).toEqual([ANN]);
    expect(names(offered.proposals[0])).toEqual(["Shout loudly at Ann"]);
    expect(offered.proposals[0].removed_checks_note.removed).toEqual([{ scenario: "Plain hello", reason: "needs a server" }]);
    featureStore.update(featureId, { state: "stopped" });
    expect((await post(`/v1/jobs/${jobId}/cancel`)).status).toBe(200);
  }, 480000);
});
