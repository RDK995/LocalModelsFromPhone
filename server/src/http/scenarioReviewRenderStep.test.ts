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
import { TYPESCRIPT_MENU } from "../jobs/checkMenu";
import { handoffAnswersNameUiFramework, holdsRenderStep, isRenderStepScenario, namesUiFramework } from "../jobs/interactionDeps";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M63zzzzzp-T3 (FR232 B1, B2; AC231): in the first screen-building job of a feature built with a named UI framework, a "needs a browser"
 * objection to a render-step menu scenario is set aside, and a send-back rewrite that drops every render-step check gets the first sent-back
 * render-step check put back. Real routes, a scripted fake Ollama, scenario review on, the check menu on.
 */

const base = mkdtempSync(join(tmpdir(), "scenario-review-render-step-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const pick = (phrase: string, ...args: string[]) => ({ phrase, args });
const menuPhrases = new Set(TYPESCRIPT_MENU.map((e) => e.phrase));

describe("FR232 helpers", () => {
  const render = { name: "r", given: [pick("the project folder has a package.json")], when: [pick("I render the component in {string}", "src/App.tsx")], then: [pick("the page has an element {string}", "header")] };
  const named = { ...render, when: [pick("I render the component {string} in {string}", "App", "src/App.tsx")] };
  const file = { name: "f", given: [pick("the project folder has a package.json")], when: [pick("I look at the project files")], then: [pick("the file {string} exists", "package.json")] };
  it("isRenderStepScenario: both render phrases, menu steps only", () => {
    expect(isRenderStepScenario(render, menuPhrases)).toBe(true);
    expect(isRenderStepScenario(named, menuPhrases)).toBe(true);
    expect(isRenderStepScenario(file, menuPhrases)).toBe(false);
    expect(isRenderStepScenario({ ...render, then: [{ new_step: "the page looks fine" }] }, menuPhrases)).toBe(false);
    expect(isRenderStepScenario({ ...render, then: [pick("a library step")] }, menuPhrases)).toBe(false);
  });
  it("holdsRenderStep", () => {
    expect(holdsRenderStep([file, render])).toBe(true);
    expect(holdsRenderStep([file])).toBe(false);
  });
  it("namesUiFramework: whole word, any case", () => {
    for (const t of ["React", "we use react.", "Vue 3", "preact", "SVELTE", "Solid", "angular app"]) expect(namesUiFramework(t)).toBe(true);
    for (const t of ["Reactive", "reaction", "Revue", "plain html", "solidity"]) expect(namesUiFramework(t)).toBe(false);
  });
  it("handoffAnswersNameUiFramework: only the owner's answers count", () => {
    expect(handoffAnswersNameUiFramework("Feature description:\nA page\n\nQ: Which library?\nA: React\n\nApproved job list:\n1. x - next")).toBe(true);
    expect(handoffAnswersNameUiFramework("Feature description:\nA React page\n\nQ: Which library?\nA: None\n\nApproved job list:\n1. x - next")).toBe(false);
    expect(handoffAnswersNameUiFramework("Feature description:\nA page\nNo questions were asked.\n\nApproved job list:\n1. React - next")).toBe(false);
  });
});

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
const REWRITE = JSON.stringify({ request: "Build the screen" });
const FILE_STEPS = (name: string, path: string) => ({
  name,
  label: "new" as const,
  given: [pick("the project folder has a package.json")],
  when: [pick("I look at the project files")],
  then: [pick("the file {string} exists", path)],
});
const RENDER_NAME = "Basic layout header";
const RENDER = {
  name: RENDER_NAME,
  label: "new" as const,
  given: [pick("the project folder has a package.json")],
  when: [pick("I render the component in {string}", "src/App.tsx")],
  then: [pick("the page has an element {string}", "header")],
};
const OTHER = FILE_STEPS("The app file exists", "src/App.tsx");
const OTHER_REWRITTEN = FILE_STEPS("The app file is there", "src/App.tsx");
const RENDER_AS_FILE = FILE_STEPS(RENDER_NAME, "src/App.tsx");
const OWN = FILE_STEPS("The readme exists", "README.md");
const planJobs = [{ title: "Job 1", request: "Build the screen number 1", builds_on: [] }];
const planReplyOf = (...checks: unknown[]) => JSON.stringify({ too_big: false, title: "Screen", jobs: planJobs, checks: { feature: "Screen", scenarios: checks } });
const checksReplyOf = (...checks: unknown[]) => JSON.stringify({ feature: "Screen", scenarios: checks.map((c) => ({ ...(c as object), job: 1 })) });
const proposalOf = (...scenarios: unknown[]) => JSON.stringify({ feature: "Screen", scenarios });
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
const RULE7 = "(7) the page needs a real browser to be proven";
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
const SET_ASIDE = "scenario_review_render_objection_set_aside";
const KEPT = "render_check_kept";
const SENT_BACK = "checks_sent_back_untestable";
const waitProposals = (jobId: string, n: number) => waitFor(`/v1/jobs/${jobId}`, (j) => j.state === "waiting_for_you" && j.proposals.length === n, `proposal ${n}`);

/** A seeded record of an earlier job (index 0) of the feature whose checks hold a render step: the feature's job 1 is then not the first screen job. */
function seedEarlierRenderJob(featureId: string): void {
  const at = new Date().toISOString();
  const record = { id: "earlier-render-job", project: "demo", request: "x", state: "thrown_away", waiting_for: null, created_at: at, updated_at: at, questions: [], answers: [], proposals: [], approved_scenarios: null, feature: { id: featureId, index: 0, total: 2, branch: "x" }, feature_checks: [RENDER], model_calls: [], events: [] };
  writeFileSync(join(jobsDir, "earlier-render-job.json"), JSON.stringify(record));
}

/** A feature with one job-1 check set; the owner's answer is `answer` (none when undefined). Job 1 is made with the scripted `afterProposal` replies. */
async function featureJob(opts: { checks: unknown[]; answer?: string; earlierRender?: boolean }, afterProposal: string[]): Promise<{ featureId: string; jobId: string }> {
  for (const f of featureStore.list()) featureStore.update(f.id, { state: "stopped" });
  replies = [ENOUGH, planReplyOf(...opts.checks), checksReplyOf(...opts.checks)];
  const made = await post("/v1/features", { project: "demo", description: "Build the screen" });
  const featureId = ((await made.json()) as any).id as string;
  await waitFor(`/v1/features/${featureId}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  if (opts.answer !== undefined) featureStore.update(featureId, { questions: [{ question: "Which UI library?", options: [{ label: opts.answer, suggested: true }], answer: opts.answer, round: 1 }] });
  if (opts.earlierRender) seedEarlierRenderJob(featureId);
  replies = [REWRITE, NO_QUESTIONS, proposalOf(OWN), ...afterProposal];
  requests.length = 0;
  expect((await post(`/v1/features/${featureId}/plan/approve`)).status).toBe(200);
  const f = await waitFor(`/v1/features/${featureId}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
  return { featureId, jobId: f.jobs[0].id as string };
}
async function finish(featureId: string, jobId: string): Promise<void> {
  featureStore.update(featureId, { state: "stopped" });
  expect((await post(`/v1/jobs/${jobId}/cancel`)).status).toBe(200);
}

describe("FR232 (B1, B2): a render-step check in the first screen job of a feature with a UI framework answer", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("B1: an untestable objection to the render-step feature check is set aside (one event, no send-back)", async () => {
    const { featureId, jobId } = await featureJob({ checks: [RENDER], answer: "React" }, [fail(RENDER_NAME, "needs a browser", true)]);
    const offered = await waitProposals(jobId, 1);
    expect(requests.filter(isScenarioReview)).toHaveLength(1);
    expect(kinds(offered, SET_ASIDE)).toHaveLength(1);
    expect(kinds(offered, SET_ASIDE)[0].detail).toContain(RENDER_NAME);
    expect(kinds(offered, SENT_BACK)).toHaveLength(0);
    expect(offered.untestable_review_sent_back).toBeUndefined();
    expect(offered.proposals[0].review_objection).toBeUndefined();
    expect(offered.proposals[0].proposal.scenarios.map((s: any) => s.name)).toEqual([RENDER_NAME, OWN.name]);
    await finish(featureId, jobId);
  }, 480000);

  it("B1: a reason citing only rule (7), without the untestable flag, is set aside too", async () => {
    const { featureId, jobId } = await featureJob({ checks: [RENDER], answer: "We will use Vue" }, [fail(RENDER_NAME, RULE7)]);
    const offered = await waitProposals(jobId, 1);
    expect(requests.filter(isScenarioReview)).toHaveLength(1);
    expect(kinds(offered, SET_ASIDE)).toHaveLength(1);
    expect(kinds(offered, SET_ASIDE)[0].detail).toContain(RULE7);
    expect(kinds(offered, SENT_BACK)).toHaveLength(0);
    await finish(featureId, jobId);
  }, 480000);

  it("B2: a send-back rewrite with no render step gets the first sent-back render check put back (one event)", async () => {
    const { featureId, jobId } = await featureJob({ checks: [RENDER, OTHER], answer: "React" }, [
      fail(OTHER.name, "needs a running server", true),
      proposalOf(RENDER_AS_FILE, OTHER_REWRITTEN, OWN),
      pass,
    ]);
    const offered = await waitProposals(jobId, 1);
    expect(kinds(offered, SENT_BACK)).toHaveLength(1);
    expect(kinds(offered, SET_ASIDE)).toHaveLength(0);
    expect(offered.untestable_review_sent_back.feature_checks.map((c: any) => c.name)).toEqual([RENDER_NAME, OTHER.name]);
    const names = offered.proposals[0].proposal.scenarios.map((s: any) => s.name);
    expect(names).toEqual([RENDER_NAME, OTHER_REWRITTEN.name, OWN.name]);
    expect(offered.proposals[0].proposal.scenarios[0].when).toEqual(RENDER.when);
    const kept = kinds(offered, KEPT);
    expect(kept).toHaveLength(1);
    expect(kept[0].detail).toContain(RENDER_NAME);
    await finish(featureId, jobId);
  }, 480000);

  it("B2: a rewrite that already holds a render step is left alone (no event)", async () => {
    const { featureId, jobId } = await featureJob({ checks: [RENDER, OTHER], answer: "React" }, [
      fail(OTHER.name, "needs a running server", true),
      proposalOf(RENDER, OTHER_REWRITTEN, OWN),
      pass,
    ]);
    const offered = await waitProposals(jobId, 1);
    expect(kinds(offered, KEPT)).toHaveLength(0);
    expect(offered.proposals[0].proposal.scenarios.map((s: any) => s.name)).toEqual([RENDER_NAME, OTHER_REWRITTEN.name, OWN.name]);
    await finish(featureId, jobId);
  }, 480000);

  it("today's path: a feature with no framework answer sends the render check back, with no new event", async () => {
    const { featureId, jobId } = await featureJob({ checks: [RENDER], answer: "Plain HTML" }, [fail(RENDER_NAME, "needs a browser", true), proposalOf(RENDER_AS_FILE, OWN), pass]);
    const offered = await waitProposals(jobId, 1);
    expect(kinds(offered, SENT_BACK)).toHaveLength(1);
    expect(kinds(offered, SET_ASIDE)).toHaveLength(0);
    expect(kinds(offered, KEPT)).toHaveLength(0);
    await finish(featureId, jobId);
  }, 480000);

  it("today's path: a feature with no answers at all", async () => {
    const { featureId, jobId } = await featureJob({ checks: [RENDER] }, [fail(RENDER_NAME, "needs a browser", true), proposalOf(RENDER_AS_FILE, OWN), pass]);
    const offered = await waitProposals(jobId, 1);
    expect(kinds(offered, SENT_BACK)).toHaveLength(1);
    expect(kinds(offered, SET_ASIDE)).toHaveLength(0);
    expect(kinds(offered, KEPT)).toHaveLength(0);
    await finish(featureId, jobId);
  }, 480000);

  it("today's path: a later feature job (an earlier job of the feature already has a render check)", async () => {
    const { featureId, jobId } = await featureJob({ checks: [RENDER], answer: "React", earlierRender: true }, [fail(RENDER_NAME, "needs a browser", true), proposalOf(RENDER_AS_FILE, OWN), pass]);
    const offered = await waitProposals(jobId, 1);
    expect(kinds(offered, SENT_BACK)).toHaveLength(1);
    expect(kinds(offered, SET_ASIDE)).toHaveLength(0);
    expect(kinds(offered, KEPT)).toHaveLength(0);
    expect(offered.proposals[0].proposal.scenarios.map((s: any) => s.name)).toEqual([RENDER_NAME, OWN.name]);
    expect(offered.proposals[0].proposal.scenarios[0].when).toEqual(RENDER_AS_FILE.when);
    await finish(featureId, jobId);
  }, 480000);

  it("today's path: a single job's own render-step scenario with an untestable objection is removed as before", async () => {
    for (const f of featureStore.list()) featureStore.update(f.id, { state: "stopped" });
    replies = [NO_QUESTIONS, proposalOf(RENDER, OWN), fail(RENDER_NAME, "needs a browser", true)];
    const res = await post("/v1/jobs", { project: "demo", request: "build a React screen" });
    const id = ((await res.json()) as any).id as string;
    const shown = await waitProposals(id, 1);
    expect(shown.removed_checks.map((r: any) => r.scenario)).toEqual([RENDER_NAME]);
    expect(kinds(shown, SET_ASIDE)).toHaveLength(0);
    expect(kinds(shown, KEPT)).toHaveLength(0);
  }, 480000);
});
