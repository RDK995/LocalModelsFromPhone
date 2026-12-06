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
 * M63zzzzzt-T1 (FR236 (1), (3), AC235): a "needs a browser" review objection to a put-in feature check made only of menu steps that open, type or click
 * is set aside by code, as it is for the job's own scenarios (FR172 (5)). A file-only feature check keeps today's path.
 * Real routes, a scripted fake Ollama, scenario review on.
 */

const base = mkdtempSync(join(tmpdir(), "scenario-review-fc-interaction-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
const REWRITE = JSON.stringify({ request: "Add a word counter" });
const PLAN = JSON.stringify({ too_big: false, title: "Word count", jobs: [{ title: "Job 1", request: "Do the change number 1", builds_on: [] }] });
const GIVEN = "the project folder has a package.json";
const SET_ASIDE = "scenario_review_browser_objection_set_aside";

const menuCheck = (name: string, path: string) => ({
  name,
  label: "new",
  given: [{ phrase: GIVEN, args: [] }],
  when: [{ phrase: "I look at the project files", args: [] }],
  then: [{ phrase: "the file {string} exists", args: [path] }],
});
const BASIC = "Counting words in a basic string";
const IRREGULAR = "Counting words with irregular whitespace";
const TABS = "Counting words with tabs and multiple spaces";
const CHECK_A = menuCheck(BASIC, "src/countWords.ts");
const CHECK_B = menuCheck(IRREGULAR, "src/irregular.ts");
const OWN = menuCheck(TABS, "src/tabs.ts");
const proposalOf = (...scenarios: unknown[]) => JSON.stringify({ feature: "Word count", scenarios });
const checksAnswer = (...scenarios: unknown[]) => JSON.stringify({ feature: "Word count", scenarios: scenarios.map((s) => ({ ...(s as object), job: 1 })) });
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
const reasonsOf = (...reasons: Array<{ scenario: string; reason: string; untestable?: boolean }>) => JSON.stringify({ verdict: "fail", reasons });

/** The real reviewer reply of run 2026-11-12T14-26-47-866Z-smr8pj, word for word. */
const REAL_VERDICT =
  "{\"verdict\": \"fail\", \"reasons\": [{\"scenario\": \"Counting words in a basic string\", \"reason\": \"The Given step 'the project folder has a package.json' is irrelevant to the behaviour of counting words and does not provide a necessary precondition for the function call.\"}, {\"scenario\": \"Counting words with irregular whitespace\", \"reason\": \"The Given step 'the project folder has a package.json' is irrelevant to the behaviour of counting words and does not provide a necessary precondition for the function call.\"}, {\"scenario\": \"Counting words with tabs and multiple spaces\", \"reason\": \"The Given step 'the project folder has a package.json' is irrelevant to the behaviour of counting words and does not provide a necessary precondition for the function call.\"}]}";
const GIVEN_REASON = `The Given step '${GIVEN}' is irrelevant to the behaviour of counting words.`;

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

const SUBMIT = "job 3: check submit button success message";
const submitCheck = {
  name: SUBMIT,
  label: "new",
  given: [{ phrase: GIVEN, args: [] }],
  when: [
    { phrase: "I open the component in {string}", args: ["src/App.tsx"] },
    { phrase: "I click the button with the text {string}", args: ["Submit"] },
  ],
  then: [{ phrase: "the page contains the text {string}", args: ["success message"] }],
};
/** The reviewer's real objection in run 2026-11-15T10-36-12-123Z-j390un job 3. */
const BROWSER = "The scenario requires a browser to be opened and driven to click a button and verify text on a page, which is forbidden.";

describe("M63zzzzzt FR236 (1), (3): a browser objection to a put-in interaction feature check is set aside", () => {
  it("setup: a ready TypeScript project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("(a) replay of job 3 of run j390un: the untestable browser objection is set aside, no send-back, the check is kept", async () => {
    const verdict = reasonsOf({ scenario: SUBMIT, reason: BROWSER, untestable: true });
    const { job, proposalRequests, reviewRequests } = await run(on, onStore, [submitCheck], [proposalOf(OWN), verdict]);
    expect(reviewRequests).toHaveLength(1);
    expect(proposalRequests).toHaveLength(1);
    const events = eventsOf(job, SET_ASIDE);
    expect(events).toHaveLength(1);
    expect(events[0].detail).toContain(`"${SUBMIT}"`);
    expect(eventsOf(job, "checks_sent_back_untestable")).toHaveLength(0);
    expect(names(job)).toContain(SUBMIT);
    expect(job.proposals[0].review_objection).toBeUndefined();
  }, 240000);

  it("(b) a file-only put-in feature check with the same objection keeps today's path: FR130 send-back, no browser set-aside", async () => {
    const rewritten = menuCheck(BASIC, "src/countWords2.ts");
    const verdict = reasonsOf({ scenario: BASIC, reason: BROWSER, untestable: true });
    const { job } = await run(on, onStore, [CHECK_A], [proposalOf(OWN), verdict, proposalOf(rewritten, OWN), pass]);
    expect(eventsOf(job, "checks_sent_back_untestable")).toHaveLength(1);
    expect(eventsOf(job, SET_ASIDE)).toHaveLength(0);
  }, 240000);
});
