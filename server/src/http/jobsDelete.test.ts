import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JobStore, type Job } from "../jobs/jobStore";

const base = mkdtempSync(join(tmpdir(), "jobs-delete-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

function deferred(): { promise: Promise<string>; resolve: (v: string) => void } {
  let resolve!: (v: string) => void;
  const promise = new Promise<string>((r) => (resolve = r));
  return { promise, resolve };
}

const proposal = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Greet Ann",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ phrase: "the greeting is {string}", args: ["Hello, Ann!"] }, { new_step: "a log line is written" }],
    },
  ],
});
let questionGate: ReturnType<typeof deferred> | null = null;
let finishedCalls = 0;
const stepCalls: string[] = [];
const fakeOllama = {
  chat: (request: any) => {
    const keys = Object.keys(request.format?.properties ?? {});
    let content: Promise<string>;
    if (keys.includes("questions")) {
      content = questionGate ? questionGate.promise.then(() => JSON.stringify({ questions: [] })) : Promise.resolve(JSON.stringify({ questions: [] }));
    } else if (keys.includes("scenarios")) {
      content = Promise.resolve(proposal);
    } else {
      stepCalls.push(JSON.stringify(request.messages));
      content = Promise.resolve("{}");
    }
    return (async function* () {
      try {
        yield { message: { role: "assistant", content: await content }, done: true };
      } finally {
        finishedCalls++;
      }
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "wt");
const repo = join(base, "root", "demo");
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, queueMode: "run_on_my_word" },
});
afterAll(() => server.stop(true));
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });
const getJson = async (path: string) => (await (await get(path)).json()) as any;
const store = new JobStore(jobsDir);
const recordFile = (id: string) => join(jobsDir, `${id}.json`);

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 90000;
  for (;;) {
    const job = await getJson(`/v1/jobs/${id}`);
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${what}`);
    await Bun.sleep(20);
  }
}
const newJob = async () => (await (await post("/v1/jobs", { project: "demo", request: "greet people" })).json()) as any;
const proposed = async (): Promise<string> => {
  const job = await newJob();
  await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  return job.id;
};

/** A hand-written record in the given state (the jobs dir is read fresh on every request). */
function written(state: string, extra: Partial<Job> = {}): string {
  const id = crypto.randomUUID();
  const at = new Date().toISOString();
  const job = {
    id, project: "demo", request: "greet people", state, waiting_for: null, created_at: at, updated_at: at,
    questions: [], answers: [], proposals: [], approved_scenarios: null, worktree: null, frozen_checks: null,
    protected_tests: [], plan: null, earlier_plans: [], queued_at: null, stage: null, current_task: null, checks: [],
    sign_off: null, decisions: [], package_requests: [], library_step_requests: [], library_step_refusals: [],
    task_question: null, task_splits: [], stuck: null, locked_check_send_backs: [], model_calls: [], events: [{ at, kind: "created" }],
    ...extra,
  } as Job;
  store.save(job);
  return id;
}
/** A real worktree and branch for a hand-written job id, as the job's start would make. */
function withWorktree(id: string): Job["worktree"] {
  const branch = `ken-code/${id}`;
  const path = join(worktreesDir, id);
  const base_commit = Bun.spawnSync(["git", "rev-parse", "HEAD"], { cwd: repo }).stdout.toString().trim();
  expect(Bun.spawnSync(["git", "worktree", "add", "-b", branch, path, base_commit], { cwd: repo }).exitCode).toBe(0);
  return { path, branch, base_commit };
}
const branchExists = (branch: string) => Bun.spawnSync(["git", "rev-parse", "--verify", branch], { cwd: repo }).exitCode === 0;
/** Writes a record that has a real worktree/branch (the id must be known first). */
function writtenWithWorktree(state: string): { id: string; worktree: NonNullable<Job["worktree"]> } {
  const id = written(state);
  const worktree = withWorktree(id)!;
  const job = store.load(id)!;
  job.worktree = worktree;
  store.save(job);
  return { id, worktree };
}

describe("delete a job (FR96)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M51zzzi-AC1: delete succeeds in each of the seven allowed states and is refused, record unchanged, in the four others", async () => {
    // reached through the server: clarifying, waiting_for_you, queued
    questionGate = deferred();
    const clarifying = (await newJob()).id;
    expect((await getJson(`/v1/jobs/${clarifying}`)).state).toBe("clarifying");
    const ok = async (id: string) => {
      const res = await post(`/v1/jobs/${id}/delete`);
      expect(res.status).toBe(200);
      const body = (await res.json()) as any;
      expect(body.id).toBe(id);
      expect(Number.isNaN(Date.parse(body.deleted_at))).toBe(false);
      expect(JSON.parse(readFileSync(recordFile(id), "utf-8")).deleted_at).toBe(body.deleted_at);
    };
    await ok(clarifying);
    questionGate.resolve("go");
    questionGate = null;

    await ok(await proposed());
    const queued = await proposed();
    expect(((await (await post(`/v1/jobs/${queued}/approve`)).json()) as any).state).toBe("queued");
    await ok(queued);

    // hand-written: dead states (stuck without a worktree, stopped, thrown_away, not_agreed)
    for (const state of ["stuck", "stopped", "thrown_away", "not_agreed"]) await ok(written(state));

    for (const state of ["running", "ready_for_sign_off", "approved", "interrupted"]) {
      const id = written(state);
      const before = readFileSync(recordFile(id), "utf-8");
      const res = await post(`/v1/jobs/${id}/delete`);
      expect(res.status).toBe(409);
      const body = (await res.json()) as any;
      expect(body.error).toBe("wrong_state");
      expect(body.message).toContain(state);
      expect(readFileSync(recordFile(id), "utf-8")).toBe(before);
    }
    expect((await post("/v1/jobs/no-such-job/delete")).status).toBe(404);
    const twice = written("thrown_away");
    expect((await post(`/v1/jobs/${twice}/delete`)).status).toBe(200);
    expect((await post(`/v1/jobs/${twice}/delete`)).status).toBe(409);
  }, 120000);

  it("M51zzzi-AC2: a deleted queued job never runs", async () => {
    const queued = await proposed();
    expect(((await (await post(`/v1/jobs/${queued}/approve`)).json()) as any).state).toBe("queued");
    stepCalls.length = 0;
    const res = (await (await post(`/v1/jobs/${queued}/delete`)).json()) as any;
    expect(res.state).toBe("thrown_away");
    expect(typeof res.deleted_at).toBe("string");
    const run = (await (await post("/v1/jobs/run-queue")).json()) as any;
    expect(run.started).toBeNull();
    expect(run.queued).not.toContain(queued);
    await Bun.sleep(200);
    expect(stepCalls).toEqual([]);
    expect(JSON.parse(readFileSync(recordFile(queued), "utf-8")).state).toBe("thrown_away");
  }, 120000);

  it("M51zzzi-AC2: deleting a stopped or stuck job with a worktree removes the worktree and branch first", async () => {
    for (const state of ["stopped", "stuck"]) {
      const { id, worktree } = writtenWithWorktree(state);
      expect(existsSync(worktree.path)).toBe(true);
      expect(branchExists(worktree.branch)).toBe(true);
      const res = await post(`/v1/jobs/${id}/delete`);
      expect(res.status).toBe(200);
      const body = (await res.json()) as any;
      expect(body.state).toBe("thrown_away");
      expect(typeof body.deleted_at).toBe("string");
      expect(existsSync(worktree.path)).toBe(false);
      expect(branchExists(worktree.branch)).toBe(false);
      expect(JSON.parse(readFileSync(recordFile(id), "utf-8")).deleted_at).toBe(body.deleted_at);
    }
  }, 120000);

  it("M51zzzi-AC2: a clarifying job deleted while its model call is in flight stays deleted", async () => {
    questionGate = deferred();
    try {
      const job = await newJob();
      expect(job.state).toBe("clarifying");
      const res = (await (await post(`/v1/jobs/${job.id}/delete`)).json()) as any;
      expect(res.state).toBe("thrown_away");
      const done = finishedCalls;
      questionGate.resolve("go");
      for (let i = 0; i < 500 && finishedCalls <= done; i++) await Bun.sleep(20);
      expect(finishedCalls).toBeGreaterThan(done);
      await Bun.sleep(100);
      const onDisk = JSON.parse(readFileSync(recordFile(job.id), "utf-8"));
      expect(onDisk.state).toBe("thrown_away");
      expect(typeof onDisk.deleted_at).toBe("string");
    } finally {
      questionGate = null;
    }
  }, 120000);

  it("M51zzzi-AC3: the record stays on disk with only deleted_at added; the job leaves the lists and its GET says 410", async () => {
    const dead = written("thrown_away");
    const kept = written("not_agreed");
    const before = JSON.parse(readFileSync(recordFile(dead), "utf-8"));
    const res = await post(`/v1/jobs/${dead}/delete`);
    expect(res.status).toBe(200);
    const after = JSON.parse(readFileSync(recordFile(dead), "utf-8"));
    expect(Number.isNaN(Date.parse(after.deleted_at))).toBe(false);
    const { deleted_at, ...rest } = after;
    expect(rest).toEqual(before);
    expect(Object.keys(after).sort()).toEqual([...Object.keys(before), "deleted_at"].sort());

    for (const path of ["/v1/jobs", "/v1/jobs?project=demo"]) {
      const ids = (await getJson(path)).jobs.map((j: any) => j.id);
      expect(ids).not.toContain(dead);
      expect(ids).toContain(kept);
    }
    expect((await getJson("/v1/jobs?project=other")).jobs).toEqual([]);
    const gone = await get(`/v1/jobs/${dead}`);
    expect(gone.status).toBe(410);
    const body = (await gone.json()) as any;
    expect(body.error).toBe("job_deleted");
    expect(body.message).toContain("deleted");
    expect(body.deleted_at).toBe(deleted_at);
    expect((await get(`/v1/jobs/${kept}`)).status).toBe(200);
  }, 120000);
});

describe("delete all dead jobs (FR96)", () => {
  const DEAD = ["stuck", "stopped", "thrown_away", "not_agreed"];
  const isLiveDead = (j: Job) => !j.deleted_at && DEAD.includes(j.state);
  const bytes = (id: string) => readFileSync(recordFile(id), "utf-8");

  it("M51zzzi-AC4: with no project, every dead job (and only those) is deleted and counted; the rest are byte-for-byte unchanged and still listed", async () => {
    const dead: string[] = [];
    const rest: string[] = [];
    for (const project of ["pa", "pb"]) {
      for (const state of DEAD) dead.push(written(state, { project }));
      for (const state of ["running", "ready_for_sign_off", "approved", "interrupted"]) rest.push(written(state, { project }));
      rest.push(written("queued", { project }));
    }
    const already = written("thrown_away", { project: "pa" });
    expect((await post(`/v1/jobs/${already}/delete`)).status).toBe(200);
    const alreadyBytes = bytes(already);
    // dead jobs left by earlier tests in this file are part of the count too
    const expected = store.list().filter(isLiveDead).map((j) => j.id).sort();
    for (const id of dead) expect(expected).toContain(id);
    const restBefore = rest.map(bytes);

    const res = await post("/v1/jobs/delete-dead");
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.deleted).toBe(expected.length);
    expect([...body.ids].sort()).toEqual(expected);
    expect(body.ids).not.toContain(already);
    expect(bytes(already)).toBe(alreadyBytes);
    for (const id of dead) expect(typeof JSON.parse(bytes(id)).deleted_at).toBe("string");
    rest.forEach((id, i) => expect(bytes(id)).toBe(restBefore[i]!));
    const listed = (await getJson("/v1/jobs")).jobs.map((j: any) => j.id);
    for (const id of rest) expect(listed).toContain(id);
    for (const id of dead) expect(listed).not.toContain(id);

    const again = (await (await post("/v1/jobs/delete-dead", {})).json()) as any;
    expect(again).toEqual({ deleted: 0, ids: [] });
  }, 120000);

  it("M51zzzi-AC4: with a project, only that project's dead jobs are deleted; another project's are untouched", async () => {
    const a = DEAD.map((state) => written(state, { project: "proj-a" }));
    const aLive = written("running", { project: "proj-a" });
    const b = DEAD.map((state) => written(state, { project: "proj-b" }));
    const bBefore = b.map(bytes);
    const liveBefore = bytes(aLive);

    const res = await post("/v1/jobs/delete-dead", { project: "proj-a" });
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.deleted).toBe(4);
    expect([...body.ids].sort()).toEqual([...a].sort());
    for (const id of a) expect(typeof JSON.parse(bytes(id)).deleted_at).toBe("string");
    b.forEach((id, i) => expect(bytes(id)).toBe(bBefore[i]!));
    expect(bytes(aLive)).toBe(liveBefore);
    const listed = (await getJson("/v1/jobs")).jobs.map((j: any) => j.id);
    for (const id of b) expect(listed).toContain(id);
    expect(listed).toContain(aLive);
  }, 120000);

  it("M51zzzi-AC4: with no dead job under the filter nothing is deleted and 0 comes back", async () => {
    const queued = written("queued", { project: "only-queued" });
    const before = bytes(queued);
    const res = await post("/v1/jobs/delete-dead", { project: "only-queued" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ deleted: 0, ids: [] });
    expect(bytes(queued)).toBe(before);
    const unknown = await post("/v1/jobs/delete-dead", { project: "no-such-project" });
    expect(unknown.status).toBe(200);
    expect(await unknown.json()).toEqual({ deleted: 0, ids: [] });
    expect((await post("/v1/jobs/delete-dead", { project: 5 })).status).toBe(400);
  }, 120000);

  it("M51zzzi-AC4: a stuck or stopped job with a worktree and branch in the bulk delete has them removed", async () => {
    // the worktree belongs to the real project "demo", so the job must stay in it
    const items = ["stopped", "stuck"].map((state) => writtenWithWorktree(state));
    for (const { worktree } of items) {
      expect(existsSync(worktree.path)).toBe(true);
      expect(branchExists(worktree.branch)).toBe(true);
    }
    const res = await post("/v1/jobs/delete-dead", { project: "demo" });
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.deleted).toBeGreaterThanOrEqual(2);
    for (const { id, worktree } of items) {
      expect(body.ids).toContain(id);
      expect(existsSync(worktree.path)).toBe(false);
      expect(branchExists(worktree.branch)).toBe(false);
      expect(typeof JSON.parse(bytes(id)).deleted_at).toBe("string");
    }
  }, 120000);
});

describe("delete refuses a job that has started work (FR96)", () => {
  it("M51zzzi-AC1: a job paused waiting for a package with a worktree is refused with 409, record bytes unchanged, still listed", async () => {
    const id = written("waiting_for_you", {
      waiting_for: "package",
      worktree: { path: join(worktreesDir, "hand-written-paused"), branch: "ken-code/hand-written-paused", base_commit: "0".repeat(40) },
    });
    const before = readFileSync(recordFile(id), "utf-8");
    const res = await post(`/v1/jobs/${id}/delete`);
    expect(res.status).toBe(409);
    const body = (await res.json()) as any;
    expect(body.error).toBe("wrong_state");
    expect(body.message).toContain("already started");
    expect(readFileSync(recordFile(id), "utf-8")).toBe(before);
    const listed = (await getJson("/v1/jobs")).jobs.map((j: any) => j.id);
    expect(listed).toContain(id);
  }, 120000);

  it("M51zzzi-AC1: a queued job with a worktree is refused with 409, record bytes unchanged, still listed", async () => {
    // hand-written in run_on_my_word mode: nothing starts it unless /run-queue is called, and this file's tests never do after this point
    const id = written("queued", {
      worktree: { path: join(worktreesDir, "hand-written-queued"), branch: "ken-code/hand-written-queued", base_commit: "0".repeat(40) },
    });
    const before = readFileSync(recordFile(id), "utf-8");
    const res = await post(`/v1/jobs/${id}/delete`);
    expect(res.status).toBe(409);
    const body = (await res.json()) as any;
    expect(body.error).toBe("wrong_state");
    expect(body.message).toContain("already started");
    expect(readFileSync(recordFile(id), "utf-8")).toBe(before);
    const listed = (await getJson("/v1/jobs")).jobs.map((j: any) => j.id);
    expect(listed).toContain(id);
  }, 120000);
});

describe("delete all dead jobs leaves feature jobs (FR110)", () => {
  const DEAD = ["stuck", "stopped", "thrown_away", "not_agreed"];
  const bytes = (id: string) => readFileSync(recordFile(id), "utf-8");
  const feature = (id: string) => ({ id, index: 1, total: 2, branch: `ken-feature/${id}` });

  it("M63a-AC1: with no project, delete-all-dead deletes every dead single job and no feature job, dead or not; the count covers only the single jobs", async () => {
    const singles: string[] = [];
    const features: string[] = [];
    for (const project of ["fx-pa", "fx-pb"]) {
      for (const state of DEAD) singles.push(written(state, { project }));
      for (const state of DEAD) features.push(written(state, { project, feature: feature(`feat-dead-${state}`) }));
      features.push(written("running", { project, feature: feature("feat-live") }));
    }
    // dead single jobs left by earlier tests in this file are part of the count too
    const expected = store.list().filter((j) => !j.deleted_at && DEAD.includes(j.state) && !j.feature).map((j) => j.id).sort();
    for (const id of singles) expect(expected).toContain(id);
    const featureBefore = features.map(bytes);

    const res = await post("/v1/jobs/delete-dead");
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.deleted).toBe(expected.length);
    expect([...body.ids].sort()).toEqual(expected);
    for (const id of features) expect(body.ids).not.toContain(id);
    features.forEach((id, i) => expect(bytes(id)).toBe(featureBefore[i]!));
    const listed = (await getJson("/v1/jobs")).jobs.map((j: any) => j.id);
    for (const id of features) expect(listed).toContain(id);
    for (const id of singles) expect(listed).not.toContain(id);
  }, 120000);

  it("M63a-AC2: with a project, delete-all-dead deletes that project's dead single jobs and no feature job; other projects are untouched", async () => {
    const aSingles = DEAD.map((state) => written(state, { project: "fx-only-a" }));
    const aFeatures = DEAD.map((state) => written(state, { project: "fx-only-a", feature: feature(`feat-a-${state}`) }));
    const bSingle = written("stuck", { project: "fx-only-b" });
    const bFeature = written("stuck", { project: "fx-only-b", feature: feature("feat-b") });
    const aFeatureBefore = aFeatures.map(bytes);
    const bBefore = [bytes(bSingle), bytes(bFeature)];

    const res = await post("/v1/jobs/delete-dead", { project: "fx-only-a" });
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.deleted).toBe(4);
    expect([...body.ids].sort()).toEqual([...aSingles].sort());
    for (const id of aSingles) expect(typeof JSON.parse(bytes(id)).deleted_at).toBe("string");
    aFeatures.forEach((id, i) => expect(bytes(id)).toBe(aFeatureBefore[i]!));
    expect(bytes(bSingle)).toBe(bBefore[0]!);
    expect(bytes(bFeature)).toBe(bBefore[1]!);
  }, 120000);

  it("M63a-AC3: deleting a dead feature job by itself still deletes it (200, deleted_at set, gone from the list)", async () => {
    for (const state of ["stuck", "thrown_away"]) {
      const id = written(state, { project: "fx-self", feature: feature(`feat-self-${state}`) });
      const res = await post(`/v1/jobs/${id}/delete`);
      expect(res.status).toBe(200);
      expect(typeof JSON.parse(bytes(id)).deleted_at).toBe("string");
      const listed = (await getJson("/v1/jobs")).jobs.map((j: any) => j.id);
      expect(listed).not.toContain(id);
    }
  }, 120000);
});
