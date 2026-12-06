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
 * M63zzzzzzi-T1 (FR246 (1), (4); AC245): a reviewer objection to a menu interaction scenario (FR172 (5)) or a render-step scenario (FR232 B1)
 * is set aside only in its browser sentences. Any other sentence stays as a live objection, so the review stays failed.
 */

const base = mkdtempSync(join(tmpdir(), "scenario-review-browser-part-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const pick = (phrase: string, ...args: string[]) => ({ phrase, args });
const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
const REWRITE = JSON.stringify({ request: "Build the screen" });
const FIRST = "The scenario tests the UI by opening a component and interacting with it, which requires a browser or a rendered environment, violating rule (7).";
const CONTRADICTION = "Additionally, the Then steps contradict the goal of removing the item by asserting that the item still exists.";
const REASON = `${FIRST} ${CONTRADICTION}`;
const RULE7 = "(7) the page needs a real browser to be proven";

const MENU_NAME = "Removing an item from the list";
const MENU = {
  name: MENU_NAME,
  label: "new" as const,
  given: [pick("the project folder has a package.json")],
  when: [pick("I open the page {string}", "src/index.html"), pick("I type {string} into {string}", "Ada", "input[type=text]"), pick("I click {string}", "button[type=submit]")],
  then: [pick("the element {string} has the text {string}", "#result", "Ada")],
};
const RENDER_NAME = "Basic layout header";
const RENDER = {
  name: RENDER_NAME,
  label: "new" as const,
  given: [pick("the project folder has a package.json")],
  when: [pick("I render the component in {string}", "src/App.tsx")],
  then: [pick("the page has an element {string}", "header")],
};
const OWN = { name: "The readme exists", label: "new" as const, given: [pick("the project folder has a package.json")], when: [pick("I look at the project files")], then: [pick("the file {string} exists", "README.md")] };
const planJobs = [{ title: "Job 1", request: "Build the screen number 1", builds_on: [] }];
const planReplyOf = (...checks: unknown[]) => JSON.stringify({ too_big: false, title: "Screen", jobs: planJobs, checks: { feature: "Screen", scenarios: checks } });
const checksReplyOf = (...checks: unknown[]) => JSON.stringify({ feature: "Screen", scenarios: checks.map((c) => ({ ...(c as object), job: 1 })) });
const proposalOf = (...scenarios: unknown[]) => JSON.stringify({ feature: "Screen", scenarios });
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
const fail = (scenario: string, reason: string, untestable?: boolean) =>
  JSON.stringify({ verdict: "fail", reasons: [{ scenario, reason, ...(untestable ? { untestable: true } : {}) }] });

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
const jobsDir = join(base, "jobs");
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
    jobsDir,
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
    checkMenu: true,
    queueMode: "start_at_once",
    jobModel: { ok: true, model: JOB, numCtx: 32768, reviewModel: FAKE_REVIEW_MODEL },
  },
});
afterAll(() => server.stop(true));
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });
async function waitFor(path: string, ok: (v: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 40000;
  for (;;) {
    const v = (await (await get(path)).json()) as any;
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`stayed ${v.state}/${v.stage} ${v.pause_reason ?? ""}, wanted ${what} ${JSON.stringify(v.events?.slice(-6))}`);
    await Bun.sleep(20);
  }
}
const isProposalRequest = (r: any) => r.format?.properties?.scenarios !== undefined;
const isScenarioReview = (r: any) => r.format?.properties?.verdict !== undefined;
const kinds = (job: any, kind: string) => job.events.filter((e: any) => e.kind === kind);
const waitProposals = (jobId: string, n: number) => waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you" && j.proposals.length === n, `proposal ${n}`);
const reviewEvents = (job: any) => kinds(job, "scenario_review").map((e: any) => e.detail as string);
const text = (r: any) => JSON.stringify(r.messages);

async function featureJob(firstProposal: string, afterProposal: string[]): Promise<{ featureId: string; jobId: string }> {
  for (const f of featureStore.list()) featureStore.update(f.id, { state: "stopped" });
  replies = [ENOUGH, planReplyOf(OWN), checksReplyOf(OWN)];
  const made = await post("/v1/features", { project: "demo", description: "Build the screen" });
  const featureId = ((await made.json()) as any).id as string;
  await waitFor(`/v1/features/${featureId}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  featureStore.update(featureId, { questions: [{ question: "Which UI library?", options: [{ label: "React", suggested: true }], answer: "React", round: 1 }] });
  replies = [REWRITE, NO_QUESTIONS, firstProposal, ...afterProposal];
  requests.length = 0;
  expect((await post(`/v1/features/${featureId}/plan/approve`)).status).toBe(200);
  const f = await waitFor(`/v1/features/${featureId}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
  return { featureId, jobId: f.jobs[0].id as string };
}
async function finish(featureId: string, jobId: string): Promise<void> {
  featureStore.update(featureId, { state: "stopped" });
  expect((await post(`/v1/jobs/${jobId}/cancel`)).status).toBe(200);
}

describe("FR246 (1): only the browser sentences of a reviewer reason are set aside", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  for (const untestable of [true, false]) {
    it(`(a) menu interaction scenario, this run's reason (untestable ${untestable}): the browser part is set aside, the contradiction fails the review and goes back`, async () => {
      for (const f of featureStore.list()) featureStore.update(f.id, { state: "stopped" });
      replies = [NO_QUESTIONS, proposalOf(MENU), fail(MENU_NAME, REASON, untestable), proposalOf(MENU), pass];
      requests.length = 0;
      const res = await post("/v1/jobs", { project: "demo", request: "add a list with delete" });
      const id = ((await res.json()) as any).id as string;
      const shown = await waitProposals(id, 1);
      const aside = kinds(shown, "scenario_review_browser_objection_set_aside");
      expect(aside).toHaveLength(1);
      expect(aside[0].detail).toContain(MENU_NAME);
      expect(aside[0].detail).toContain("violating rule (7)");
      expect(aside[0].detail).not.toContain("Additionally");
      const reviews = reviewEvents(shown);
      expect(reviews[0]).toContain("failed");
      expect(reviews[1]).toContain("passed");
      expect(shown.removed_checks ?? []).toEqual([]);
      expect(requests.filter(isProposalRequest)).toHaveLength(2);
      expect(requests.filter(isScenarioReview)).toHaveLength(2);
      // The proposer is sent back with exactly one live reason: the contradiction sentence, without the set-aside browser sentence.
      const sentBack = text(requests.filter(isProposalRequest)[1]);
      expect(sentBack).toContain(`- ${MENU_NAME}: ${CONTRADICTION}`);
      expect(sentBack).not.toContain("violating rule (7)");
      expect(sentBack.split(`- ${MENU_NAME}:`)).toHaveLength(2);
    }, 480000);
  }

  it("(b) the first render job, the job's own render-step scenario: the browser part is set aside, the contradiction goes back", async () => {
    const { featureId, jobId } = await featureJob(proposalOf(RENDER, OWN), [fail(RENDER_NAME, REASON, true), proposalOf(RENDER, OWN), pass]);
    const offered = await waitProposals(jobId, 1);
    const aside = kinds(offered, "scenario_review_render_objection_set_aside");
    expect(aside).toHaveLength(1);
    expect(aside[0].detail).toContain(RENDER_NAME);
    expect(aside[0].detail).not.toContain("Additionally");
    const reviews = reviewEvents(offered);
    expect(reviews[0]).toContain("failed");
        const sentBack = text(requests.filter(isProposalRequest)[1]);
    expect(sentBack).toContain(`- ${RENDER_NAME}: ${CONTRADICTION}`);
    expect(sentBack).not.toContain("violating rule (7)");
    expect(sentBack.split(`- ${RENDER_NAME}:`)).toHaveLength(2);
    expect(requests.filter(isProposalRequest)).toHaveLength(2);
    expect(requests.filter(isScenarioReview)).toHaveLength(2);
    expect(kinds(offered, "checks_sent_back_untestable")).toHaveLength(0);
    await finish(featureId, jobId);
  }, 480000);

  it("(c) a browser-only reason is still set aside whole and the review passes", async () => {
    for (const f of featureStore.list()) featureStore.update(f.id, { state: "stopped" });
    replies = [NO_QUESTIONS, proposalOf(MENU), fail(MENU_NAME, RULE7)];
    requests.length = 0;
    const res = await post("/v1/jobs", { project: "demo", request: "add a list" });
    const id = ((await res.json()) as any).id as string;
    const shown = await waitProposals(id, 1);
    const aside = kinds(shown, "scenario_review_browser_objection_set_aside");
    expect(aside).toHaveLength(1);
    expect(aside[0].detail).toContain(`"${MENU_NAME}": ${RULE7}`);
    expect(requests.filter(isScenarioReview)).toHaveLength(1);
    expect(shown.proposals[0].review_objection).toBeUndefined();
  }, 480000);
});
