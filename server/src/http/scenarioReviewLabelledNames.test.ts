import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { FeatureStore } from "../jobs/featureStore";
import { createProject } from "../jobs/createProject";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M63zzzzw-T2 (FR219 (1), AC218): the real first proposal and first scenario review reply of run 2026-11-12T17-49-02-346Z-kx2of4, whose reviewer
 * wrote every scenario name with the shown " (new)" label, now meet the FR217 (1) set-aside by the real names. Real routes, a scripted fake Ollama,
 * scenario review on, TypeScript menu job.
 */

const base = mkdtempSync(join(tmpdir(), "scenario-review-labelled-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
const REWRITE = JSON.stringify({ request: "Add a word counter" });
const PLAN = JSON.stringify({ too_big: false, title: "Word count", jobs: [{ title: "Job 1", request: "Do the change number 1", builds_on: [] }] });
const SET_ASIDE = "scenario_review_unanswerable_objection_set_aside";
const GIVEN = "the project folder has a package.json";

/** The put-in feature check of the run (feature_checks of the job record). */
const PUT_IN = {
  name: "countWords function counts words separated by whitespace",
  label: "new",
  given: [{ phrase: GIVEN, args: [] }],
  when: [{ phrase: "I call the function {string} in {string} with {string}", args: ["countWords", "src/word-count.ts", "hello world"] }],
  then: [{ phrase: "the result is {string}", args: ["2"] }],
};
const SINGLE = "countWords function handles a single word with no spaces";
const MULTI = "countWords function handles multiple whitespaces between words";
const checksAnswer = (...scenarios: unknown[]) => JSON.stringify({ feature: "Word count", scenarios: scenarios.map((s) => ({ ...(s as object), job: 1 })) });
const pass = JSON.stringify({ verdict: "pass", reasons: [] });

/** The real first proposal reply and first scenario review reply of the run, word for word. */
const REAL_PROPOSAL =
  "{\n  \"feature\": \"Feature checks\",\n  \"scenarios\": [\n    {\n      \"name\": \"countWords function handles a single word with no spaces\",\n      \"label\": \"new\",\n      \"given\": [\n        {\n          \"phrase\": \"the project folder has a package.json\",\n          \"args\": []\n        }\n      ],\n      \"when\": [\n        {\n          \"phrase\": \"I call the function {string} in {string} with {string}\",\n          \"args\": [\n            \"countWords\",\n            \"src/word-count.ts\",\n            \"hello\"\n          ]\n        }\n      ],\n      \"then\": [\n        {\n          \"phrase\": \"the result is {string}\",\n          \"args\": [\n            \"1\"\n          ]\n        }\n      ]\n    },\n    {\n      \"name\": \"countWords function handles multiple whitespaces between words\",\n      \"label\": \"new\",\n      \"given\": [\n        {\n          \"phrase\": \"the project folder has a package.json\",\n          \"args\": []\n        }\n      ],\n      \"when\": [\n        {\n          \"phrase\": \"I call the function {string} in {string} with {string}\",\n          \"args\": [\n            \"countWords\",\n            \"src/word-count.ts\",\n            \"hello   world\"\n          ]\n        }\n      ],\n      \"then\": [\n        {\n          \"phrase\": \"the result is {string}\",\n          \"args\": [\n            \"2\"\n          ]\n        }\n      ]\n    }\n  ]\n}";
const REAL_REVIEW =
  "{\"verdict\": \"fail\", \"reasons\": [{\"scenario\": \"countWords function counts words separated by whitespace (new)\", \"reason\": \"The Given step 'the project folder has a package.json' is a test of the project structure/tooling rather than the behaviour of the word count function.\"}, {\"scenario\": \"countWords function handles a single word with no spaces (new)\", \"reason\": \"The Given step 'the project folder has a package.json' is a test of the project structure/tooling rather than the behaviour of the word count function.\"}, {\"scenario\": \"countWords function handles multiple whitespaces between words (new)\", \"reason\": \"The Given step 'the project folder has a package.json' is a test of the project structure/tooling rather than the behaviour of the word count function.\"}]}";
const unlabelled = (reply: string): string => reply.split(" (new)\"").join("\"");

let replies: string[] = [];
const fake = startFakeOllama({
  installed: [JOB],
  chatReply: () => ({ message: { role: "assistant", content: replies.shift() ?? "{}" } }),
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
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const generations = new GenerationManager(ollama);
const serverFor = (name: string, checkMenu: boolean) =>
  createServer({
    ollama,
    manager: generations,
    models: new ModelManager(ollama, generations, { pollIntervalMs: 10, maxWaitMs: 5000 }),
    port: 0,
    projects: { configFile },
    jobs: {
      jobsDir: join(base, `jobs-${name}`),
      featuresDir: join(base, `features-${name}`),
      worktreesDir: join(base, `wt-${name}`),
      loadJobModel: true,
      featureQuestions: true,
      featurePlanning: true,
      featureJobs: true,
      featureRewrite: true,
      scenarioReview: true,
      stepDefinitionReview: false,
      queueMode: "run_on_my_word",
      checkMenu,
      jobModel: { ok: true, model: JOB, numCtx: 32768, reviewModel: FAKE_REVIEW_MODEL },
    },
  });
const on = serverFor("on", true);
const off = serverFor("off", false);
const onStore = new FeatureStore(join(base, "features-on"));
const offStore = new FeatureStore(join(base, "features-off"));
afterAll(() => {
  on.stop(true);
  off.stop(true);
});
type Server = ReturnType<typeof createServer>;
const post = (server: Server, path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (server: Server, path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });
async function waitFor(server: Server, path: string, ok: (v: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 60000;
  for (;;) {
    const v = (await (await get(server, path)).json()) as any;
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`stayed ${v.state}/${v.stage} ${v.pause_reason ?? ""}, wanted ${what} ${JSON.stringify(v.events?.slice(-6))}`);
    await Bun.sleep(20);
  }
}
const isProposal = (r: any) => r.body?.format?.properties?.scenarios !== undefined && !String(r.body?.messages?.[0]?.content).includes("You review") && !String(r.body?.messages?.[0]?.content).includes("writing the feature checks");
const isReview = (r: any) => r.path === "/api/chat" && r.body?.format?.properties?.verdict !== undefined;
const textOf = (r: any) => r.body.messages.map((m: any) => m.content).join("\n");
const eventsOf = (job: any, kind: string): any[] => job.events.filter((e: any) => e.kind === kind);

/**
 * A feature of one job whose saved checks are `checks`; the job's replies after the plan is approved are `script`
 * (the proposal, then the review, then whatever follows). Waits until `proposals` proposals are offered.
 */
async function run(server: Server, store: FeatureStore, checks: unknown[], script: string[], proposals = 1): Promise<{ job: any; proposalRequests: any[]; reviewRequests: any[] }> {
  for (const f of store.list()) store.update(f.id, { state: "stopped" });
  replies = [ENOUGH, PLAN, checksAnswer(...checks)];
  const made = await post(server, "/v1/features", { project: "demo", description: "Add a word counter" });
  const featureId = ((await made.json()) as any).id as string;
  await waitFor(server, `/v1/features/${featureId}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  const from = fake.requests.length;
  replies = [REWRITE, NO_QUESTIONS, ...script];
  expect((await post(server, `/v1/features/${featureId}/plan/approve`)).status).toBe(200);
  const f = await waitFor(server, `/v1/features/${featureId}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
  const job = await waitFor(server, `/v1/jobs/${f.jobs[0].id}`, (j) => j.state === "waiting_for_you" && j.proposals.length === proposals, `proposal ${proposals}`);
  store.update(featureId, { state: "stopped" });
  const mine = fake.requests.slice(from);
  return { job, proposalRequests: mine.filter(isProposal), reviewRequests: mine.filter(isReview) };
}
const names = (job: any, n = 0): string[] => (job.proposals[n].proposal.scenarios as any[]).map((s) => s.name);

describe("M63zzzzw FR219 (1): labelled scenario names in a review reason are matched to the real names", () => {
  it("setup: a ready TypeScript project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  const expectSetAside = (job: any, proposalRequests: any[], reviewRequests: any[]) => {
    expect(reviewRequests).toHaveLength(1);
    expect(proposalRequests).toHaveLength(1);
    expect(names(job)).toEqual([PUT_IN.name, SINGLE, MULTI]);
    const events = eventsOf(job, SET_ASIDE);
    expect(events).toHaveLength(1);
    for (const n of [PUT_IN.name, SINGLE, MULTI]) expect(events[0].detail).toContain(`"${n}"`);
    expect(events[0].detail).not.toContain("(new)");
    expect(eventsOf(job, "proposal_rejected")).toHaveLength(0);
    expect(job.state).toBe("waiting_for_you");
    expect(job.proposals[0].review_objection).toBeUndefined();
  };

  it("AC2 (a): the run's real proposal and real review reply (every name ending in (new)) is set aside by the real names", async () => {
    const { job, proposalRequests, reviewRequests } = await run(on, onStore, [PUT_IN], [REAL_PROPOSAL, REAL_REVIEW]);
    expectSetAside(job, proposalRequests, reviewRequests);
  }, 240000);

  it("AC2 (b): the same reply with each name exact gives the same outcome", async () => {
    const exact = unlabelled(REAL_REVIEW);
    expect(exact).not.toContain("(new)");
    const { job, proposalRequests, reviewRequests } = await run(on, onStore, [PUT_IN], [REAL_PROPOSAL, exact]);
    expectSetAside(job, proposalRequests, reviewRequests);
  }, 240000);

  it("AC2 (c): a labelled reason quoting the scenario's When step is still sent back, with the real name in the note", async () => {
    const reason = `The Given step '${GIVEN}' is useless and the step 'I call the function "countWords" in "src/word-count.ts" with "hello"' does not match the name.`;
    const verdict = JSON.stringify({ verdict: "fail", reasons: [{ scenario: `${SINGLE} (new)`, reason }] });
    const { job, proposalRequests } = await run(on, onStore, [PUT_IN], [REAL_PROPOSAL, verdict, REAL_PROPOSAL, pass]);
    expect(eventsOf(job, SET_ASIDE)).toHaveLength(0);
    expect(proposalRequests).toHaveLength(2);
    const second = textOf(proposalRequests[1]);
    expect(second).toContain("Fix every point");
    expect(second).toContain(`- ${SINGLE}: ${reason}`);
    expect(second).not.toContain("(new)");
  }, 240000);
});
