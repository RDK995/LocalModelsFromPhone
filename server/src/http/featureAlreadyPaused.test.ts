import { describe, it, expect, afterAll, beforeAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M63o / FR116 *Already paused*: features saved before FR116 as paused with only a pause reason (shaped like feature 4327e359: paused on the
 * checks form, no plan, no fix-up record, no choices) are served with the choices for the step the reason names, and each choice works over
 * HTTP. The records are written into the temporary features directory before the routes are built (a restart).
 */

const base = mkdtempSync(join(tmpdir(), "feature-already-paused-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const scenario = (name: string, jobNo: number) => ({
  name,
  job: jobNo,
  label: "new",
  given: [{ phrase: "the visitor {string} arrives", args: ["Ann"] }],
  when: [{ new_step: `the visitor asks for shout ${name}` }],
  then: [{ new_step: `the greeting is shouted ${name}` }],
});
const job = (title: string, builds_on: number[] = []) => ({ title, request: `Do the change called ${title}`, builds_on });
const JOBS4 = [job("Job one"), job("Job two", [1]), job("Job three", [2]), job("Job four", [3])];
const checksOf = (list: Array<[string, number]>) => JSON.stringify({ feature: "Shout option", scenarios: list.map(([n, j]) => scenario(n, j)) });
/** Valid checks for jobs 1, 2 and 4; none for job 3. */
const MISSING3 = { feature: "Shout option", scenarios: [scenario("A one", 1), scenario("A two", 2), scenario("A four", 4)] };
const FIX3 = checksOf([["A three", 3]]);
const REASON = "The feature model's checks did not fit the expected form 3 times: job 3 has no feature check.";
const T0 = "2026-10-01T10:00:00.000Z";

const legacy = (id: string, extra: Record<string, unknown>) => ({
  id,
  project: "demo",
  language: "typescript",
  title: "Shout option",
  description: "Add a shout option to the greeting",
  questions: [{ question: "Loud?", options: [{ label: "Yes", suggested: true }, { label: "No", suggested: false }], answer: "Yes", round: 1 }],
  model_calls: [],
  state: "paused",
  created_at: T0,
  updated_at: T0,
  ...extra,
});
const checksPause = (id: string, minute: number) =>
  legacy(id, {
    created_at: `2026-10-01T10:0${minute}:00.000Z`,
    checks_proposals: [1, 2, 3].map((attempt) => ({ at: T0, attempt, jobs: JOBS4, answer: MISSING3, accepted: false, detail: "job 3 has no feature check" })),
    pause_reason: REASON,
  });

const ID = { view: "4327e359-0000-4000-8000-000000000001", again: "4327e359-0000-4000-8000-000000000002", carry: "4327e359-0000-4000-8000-000000000003", stop: "4327e359-0000-4000-8000-000000000004", plan: "4327e359-0000-4000-8000-000000000005", make: "4327e359-0000-4000-8000-000000000006", odd: "4327e359-0000-4000-8000-000000000007" };

let replies: string[] = [];
const fake = startFakeOllama({
  installed: [JOB],
  chatReply: () => ({ message: { role: "assistant", content: replies.shift() ?? "{}" }  }),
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

const configFile = join(base, "projects.json");
const featuresDir = join(base, "features");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
let server: ReturnType<typeof createServer>;
afterAll(() => server.stop(true));

beforeAll(async () => {
  writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
  await createProject(configFile, { name: "demo", language: "typescript" });
  const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
  mkdirSync(join(folder, "src"), { recursive: true });
  mkdirSync(join(folder, "features", "steps"), { recursive: true });
  writeFileSync(join(folder, "src", "greet.ts"), "export function greetPerson(name: string): string {\n  return `Hello, ${name}!`;\n}\n");
  writeFileSync(join(folder, "features", "steps", "greet.steps.ts"), 'import { Given } from "@cucumber/cucumber";\nGiven("the visitor {string} arrives", (n: string) => {});\n');
  if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
  // The old-shaped records, written before the routes are built (a restart).
  mkdirSync(featuresDir, { recursive: true });
  const records = [
    checksPause(ID.view, 1),
    checksPause(ID.again, 2),
    checksPause(ID.carry, 3),
    checksPause(ID.stop, 4),
    legacy(ID.plan, { created_at: "2026-10-01T10:05:00.000Z", pause_reason: "The feature model's plan did not fit the expected form 3 times: the plan has no jobs." }),
    legacy(ID.make, { created_at: "2026-10-01T10:06:00.000Z", branch: "feature/x", pause_reason: "Job 2 could not be made: boom" }),
    legacy(ID.odd, { created_at: "2026-10-01T10:07:00.000Z", pause_reason: "Something nobody wrote a rule for" }),
  ];
  for (const r of records) writeFileSync(join(featuresDir, `${r.id}.json`), JSON.stringify(r, null, 2) + "\n");
  const generations = new GenerationManager(ollama);
  server = createServer({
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
      featureJobs: true,
      scenarioReview: false,
      stepDefinitionReview: false,
      queueMode: "run_on_my_word",
      jobModel: { ok: true, model: JOB, numCtx: 32768, reviewModel: FAKE_REVIEW_MODEL },
    },
  });
}, 180000);
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });
const feature = async (id: string): Promise<any> => (await get(`/v1/features/${id}`)).json();
async function inState(id: string, state: string): Promise<any> {
  const deadline = Date.now() + 20000;
  for (;;) {
    const f = await feature(id);
    if (f.state === state) return f;
    if (Date.now() > deadline) throw new Error(`feature stayed ${f.state}, wanted ${state}`);
    await Bun.sleep(20);
  }
}
const chatRequests = () => fake.requests.filter((r) => r.path === "/api/chat");

describe("already paused features (M63o, FR116)", () => {
  it("M63o-AC4: a feature paused on the checks form with only a reason is served at the checks fix-up with try again, carry on and stop", async () => {
    const f = await feature(ID.view);
    expect(f.state).toBe("paused");
    expect(f.pause_reason).toBe(REASON);
    expect(f.pause_step).toBe("checks_fixup");
    expect(f.pause_choices).toEqual(["try_again", "carry_on", "stop"]);
    expect(f.pause_suggested).toBe("try_again");
    const list = (await (await get("/v1/features")).json()) as any;
    const listed = list.features.find((x: any) => x.id === ID.view);
    expect(listed.pause_step).toBe("checks_fixup");
    expect(listed.pause_choices).toEqual(["try_again", "carry_on", "stop"]);
    expect(listed.pause_reason).toBe(REASON);
  });

  it("M63o-AC4: try again asks the fix-up for job 3 only, and a good reply gives a plan with checks for all 4 jobs", async () => {
    replies = [FIX3];
    const before = chatRequests().length;
    const res = await post(`/v1/features/${ID.again}/try-again`);
    expect(res.status).toBe(200);
    expect(((await res.json()) as any).state).toBe("planning");
    const f = await inState(ID.again, "waiting_for_plan_approval");
    expect(chatRequests().length - before).toBe(1);
    const sent = JSON.stringify(chatRequests()[chatRequests().length - 1]);
    expect(sent).toContain("Write feature checks only for job 3.");
    expect(f.plan.check_jobs).toEqual([1, 2, 3, 4]);
    expect(f.plan.checks.scenarios.map((s: any) => s.name)).toEqual(["A one", "A two", "A three", "A four"]);
    expect(f.plan.no_check_jobs).toBeUndefined();
    expect(f.checks_fixup).toBeUndefined();
    expect(f.pause_step).toBeUndefined();
    expect(f.pause_decisions.map((d: any) => [d.step, d.choice])).toEqual([["checks_fixup", "try_again"]]);
  });

  it("M63o-AC4: carry on goes ahead with the checks of jobs 1, 2 and 4 and marks job 3 as having none", async () => {
    const res = await post(`/v1/features/${ID.carry}/carry-on`);
    expect(res.status).toBe(200);
    const f = await feature(ID.carry);
    expect(f.state).toBe("waiting_for_plan_approval");
    expect(f.plan.check_jobs).toEqual([1, 2, 4]);
    expect(f.plan.checks.scenarios.map((s: any) => s.name)).toEqual(["A one", "A two", "A four"]);
    expect(f.plan.no_check_jobs).toEqual([3]);
    expect(f.plan.jobs.length).toBe(4);
    expect(f.pause_reason).toBeUndefined();
    expect(f.pause_choices).toBeUndefined();
    expect(f.pause_decisions.map((d: any) => [d.step, d.choice])).toEqual([["checks_fixup", "carry_on"]]);
  });

  it("M63o-AC4: stop stops the feature and records the stop", async () => {
    const res = await post(`/v1/features/${ID.stop}/stop`);
    expect(res.status).toBe(200);
    const f = await feature(ID.stop);
    expect(f.state).toBe("stopped");
    expect(f.pause_decisions.map((d: any) => [d.step, d.choice])).toEqual([["checks_fixup", "stop"]]);
    expect(f.pause_decisions[0].reason).toBe(REASON);
  });

  it("M63o-AC3: old-shaped pauses with a plan reason, a job-could-not-be-made reason and an unknown reason all offer try again, never only stop", async () => {
    const plan = await feature(ID.plan);
    expect(plan.pause_step).toBe("plan");
    expect(plan.pause_choices).toEqual(["try_again", "stop"]);
    const make = await feature(ID.make);
    expect(make.pause_step).toBe("make_job");
    expect(make.pause_choices).toEqual(["try_again", "stop"]);
    const odd = await feature(ID.odd);
    expect(odd.pause_step).toBe("plan");
    for (const f of [plan, make, odd]) {
      expect(f.pause_choices).toContain("try_again");
      expect(f.pause_choices).not.toEqual(["stop"]);
      expect(f.pause_suggested).toBe("try_again");
    }
  });
});
