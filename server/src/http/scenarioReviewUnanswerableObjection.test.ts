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
import { TYPESCRIPT_MENU, type MenuEntry } from "../jobs/checkMenu";
import { unanswerableObjections } from "../jobs/jobs";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M63zzzzu-T2 (FR217 (1), AC216): on a menu job a scenario review objection that no rewrite can answer is set aside by code:
 * (a) one naming a put-in feature check that is not marked untestable, (b) one against an own scenario whose only given step is the menu's
 * only Given phrase, that blames that Given and quotes none of the scenario's When or Then steps. Anything else is sent back as before.
 * Real routes, a scripted fake Ollama, scenario review on.
 */

const base = mkdtempSync(join(tmpdir(), "scenario-review-unanswerable-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
const REWRITE = JSON.stringify({ request: "Add a word counter" });
const PLAN = JSON.stringify({ too_big: false, title: "Word count", jobs: [{ title: "Job 1", request: "Do the change number 1", builds_on: [] }] });
const GIVEN = "the project folder has a package.json";
const SET_ASIDE = "scenario_review_unanswerable_objection_set_aside";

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

describe("M63zzzzu FR217 (1): a review objection no rewrite can answer is set aside on a menu job", () => {
  it("setup: a ready TypeScript project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("AC1: the real verdict of the stuck run (three scenarios blamed for the Given) passes the review with one event naming all three", async () => {
    const { job, proposalRequests, reviewRequests } = await run(on, onStore, [CHECK_A, CHECK_B], [proposalOf(OWN), REAL_VERDICT]);
    expect(reviewRequests).toHaveLength(1);
    expect(proposalRequests).toHaveLength(1);
    expect(names(job)).toEqual([BASIC, IRREGULAR, TABS]);
    const events = eventsOf(job, SET_ASIDE);
    expect(events).toHaveLength(1);
    for (const n of [BASIC, IRREGULAR, TABS]) expect(events[0].detail).toContain(`"${n}"`);
    expect(job.state).toBe("waiting_for_you");
    expect(job.proposals[0].review_objection).toBeUndefined();
  }, 240000);

  it("AC2 (1): a put-in feature check marked untestable still goes to FR130's send-back, with no set-aside event", async () => {
    const rewritten = menuCheck(BASIC, "src/countWords2.ts");
    const verdict = reasonsOf({ scenario: BASIC, reason: "no test can prove it", untestable: true });
    const { job } = await run(on, onStore, [CHECK_A, CHECK_B], [proposalOf(OWN), verdict, proposalOf(rewritten, CHECK_B, OWN), pass]);
    expect(eventsOf(job, "checks_sent_back_untestable")).toHaveLength(1);
    expect(eventsOf(job, SET_ASIDE)).toHaveLength(0);
  }, 240000);

  it("AC2 (2): an own-scenario reason that blames the Given but also quotes its When step is sent back", async () => {
    const reason = `The Given step '${GIVEN}' is useless and the step 'I look at the project files' does not match the name.`;
    const { job, proposalRequests } = await run(on, onStore, [CHECK_A], [proposalOf(OWN), reasonsOf({ scenario: TABS, reason }), proposalOf(OWN), pass]);
    expect(proposalRequests).toHaveLength(2);
    expect(textOf(proposalRequests[1])).toContain("Fix every point");
    expect(eventsOf(job, SET_ASIDE)).toHaveLength(0);
  }, 240000);

  it("AC2 (2b): the same when it quotes a Then step", async () => {
    const reason = `The Given step '${GIVEN}' is useless; the step "the file "src/tabs.ts" exists" is vague.`;
    const { job, proposalRequests } = await run(on, onStore, [CHECK_A], [proposalOf(OWN), reasonsOf({ scenario: TABS, reason }), proposalOf(OWN), pass]);
    expect(proposalRequests).toHaveLength(2);
    expect(textOf(proposalRequests[1])).toContain("Fix every point");
    expect(eventsOf(job, SET_ASIDE)).toHaveLength(0);
  }, 240000);

  it("AC2 (3): an own-scenario reason that does not mention the Given is sent back", async () => {
    const { job, proposalRequests } = await run(on, onStore, [CHECK_A], [proposalOf(OWN), reasonsOf({ scenario: TABS, reason: "(3) the steps are in the wrong order" }), proposalOf(OWN), pass]);
    expect(proposalRequests).toHaveLength(2);
    expect(textOf(proposalRequests[1])).toContain("Fix every point");
    expect(eventsOf(job, SET_ASIDE)).toHaveLength(0);
  }, 240000);

  it("AC2 (4): an own scenario whose given holds two steps (a library Given is added) is sent back", async () => {
    const two = { ...OWN, given: [{ phrase: GIVEN, args: [] }, { phrase: "the name {string}", args: ["Ann"] }] };
    const { job, proposalRequests } = await run(on, onStore, [CHECK_A], [proposalOf(two), reasonsOf({ scenario: TABS, reason: GIVEN_REASON }), proposalOf(two), pass]);
    expect(proposalRequests).toHaveLength(2);
    expect(textOf(proposalRequests[1])).toContain("Fix every point");
    expect(eventsOf(job, SET_ASIDE)).toHaveLength(0);
  }, 240000);

  it("AC2 (5): neither shipped menu has a second Given phrase, so the rule is checked on the helper with a two-Given menu", () => {
    const twoGivens: MenuEntry[] = [...TYPESCRIPT_MENU, { keyword: "Given", phrase: "the project folder has a tsconfig.json", meaning: "m", example: "e", blanks: [] }];
    const proposal = { feature: "F", scenarios: [OWN] } as any;
    const reason = { scenario: TABS, reason: GIVEN_REASON };
    expect(unanswerableObjections([reason], proposal, TYPESCRIPT_MENU, new Set())).toEqual([reason]);
    expect(unanswerableObjections([reason], proposal, twoGivens, new Set())).toEqual([]);
  });

  it("AC2 (6): a verdict mixing a set-aside reason and a kept one: the event names only the first, the send-back note holds only the second", async () => {
    const kept = "(3) the steps are in the wrong order";
    const verdict = reasonsOf({ scenario: BASIC, reason: GIVEN_REASON }, { scenario: TABS, reason: kept });
    const { job, proposalRequests } = await run(on, onStore, [CHECK_A], [proposalOf(OWN), verdict, proposalOf(OWN), pass]);
    const events = eventsOf(job, SET_ASIDE);
    expect(events).toHaveLength(1);
    expect(events[0].detail).toContain(`"${BASIC}"`);
    expect(events[0].detail).not.toContain(kept);
    expect(proposalRequests).toHaveLength(2);
    const second = textOf(proposalRequests[1]);
    expect(second).toContain("Fix every point");
    expect(second).toContain(`- ${TABS}: ${kept}`);
    expect(second).not.toContain(`- ${BASIC}:`);
  }, 240000);

  it("AC2 (7): with the menu off the same kind of verdict is sent back as today, with no set-aside event", async () => {
    const ann = { name: BASIC, label: "new", given: [{ phrase: "the name {string}", args: ["Ann"] }], when: [{ phrase: "I greet them", args: [] }], then: [{ new_step: "the count reads 1" }] };
    const own = { ...ann, name: TABS, then: [{ new_step: "the count reads 2" }] };
    const verdict = reasonsOf({ scenario: BASIC, reason: GIVEN_REASON });
    const { job, proposalRequests } = await run(off, offStore, [ann], [proposalOf(own), verdict, proposalOf(own), pass]);
    expect(proposalRequests).toHaveLength(2);
    expect(textOf(proposalRequests[1])).toContain("Fix every point");
    expect(eventsOf(job, SET_ASIDE)).toHaveLength(0);
  }, 240000);
});
