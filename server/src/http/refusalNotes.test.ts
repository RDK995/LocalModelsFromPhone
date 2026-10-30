import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { withChangedStep } from "../jobs/jobs";
import { checkFeatureChecks } from "../jobs/featureJobChecks";
import { FeatureStore } from "../jobs/featureStore";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M63x / FR126 (AC124): when a proposal or a checks answer is refused for another reason, the note given to the next attempt names
 * the scenario and the step that was wrong and, where the answer had to match fixed text, quotes that text.
 */

// ---- a job's proposal
{
  const base = mkdtempSync(join(tmpdir(), "step-quoting-prop-"));
  afterAll(() => rmSync(base, { recursive: true, force: true }));
  const replies: string[] = [];
  const requests: any[] = [];
  const fakeOllama = {
    chat: (request: any) => {
      requests.push(JSON.parse(JSON.stringify(request)));
      const content = replies.shift() ?? "{}";
      return (async function* () {
        yield { message: { role: "assistant", content }, done: true };
      })();
    },
  } as unknown as OllamaStateClient;
  const configFile = join(base, "projects.json");
  setValidToken("t");
  const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir: join(base, "worktrees") } });
  afterAll(() => server.stop(true));
  const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
  const post = (path: string, body?: unknown) =>
    fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
  const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });
  async function waitFor(id: string, state: string): Promise<any> {
    const deadline = Date.now() + 10000;
    for (;;) {
      const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
      if (job.state === state) return job;
      if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${state}`);
      await Bun.sleep(5);
    }
  }
  const noQuestions = JSON.stringify({ questions: [] });
  const proposalOf = (given: string, when: string, then: string) =>
    JSON.stringify({ feature: "Greeting", scenarios: [{ name: "Greet", given: [{ new_step: given }], when: [{ new_step: when }], then: [{ new_step: then }] }] });
  const proposalRequests = () => requests.filter((r) => r.format?.properties?.scenarios);
  async function run(project: string, ...scripted: string[]): Promise<any> {
    requests.length = 0;
    replies.length = 0;
    replies.push(noQuestions, ...scripted);
    return (await (await post("/v1/jobs", { project, request: "greet people" })).json()) as any;
  }

  describe("a refused proposal's note names the scenario, the step and the fixed text (M63x, FR126)", () => {
    const project = "notes";
    const sentTo = (n: number): string => proposalRequests()[n]!.messages.map((m: any) => m.content).join("\n");
    it("setup: a ready project", async () => {
      writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
      await createProject(configFile, { name: project, language: "typescript" });
    }, 240000);

    it("M63x-AC4: a library phrase given the wrong number of values: the next request names the scenario, quotes the phrase and states the count", async () => {
      const bad = JSON.stringify({ feature: "Greeting", scenarios: [{ name: "Greet Ann", given: [{ phrase: "the name {string}", args: [] }], when: [{ new_step: "I shout" }], then: [{ new_step: "the greeting is loud" }] }] });
      const good = JSON.stringify({ feature: "Greeting", scenarios: [{ name: "Greet Ann", given: [{ phrase: "the name {string}", args: ["Ann"] }], when: [{ new_step: "I shout" }], then: [{ new_step: "the greeting is loud" }] }] });
      const job = await run(project, bad, good);
      await waitFor(job.id, "waiting_for_you");
      expect(proposalRequests()).toHaveLength(2);
      const note = sentTo(1);
      expect(note).toContain('Scenario "Greet Ann"');
      expect(note).toContain('Given step "the name {string}"');
      expect(note).toContain("takes exactly 1 value, but 0 were given");
    });

    it("M63x-AC4: a new step worded as a library step: the next request names the scenario, quotes the new step and the library step it matched", async () => {
      const bad = JSON.stringify({ feature: "Greeting", scenarios: [{ name: "Greet Bob", given: [{ new_step: 'the name "Bob"' }], when: [{ new_step: "I shout" }], then: [{ new_step: "the greeting is loud" }] }] });
      const good = JSON.stringify({ feature: "Greeting", scenarios: [{ name: "Greet Bob", given: [{ phrase: "the name {string}", args: ["Bob"] }], when: [{ new_step: "I shout" }], then: [{ new_step: "the greeting is loud" }] }] });
      const job = await run(project, bad, good);
      await waitFor(job.id, "waiting_for_you");
      expect(proposalRequests()).toHaveLength(2);
      const note = sentTo(1);
      expect(note).toContain('Scenario "Greet Bob"');
      expect(note).toContain('the new step "the name "Bob""');
      expect(note).toContain('matches the library step "the name {string}"');
    });
  });
}

// ---- the feature checks call

const base = mkdtempSync(join(tmpdir(), "feature-plan-checks-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const REVIEW = FAKE_REVIEW_MODEL;

const q = (n: number) => JSON.stringify({ enough: false, questions: [{ question: `Question ${n}?`, options: [{ label: "Yes", suggested: true }, { label: "No", suggested: false }] }] });
const ENOUGH = JSON.stringify({ enough: true });
const scenario = (name: string, jobNo: number | undefined) => ({
  name,
  ...(jobNo === undefined ? {} : { job: jobNo }),
  label: "new",
  given: [{ phrase: "the visitor {string} arrives", args: ["Ann"] }],
  when: [{ new_step: `the visitor asks for shout ${name}` }],
  then: [{ new_step: `the greeting is shouted ${name}` }],
});
const job = (title: string, builds_on: number[] = []) => ({ title, request: `Do the change called ${title}`, builds_on });
const PLAN = JSON.stringify({ too_big: false, title: "Shout option", jobs: [job("Add shout flag"), job("Use shout flag", [1])], checks: { feature: "stray", scenarios: [] } });
const PLAN2 = JSON.stringify({ too_big: false, title: "Shout option", jobs: [job("Brand new first job"), job("Brand new second job", [1]), job("Brand new third job", [2])] });
const TOO_BIG = JSON.stringify({ too_big: true, reason: "It needs eight jobs", suggested_split: ["Shout in the greeting", "Shout in the farewell"] });
const checksOf = (list: Array<[string, number | undefined]>) => JSON.stringify({ feature: "Shout option", scenarios: list.map(([n, j]) => scenario(n, j)) });
const GOOD = checksOf([["Flag exists", 1], ["Greeting shouts", 2]]);
const GOOD3 = checksOf([["A one", 1], ["A two", 2], ["A three", 3]]);
const NO_CHECK_FOR_2 = checksOf([["Only one", 1]]);
const THREE_FOR_1 = checksOf([["a", 1], ["b", 1], ["c", 1], ["d", 2]]);
const NO_JOB = checksOf([["a", 1], ["b", undefined], ["c", 2]]);
const UNKNOWN_JOB = checksOf([["a", 1], ["b", 9], ["c", 2]]);
const SAME_NAME = checksOf([["a", 1], ["a", 2]]);
const BAD_FORM = JSON.stringify({ feature: "F", scenarios: [{ name: "a", job: 1 }, scenario("b", 2)] });

let replies: string[] = [];
const fake = startFakeOllama({
  installed: [JOB],
  chatReply: () => ({ message: { role: "assistant", content: replies.shift() ?? q(99) } }),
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

const logLines: any[] = [];
const realLog = console.log;
console.log = (...args: unknown[]) => {
  try {
    const v = JSON.parse(String(args[0]));
    if (v?.event === "job_model_call") {
      logLines.push(v);
      return;
    }
  } catch {}
  realLog(...args);
};
afterAll(() => {
  console.log = realLog;
});

const configFile = join(base, "projects.json");
const featuresDir = join(base, "features");
const featureStore = new FeatureStore(featuresDir);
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
    featuresDir,
    worktreesDir: join(base, "wt"),
    loadJobModel: true,
    featureQuestions: true,
    featurePlanning: true,
    jobModel: { ok: true, model: JOB, numCtx: 32768, reviewModel: REVIEW },
  },
});
afterAll(() => server.stop(true));
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });

async function waitFor(id: string, ok: (f: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 20000;
  for (;;) {
    const f = (await (await get(`/v1/features/${id}`)).json()) as any;
    if (ok(f)) return f;
    if (Date.now() > deadline) throw new Error(`feature stayed ${f.state}, wanted ${what}`);
    await Bun.sleep(20);
  }
}
const inState = (id: string, state: string) => waitFor(id, (f) => f.state === state, state);

const chatRequests = () => fake.requests.filter((r) => r.path === "/api/chat");

async function newFeature(script: string[], description = "Add a shout option to the greeting"): Promise<string> {
  replies = [...script];
  replies = [...script];
  const res = await post("/v1/features", { project: "demo", description });
  expect(res.status).toBe(201);
  return ((await res.json()) as any).id;
}
const end = (id: string) => featureStore.update(id, { state: "stopped" });
let folder = "";

const checksCalls = () => chatRequests().filter((r) => String(r.body?.messages?.[0]?.content).includes("writing the feature checks"));
const check = (name: string, job: number, given: object) => ({ name, job, label: "new", given: [given], when: [{ new_step: `the visitor asks for ${name}` }], then: [{ new_step: `the greeting is shouted ${name}` }] });
const answer = (...cs: object[]) => JSON.stringify({ feature: "Shout option", scenarios: cs });

describe("a refused checks answer's note names the scenario, the step and the fixed text (M63x, FR126)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    mkdirSync(join(folder, "features", "steps"), { recursive: true });
    writeFileSync(join(folder, "features", "steps", "greet.steps.ts"), 'import { Given } from "@cucumber/cucumber";\nGiven("the visitor {string} arrives", (n: string) => {});\n');
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63x-AC4: a library phrase with the wrong number of values in a check: the retry names the scenario, quotes the phrase and gives the count", async () => {
    const before = chatRequests().length;
    const id = await newFeature([
      ENOUGH,
      PLAN,
      answer(check("Flag exists", 1, { phrase: "the visitor {string} arrives", args: ["Ann"] }), check("Shouting greeting", 2, { phrase: "the visitor {string} arrives", args: [] })),
      answer(check("Shouting greeting", 2, { phrase: "the visitor {string} arrives", args: ["Ann"] })),
    ]);
    await inState(id, "waiting_for_plan_approval");
    const retry = chatRequests().slice(before)[3]!.body.messages.map((m: any) => m.content).join("\n");
    expect(retry).toContain("The last answer was turned down:");
    expect(retry).toContain('Scenario "Shouting greeting"');
    expect(retry).toContain('Given step "the visitor {string} arrives"');
    expect(retry).toContain("takes exactly 1 value, but 0 were given");
    end(id);
  });

  it("M63x-AC4: a new step worded as a library step in a check: the retry names the scenario, the step and the library step it matched", async () => {
    const before = chatRequests().length;
    const id = await newFeature([
      ENOUGH,
      PLAN,
      answer(check("Flag exists", 1, { phrase: "the visitor {string} arrives", args: ["Ann"] }), check("Shouting greeting", 2, { new_step: 'the visitor "Bea" arrives' })),
      answer(check("Shouting greeting", 2, { phrase: "the visitor {string} arrives", args: ["Bea"] })),
    ]);
    await inState(id, "waiting_for_plan_approval");
    const retry = chatRequests().slice(before)[3]!.body.messages.map((m: any) => m.content).join("\n");
    expect(retry).toContain("The last answer was turned down:");
    expect(retry).toContain('Scenario "Shouting greeting"');
    expect(retry).toContain('the new step "the visitor "Bea" arrives"');
    expect(retry).toContain('matches the library step "the visitor {string} arrives"');
    end(id);
  });
});

describe("a changed own feature check names the approved step (M63x, FR126)", () => {
  const sc = (then: string) => ({ name: "Shout at Ann", label: "new" as const, given: [{ phrase: "the visitor {string} arrives", args: ["Ann"] }], when: [{ new_step: "Ann asks" }], then: [{ new_step: then }] });
  it("M63x-AC4: the note keeps its sentences and quotes the approved step and the proposal's step", () => {
    const check = sc("the greeting is loud");
    const proposal = { feature: "F", scenarios: [sc("the greeting is soft")] };
    const reason = withChangedStep(checkFeatureChecks(proposal, [check]), proposal, [check]);
    expect(reason).toContain('The proposal changes the feature check "Shout at Ann" (steps). Include it word for word, labelled new.');
    expect(reason).toContain('In scenario "Shout at Ann" the approved step is "Then the greeting is loud", but your proposal has "Then the greeting is soft".');
  });
});
