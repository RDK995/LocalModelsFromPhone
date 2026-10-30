import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { FeatureStore } from "../jobs/featureStore";
import { TRY_AGAIN_NOTE_PREFIX } from "../jobs/featureQuestions";
import { createProject } from "../jobs/createProject";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M63z / FR128 (feature steps): try again with a note gives the note to every model call of the retried step, for that try only;
 * the feature record keeps it with the choice. Without a note, try again is as before. A scripted fake Ollama, the starter-kit project.
 */

const base = mkdtempSync(join(tmpdir(), "feature-try-again-note-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const NOTE = "use the blue button";
const MARK = "The owner's note for this try";
const ENOUGH = JSON.stringify({ enough: true });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
const BAD3 = ["{}", "{}", "{}"];
const scenarioN = (n: number) => ({
  name: "Shout at Ann",
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: `the loud greeting number ${n} reads "HELLO, ANN!"` }],
});
const scenariosN = (n: number) => JSON.stringify({ feature: "Greeting", scenarios: [scenarioN(n)] });
const farewellOf = (n: number, name = "Say goodbye") => ({
  name,
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: `the farewell number ${n} for Ann reads "Bye, Ann"` }],
});
const planOf = (jobs: number, n: number) =>
  JSON.stringify({
    too_big: false,
    title: "Shout option",
    jobs: Array.from({ length: jobs }, (_, i) => ({ title: `Job ${i + 1}`, request: `Do the change number ${i + 1}`, builds_on: i === 0 ? [] : [i] })),
    checks: { feature: "Shout option", scenarios: [scenarioN(n), farewellOf(n)] },
  });
/** A plan reply followed by its checks reply: the plan's `checks`, each naming its job (round-robin over the jobs). */
const planAndChecks = (plan: string): string[] => {
  const { checks, jobs } = JSON.parse(plan);
  const n = jobs.length;
  const perJob = new Array<number>(n + 1).fill(0);
  const scenarios: any[] = [];
  const put = (s: any, job: number) => {
    if (perJob[job] < 2) {
      perJob[job]++;
      scenarios.push({ ...s, job });
    }
  };
  checks.scenarios.forEach((s: any, i: number) => put(s, (i % n) + 1));
  for (let j = 1; j <= n; j++) if (perJob[j] === 0) put({ ...checks.scenarios[0], name: `${checks.scenarios[0].name} (job ${j})` }, j);
  return [plan, JSON.stringify({ feature: checks.feature, scenarios })];
};
const checksFor = (list: Array<[any, number]>) => JSON.stringify({ feature: "Shout option", scenarios: list.map(([s, job]) => ({ ...s, job })) });
const newList = (n: number) => JSON.stringify({ jobs: [{ title: `New job ${n}`, request: `Do the new change ${n}`, builds_on: [1] }, { title: `New job ${n}b`, request: `Do the other new change ${n}`, builds_on: [1, 2] }] });
const newChecks = (from: number, count: number, tag: string, n: number) =>
  JSON.stringify({ feature: "Shout option", scenarios: Array.from({ length: count }, (_, i) => ({ ...farewellOf(n, `New check ${tag} for job ${from + i}`), job: from + i })) });
const rw = (text: string) => JSON.stringify({ request: text });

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
    scenarioReview: false,
    stepDefinitionReview: false,
    queueMode: "run_on_my_word",
    jobModel: { ok: true, model: JOB, numCtx: 32768, reviewModel: FAKE_REVIEW_MODEL },
  },
});
afterAll(() => server.stop(true));
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });
async function waitFor(path: string, ok: (v: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 60000;
  for (;;) {
    const v = (await (await get(path)).json()) as any;
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`stayed ${v.state} ${v.pause_reason ?? ""}, wanted ${what}`);
    await Bun.sleep(20);
  }
}
const feature = async (id: string) => (await (await get(`/v1/features/${id}`)).json()) as any;
const stop = (id: string) => void featureStore.update(id, { state: "stopped" });

const chats = () => fake.requests.filter((r) => r.path === "/api/chat");
const hasNote = (r: { body?: any }) => (r.body?.messages ?? []).some((m: any) => String(m.content).includes(`${TRY_AGAIN_NOTE_PREFIX}${NOTE}`));
const hasAnyNote = (r: { body?: any }) => (r.body?.messages ?? []).some((m: any) => String(m.content).includes(MARK));
const decisions = (f: any) => (f.pause_decisions ?? []) as any[];

/**
 * Tries the paused feature again with `body` (undefined: no body) and `script` as the model's replies; waits until `done` holds and
 * returns the model calls made by that try and the pause_decisions entry it added.
 */
async function tryAgain(id: string, body: unknown, script: string[], done: (f: any) => boolean, what: string): Promise<{ calls: any[]; entry: any; f: any }> {
  const before = await feature(id);
  const from = chats().length;
  replies = [...script];
  const res = await post(`/v1/features/${id}/try-again`, body);
  expect(res.status).toBe(200);
  const f = await waitFor(`/v1/features/${id}`, (x) => decisions(x).length === decisions(before).length + 1 && done(x), what);
  const calls = chats().slice(from);
  expect(calls.length).toBeGreaterThan(0);
  expect(replies).toEqual([]);
  return { calls, entry: decisions(f)[decisions(f).length - 1], f };
}

/** The round of tries every step goes through, from a pause at `step`; `fails` is a script that pauses at the step again. */
async function triesWithAndWithoutNote(id: string, step: string, fails: string[]): Promise<void> {
  const pausedAgain = (x: any) => x.state === "paused" && x.pause_step === step;
  // M63z-AC1 (c): a note that is not text is refused and nothing is recorded.
  const before = await feature(id);
  const bad = await post(`/v1/features/${id}/try-again`, { note: 5 });
  expect(bad.status).toBe(400);
  const after = await feature(id);
  expect(after.state).toBe("paused");
  expect(decisions(after)).toEqual(decisions(before));

  // M63z-AC1: a try with the note gives it to every call of the step (all attempts), and the record keeps it.
  const noted = await tryAgain(id, { note: NOTE }, fails, pausedAgain, `paused at ${step} again`);
  expect(noted.calls.length).toBeGreaterThanOrEqual(3);
  for (const call of noted.calls) expect(hasNote(call)).toBe(true);
  expect(noted.entry).toMatchObject({ step, choice: "try_again", note: NOTE });

  // M63z-AC2: the next try with no body carries no note: the note was for that try only; the entry has no note key.
  const none = await tryAgain(id, undefined, fails, pausedAgain, `paused at ${step} again`);
  for (const call of none.calls) expect(hasAnyNote(call)).toBe(false);
  expect(none.entry).toMatchObject({ step, choice: "try_again" });
  expect("note" in none.entry).toBe(false);

  // M63z-AC2: an empty body and a note of spaces only are as no note.
  for (const body of [{}, { note: "   " }]) {
    const blank = await tryAgain(id, body, fails, pausedAgain, `paused at ${step} again`);
    for (const call of blank.calls) expect(hasAnyNote(call)).toBe(false);
    expect(blank.entry).toMatchObject({ step, choice: "try_again" });
    expect("note" in blank.entry).toBe(false);
  }
}

/** Approves the plan waiting on `id` and returns the calls made until job 1 waits for the owner (the rewrite and job 1's own calls). */
async function approveAndMakeJob(id: string, n: number, index = 1): Promise<any[]> {
  const from = chats().length;
  replies = [rw(`Rewritten job ${index}`), NO_QUESTIONS, scenariosN(n)];
  expect((await post(`/v1/features/${id}/plan/approve`)).status).toBe(200);
  const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length >= index, `job ${index} listed`);
  await waitFor(`/v1/jobs/${f.jobs[index - 1].id}`, (j) => j.state === "waiting_for_you", "waiting_for_you");
  const calls = chats().slice(from);
  expect(calls.length).toBeGreaterThan(0);
  return calls;
}

describe("try again with a note at a feature step (M63z, FR128)", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("M63z-AC1 / M63z-AC2: at the question step, the note reaches every question call of the try only, not the plan calls after it; no note is as before", async () => {
    replies = [...BAD3];
    const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
    const id = ((await made.json()) as any).id as string;
    await waitFor(`/v1/features/${id}`, (x) => x.state === "paused" && x.pause_step === "questions", "paused at questions");
    await triesWithAndWithoutNote(id, "questions", BAD3);
    // The questions end ("enough") on the third attempt and the plan follows: the plan and checks calls get no note.
    const last = await tryAgain(id, { note: NOTE }, ["{}", "{}", ENOUGH, ...planAndChecks(planOf(2, 81))], (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(last.calls).toHaveLength(5);
    for (const call of last.calls.slice(0, 3)) expect(hasNote(call)).toBe(true);
    for (const call of last.calls.slice(3)) expect(hasAnyNote(call)).toBe(false);
    expect(last.entry).toMatchObject({ step: "questions", choice: "try_again", note: NOTE });
    stop(id);
  }, 300000);

  it("M63z-AC1 / M63z-AC2: at the plan step, the note reaches every plan and checks call of the try only, not the job request rewrite after it; no note is as before", async () => {
    replies = [ENOUGH, ...BAD3];
    const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
    const id = ((await made.json()) as any).id as string;
    await waitFor(`/v1/features/${id}`, (x) => x.state === "paused" && x.pause_step === "plan", "paused at plan");
    await triesWithAndWithoutNote(id, "plan", BAD3);
    // A bad plan answer, the plan, a bad checks answer, the checks: all four calls get the note.
    const [plan, checks] = planAndChecks(planOf(2, 82));
    const last = await tryAgain(id, { note: NOTE }, ["{}", plan, "{}", checks], (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(last.calls).toHaveLength(4);
    for (const call of last.calls) expect(hasNote(call)).toBe(true);
    expect(last.entry).toMatchObject({ step: "plan", choice: "try_again", note: NOTE });
    for (const call of await approveAndMakeJob(id, 82)) expect(hasAnyNote(call)).toBe(false);
    stop(id);
  }, 300000);

  it("M63z-AC1 / M63z-AC2: at the checks fix-up, the note reaches every fix-up call of the try only, not the job request rewrite after it; no note is as before", async () => {
    const n = 83;
    // Checks for jobs 1 and 2 only, three times; then fix-up answers naming job 2 when only job 3 is asked for.
    const missing3 = checksFor([[scenarioN(n), 1], [farewellOf(n), 2]]);
    const badFix = checksFor([[farewellOf(n, "Again two"), 2]]);
    replies = [ENOUGH, planOf(3, n), missing3, missing3, missing3, badFix, badFix, badFix];
    const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
    const id = ((await made.json()) as any).id as string;
    const paused = await waitFor(`/v1/features/${id}`, (x) => x.state === "paused", "paused");
    expect(paused.pause_step).toBe("checks_fixup");
    await triesWithAndWithoutNote(id, "checks_fixup", [badFix, badFix, badFix]);
    const last = await tryAgain(id, { note: NOTE }, [badFix, checksFor([[farewellOf(n, "Third check"), 3]])], (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(last.calls).toHaveLength(2);
    for (const call of last.calls) expect(hasNote(call)).toBe(true);
    expect(last.entry).toMatchObject({ step: "checks_fixup", choice: "try_again", note: NOTE });
    for (const call of await approveAndMakeJob(id, n)) expect(hasAnyNote(call)).toBe(false);
    stop(id);
  }, 300000);

  it("M63z-AC1 / M63z-AC2: at the re-plan step, the note reaches every re-plan and re-plan checks call of the try only, not the job request rewrite after it; no note is as before", async () => {
    const n = 84;
    replies = [ENOUGH, ...planAndChecks(planOf(3, n))];
    const made = await post("/v1/features", { project: "demo", description: "Add a shout option" });
    const id = ((await made.json()) as any).id as string;
    await waitFor(`/v1/features/${id}`, (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    const job1Calls = await approveAndMakeJob(id, n);
    for (const call of job1Calls) expect(hasAnyNote(call)).toBe(false);
    // The feature as a re-plan that failed leaves it: paused at the re-plan step on job 2.
    const f = await feature(id);
    featureStore.update(id, {
      state: "paused",
      pause_reason: "The re-planned list of jobs was rejected 3 times.",
      pause_step: "re_plan",
      pause_choices: ["try_again", "stop"],
      pause_suggested: "try_again",
      paused_job: { index: 2, job_id: f.jobs[0].id, outcome: "stuck" },
    });
    await triesWithAndWithoutNote(id, "re_plan", BAD3);
    // A bad re-plan answer, the new list, a bad checks answer, the checks: all four calls get the note.
    const last = await tryAgain(id, { note: NOTE }, ["{}", newList(1), "{}", newChecks(2, 2, "1", n)], (x) => x.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(last.calls).toHaveLength(4);
    for (const call of last.calls) expect(hasNote(call)).toBe(true);
    expect(last.entry).toMatchObject({ step: "re_plan", choice: "try_again", note: NOTE });
    expect(last.f.replan.proposed).toHaveLength(2);
    for (const call of await approveAndMakeJob(id, n, 2)) expect(hasAnyNote(call)).toBe(false);
    stop(id);
  }, 300000);
});
