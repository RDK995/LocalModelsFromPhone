import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63r-T2 / FR117: GET /v1/features/{id}/live through the real routes. A held, chunked fake model reply gives the feature's words so
 * far (kind "call"); a running feature job's FR94 words give kind "job"; between calls it says in plain words what it waits for.
 */

const base = mkdtempSync(join(tmpdir(), "feature-live-route-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const MODEL = "m";
const ENOUGH = JSON.stringify({ enough: true });
const scenario = (name: string) => ({
  name,
  label: "new",
  given: [{ phrase: "the visitor {string} arrives", args: ["Ann"] }],
  when: [{ new_step: "the visitor asks for a shout" }],
  then: [{ new_step: "the greeting is in capital letters" }],
});
const PLAN = JSON.stringify({
  title: "Shout option",
  too_big: false,
  jobs: [
    { title: "Job 1", request: "Do the change number 1", builds_on: [] },
    { title: "Job 2", request: "Do the change number 2", builds_on: [1] },
  ],
});
const CHECKS = JSON.stringify({
  feature: "Shout option",
  scenarios: [
    { ...scenario("Shout at Ann"), job: 1 },
    { ...scenario("Shout at Bob"), job: 2 },
  ],
});
const JOB_SCENARIOS = JSON.stringify({ feature: "Greeting", scenarios: [scenario("Shout at Ann")] });
const QUESTION = JSON.stringify({ enough: false, questions: [{ question: "Which greeting?", options: [{ label: "Yes", suggested: true }, { label: "No", suggested: false }] }] });

/** One scripted model reply: the chunks it streams, and optional gates it waits at. */
interface Scripted {
  chunks: Array<{ thinking?: string; content?: string }>;
  /** Chunk index -> a gate the reply waits at before streaming that chunk. */
  gates?: Record<number, Promise<void>>;
}
let script: Array<string | Scripted> = [];
const whole = (s: string): Scripted => ({ chunks: [{ content: s }] });
const fakeOllama = {
  chat: () => {
    const next = script.shift() ?? "{}";
    const scripted = typeof next === "string" ? whole(next) : next;
    return (async function* () {
      for (let i = 0; i < scripted.chunks.length; i++) {
        const held = scripted.gates?.[i];
        if (held) await held;
        yield { message: { role: "assistant", ...scripted.chunks[i] }, done: i === scripted.chunks.length - 1 };
      }
    })();
  },
  tags: async () => ({ models: [{ name: MODEL, size: 1, details: {} }] }),
  ps: async () => ({ models: [{ name: MODEL }] }),
  load: async () => {},
  unload: async () => {},
  show: async () => ({ capabilities: ["completion", "tools"] }),
} as unknown as OllamaStateClient;

function gate(): { promise: Promise<void>; open: () => void } {
  let open: () => void = () => {};
  const promise = new Promise<void>((resolve) => (open = resolve));
  return { promise, open };
}

const realLog = console.log;
console.log = (...args: unknown[]) => {
  try {
    if (/^(job_model_call|feature_model_call)/.test(String(JSON.parse(String(args[0]))?.event))) return;
  } catch {}
  realLog(...args);
};
afterAll(() => {
  console.log = realLog;
});

const configFile = join(base, "projects.json");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const server = createServer({
  ollama: fakeOllama,
  researchModel: MODEL,
  port: 0,
  projects: { configFile },
  jobs: {
    scenarioReview: false,
    stepDefinitionReview: false,
    jobsDir: join(base, "jobs"),
    worktreesDir: join(base, "wt"),
    featuresDir: join(base, "features"),
    featureQuestions: true,
    featurePlanning: true,
    featureJobs: true,
    queueMode: "run_on_my_word",
    taskLimits: { featureWaitPollMs: 20 },
  },
});
afterAll(() => server.stop(true));
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });
const live = async (id: string) => (await (await get(`/v1/features/${id}/live`)).json()) as any;

async function until<T>(read: () => Promise<T>, ok: (v: T) => boolean, what: string): Promise<T> {
  const deadline = Date.now() + 30000;
  for (;;) {
    const v = await read();
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}: ${JSON.stringify(v).slice(0, 300)}`);
    await Bun.sleep(20);
  }
}
const readFeature = (id: string) => async () => (await (await get(`/v1/features/${id}`)).json()) as any;
const create = async (project: string): Promise<string> => {
  const res = await post("/v1/features", { project, description: "Add a shout option" });
  expect(res.status).toBe(201);
  return ((await res.json()) as any).id as string;
};

describe("GET /v1/features/{id}/live (M63r, FR117)", () => {
  it("setup: two ready projects, the first a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    await createProject(configFile, { name: "feat", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects.find((p: any) => p.name === "demo").folder as string;
    mkdirSync(join(folder, "src"), { recursive: true });
    writeFileSync(join(folder, "src", "greet.ts"), "export function greet(name: string): string {\n  return `Hello, ${name}!`;\n}\n");
    mkdirSync(join(folder, "features", "steps"), { recursive: true });
    writeFileSync(join(folder, "features", "steps", "greet.steps.ts"), 'import { Given } from "@cucumber/cucumber";\nGiven("the visitor {string} arrives", (n: string) => {});\n');
    writeFileSync(join(folder, "features", "greet.feature"), 'Feature: Greeting\n  Scenario: Shout at Ann\n    Given the visitor "Ann" arrives\n');
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 480000);

  it("an unknown feature id is 404 feature_not_found", async () => {
    const res = await get("/v1/features/nope/live");
    expect(res.status).toBe(404);
    expect(((await res.json()) as any).error).toBe("feature_not_found");
  });

  it("M63r-AC2: during a feature-model call it serves kind call with the thinking and answer words so far, more after more chunks, then waits for you", async () => {
    const g1 = gate();
    const g2 = gate();
    script = [{ chunks: [{ thinking: "Hmm, " }, { thinking: "let me see. ", content: QUESTION.slice(0, 20) }, { content: QUESTION.slice(20, 40) }, { content: QUESTION.slice(40) }], gates: { 2: g1.promise, 3: g2.promise } }];
    const id = await create("demo");
    const part = await until(() => live(id), (v) => v.kind === "call" && v.words !== "", "words part-way");
    expect(part).toEqual({ feature_id: id, kind: "call", step: "feature_question", thinking: "Hmm, let me see. ", words: QUESTION.slice(0, 20) });
    g1.open();
    const more = await until(() => live(id), (v) => v.kind === "call" && v.words.length > 20, "more words");
    expect(more).toEqual({ feature_id: id, kind: "call", step: "feature_question", thinking: "Hmm, let me see. ", words: QUESTION.slice(0, 40) });
    g2.open();
    // between calls the route says what it waits for; the call's words are not kept in this view
    const waiting = await until(() => live(id), (v) => v.kind === "waiting", "the call over");
    expect((await readFeature(id)()).state).toBe("waiting_for_you");
    expect(waiting).toEqual({ feature_id: id, kind: "waiting", step: null, thinking: "", words: "", waiting: "Waiting for you" });
    expect((await post(`/v1/features/${id}/stop`, {})).status).toBe(200);
  }, 60000);

  it("M63r-AC2: a running feature job's live words are served as kind job with the job id", async () => {
    // end any feature still holding the project
    for (const f of ((await (await get("/v1/features")).json()) as any).features) await post(`/v1/features/${f.id}/stop`, {});
    script = [ENOUGH, PLAN, CHECKS];
    const id = await create("demo");
    await until(readFeature(id), (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    const held = gate();
    // the job's first model call (its questions) is held part-way
    script = [{ chunks: [{ content: "{\"questions\":[" }, { content: "]}" }], gates: { 1: held.promise } }];
    expect((await post(`/v1/features/${id}/plan/approve`)).status).toBe(200);
    const f = await readFeature(id)();
    expect(f.state).toBe("running");
    const jobId = f.jobs[0].id as string;
    const view = await until(() => live(id), (v) => v.kind === "job" && v.words !== "", "the job's words");
    expect(view).toEqual({ feature_id: id, kind: "job", job_id: jobId, step: expect.any(String), thinking: "", words: "{\"questions\":[" });
    const jobLive = (await (await get(`/v1/jobs/${jobId}/live`)).json()) as any;
    expect(view.step).toBe(jobLive.step);

    // The job goes on to its sign-off, is approved and run; its next model call is held, so the job is running and holds the model.
    held.open();
    const readJob = async () => (await (await get(`/v1/jobs/${jobId}`)).json()) as any;
    script = [JOB_SCENARIOS];
    await until(readJob, (j) => j.state === "waiting_for_you", "the job waiting for approval");
    // Between calls the live route says what the job is doing: the job is waiting for the owner's approval.
    expect(await live(id)).toEqual({ feature_id: id, kind: "waiting", step: null, thinking: "", words: "", waiting: "Waiting for you" });
    const running = gate();
    script = [{ chunks: [{ content: "{\"a\":" }, { content: "1}" }], gates: { 1: running.promise } }];
    expect((await post(`/v1/jobs/${jobId}/approve`)).status).toBe(200);
    expect((await post("/v1/jobs/run-queue")).status).toBe(200);
    await until(readJob, (j) => j.state === "running", "the job running");
    const again = await until(() => live(id), (v) => v.kind === "job" && v.words !== "", "the running job's words");
    expect(again).toMatchObject({ feature_id: id, kind: "job", job_id: jobId, thinking: "", words: "{\"a\":" });

    // M63r-AC2 (Waiting for the Mac): another feature's call waits while this job runs
    const otherId = await create("feat");
    await until(readFeature(otherId), (x) => x.waiting_for_mac === true, "waiting_for_mac true");
    expect(await live(otherId)).toEqual({ feature_id: otherId, kind: "waiting", step: null, thinking: "", words: "", waiting: "Waiting for the Mac" });

    script = [];
    await post(`/v1/features/${otherId}/stop`, {});
    await post(`/v1/features/${id}/stop`, {});
    running.open();
    const stopped = await live(id);
    expect(stopped.kind).toBe("waiting");
    expect(stopped.waiting).toBe("The feature was stopped");
  }, 120000);
});
