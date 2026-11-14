import { describe, it, expect, afterAll } from "bun:test";
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { readProjectsConfig } from "../jobs/projects";

/**
 * FR75 / M42-AC3 / M42-AC4: jobs survive a server restart. A job that was running becomes interrupted,
 * holds the queue, and can be resumed from its last commit or thrown away.
 *
 * A "restart" is `server.stop(true)` and a new `createServer` on the same job store and worktrees. The
 * old server's job service is still in memory with its held model call; that call is released only
 * after the new server has marked the job interrupted, and the old step must then not overwrite the record.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-restart-"));

function deferred(): { promise: Promise<string>; resolve: (v: string) => void } {
  let resolve!: (v: string) => void;
  const promise = new Promise<string>((r) => (resolve = r));
  return { promise, resolve };
}
/** Every gate a test created, released in afterAll so nothing is left waiting. */
const gates: Array<ReturnType<typeof deferred>> = [];
const gate = () => {
  const g = deferred();
  gates.push(g);
  return g;
};
/**
 * FR228 (1), owner-approved 2026-11-14: a job's computed `waiting_to_start_because` and its `waiting_to_start` events are left out
 * of the comparison across a restart; every other field and event is compared as before.
 */
const withoutWaitReason = (body: any) => {
  const { waiting_to_start_because: _reason, ...rest } = body;
  return { ...rest, events: rest.events?.filter((e: any) => e.kind !== "waiting_to_start") };
};

const shout = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }],
    },
  ],
});
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const goodSteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const shoutTask = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] };
const farewellTask = { goal: "add a farewell", files: ["src/bye.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] };
// a short or new file is rewritten whole (FR68): an empty search means the whole new text
const edit = (path: string, search: string, replace: string) =>
  JSON.stringify(search === "" ? { action: "edit", path, content: replace } : { action: "edit", path, search, replace });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const BYE = "export function bye(name: string): string {\n  return `Bye, ${name}!`;\n}\n";

/**
 * Scripted fake Ollama, one reply queue per kind of request (told apart by the JSON schema asked for).
 * A queued reply may be a function, called when the request arrives (so a test can hold the call on a
 * gate and see that it arrived). An empty queue gives the kind's default: no questions, the "Shout at
 * Ann" proposal, and "{}" for step definitions, plans and worker turns (unusable, so a job that gets
 * only defaults becomes stuck after its attempts).
 */
type Kind = "questions" | "scenarios" | "files" | "tasks" | "action";
type Reply = string | (() => string | Promise<string>);
const queues: Record<Kind, Reply[]> = { questions: [], scenarios: [], files: [], tasks: [], action: [] };
const defaults: Record<Kind, string> = { questions: JSON.stringify({ questions: [] }), scenarios: shout, files: "{}", tasks: "{}", action: "{}" };
const calls: Array<{ kind: Kind; text: string }> = [];
const kindOf = (request: any): Kind =>
  (["questions", "scenarios", "files", "tasks", "action"] as Kind[]).find((k) => k in (request.format?.properties ?? {})) ?? "action";
const fakeOllama = {
  chat: (request: any) => {
    const kind = kindOf(request);
    calls.push({ kind, text: JSON.stringify(request.messages) });
    const next = queues[kind].shift() ?? defaults[kind];
    const content = Promise.resolve(typeof next === "function" ? next() : next);
    return (async function* () {
      yield { message: { role: "assistant", content: await content }, done: true };
    })();
  },
} as unknown as OllamaStateClient;
const callsAfter = (n: number, kind: Kind) => calls.slice(n).filter((c) => c.kind === kind);
const jobIdIn = (text: string) => /features\/job-([A-Za-z0-9-]+)\.feature/.exec(text)?.[1] ?? "";

// FR41 log lines go to console.log as JSON; keep the test output readable.
const realLog = console.log;
console.log = (...args: unknown[]) => {
  try {
    if (JSON.parse(String(args[0]))?.event === "job_model_call") return;
  } catch {}
  realLog(...args);
};

const configFile = join(base, "projects.json");
setValidToken("t");
const dirs = {
  atOnce: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs-a"), worktreesDir: join(base, "wt-a") },
  onWord: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs-b"), worktreesDir: join(base, "wt-b"), queueMode: "run_on_my_word" as const },
};
/** FR131: the job is recorded as already sent back once for untestable checks, so its first exhaustion of the 4 attempts makes it stuck. */
function alreadySentBackOnce(jobsDir: string, id: string): void {
  const file = join(jobsDir, `${id}.json`);
  const stored = JSON.parse(readFileSync(file, "utf-8"));
  stored.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  writeFileSync(file, JSON.stringify(stored));
}
const start = (jobs: (typeof dirs)[keyof typeof dirs]) => createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs });
let atOnce = start(dirs.atOnce);
let onWord = start(dirs.onWord);
afterAll(() => {
  atOnce.stop(true);
  onWord.stop(true);
  for (const g of gates) g.resolve("{}");
  console.log = realLog;
  rmSync(base, { recursive: true, force: true });
});

const FR65_STATES = ["clarifying", "waiting_for_you", "queued", "running", "stuck", "ready_for_sign_off", "approved", "stopped", "interrupted", "not_agreed", "thrown_away"];
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const api = (server: () => { port: number | undefined }) => {
  const url = (p: string) => `http://127.0.0.1:${server().port}${p}`;
  const post = (path: string, body?: unknown) =>
    fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
  const get = async (path: string) => (await (await fetch(url(path), { headers: auth })).json()) as any;
  const all = async (): Promise<any[]> => {
    const { jobs } = await get("/v1/jobs");
    for (const job of jobs) expect(FR65_STATES).toContain(job.state);
    expect(jobs.filter((j: any) => j.state === "running").length).toBeLessThanOrEqual(1);
    return jobs;
  };
  const waitUntil = async (id: string, ok: (job: any) => boolean, what: string): Promise<any> => {
    const deadline = Date.now() + 200000;
    for (;;) {
      await all();
      const job = await get(`/v1/jobs/${id}`);
      if (ok(job)) return job;
      if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}`);
      await Bun.sleep(20);
    }
  };
  const proposed = async (): Promise<string> => {
    const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    return job.id;
  };
  const approve = async (id: string) => (await (await post(`/v1/jobs/${id}/approve`)).json()) as any;
  return { post, get, all, waitUntil, proposed, approve };
};
const a = api(() => atOnce);
const b = api(() => onWord);

let folder = "";
const git = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe" });
  return { code: r.exitCode, out: r.stdout.toString().trim() };
};
const branchExists = (id: string) => git(folder, "branch", "--list", `ken-code/${id}`).out !== "";

/** A held model call: `arrived` once the request came in; `release` answers it. */
const held = () => {
  const g = gate();
  const h = { arrived: false, reply: (() => {
    h.arrived = true;
    return g.promise;
  }) as Reply, release: (content: string) => g.resolve(content) };
  return h;
};
const until = async (ok: () => boolean, what: string) => {
  const deadline = Date.now() + 200000;
  while (!ok()) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await Bun.sleep(20);
  }
};

describe("jobs across a server restart (FR75, FR65)", () => {
  let jobA = "";
  let jobB = "";
  let wtA = "";
  let headA = "";
  let interruptedBody: any = null;

  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = readProjectsConfig(configFile).projects[0].folder;
  }, 240000);

  it("M42-AC4: a restart while a job is running leaves it interrupted with its work kept, and the queue waits", async () => {
    jobA = await a.proposed();
    jobB = await a.proposed();
    alreadySentBackOnce(dirs.atOnce.jobsDir, jobB);
    const hold = held();
    queues.files.push(goodSteps);
    queues.tasks.push(JSON.stringify({ tasks: [shoutTask, farewellTask] }));
    queues.action.push(edit("src/greet.ts", "", GREET_LOUD), finish, hold.reply);
    expect((await a.approve(jobA)).state).toBe("running");
    expect((await a.approve(jobB)).state).toBe("queued");

    // A is held in its first worker turn of task 2, with task 1 committed
    await until(() => hold.arrived, "A's first worker turn on task 2");
    const running = await a.get(`/v1/jobs/${jobA}`);
    expect(running.state).toBe("running");
    expect(running.stage).toBe("working");
    expect(running.current_task).toBe(1);
    expect(running.events.filter((e: any) => e.kind === "task_committed").map((e: any) => e.detail)).toEqual([expect.stringMatching(/^task 1: /)]);
    wtA = running.worktree.path;
    headA = git(wtA, "rev-parse", "HEAD").out;
    // uncommitted work of the interrupted task: a new file and a change to a committed one
    writeFileSync(join(wtA, "src/bye.ts"), "export const half = 1;\n");
    appendFileSync(join(wtA, "src/greet.ts"), "// half done\n");

    atOnce.stop(true);
    atOnce = start(dirs.atOnce);

    interruptedBody = await a.get(`/v1/jobs/${jobA}`);
    expect(interruptedBody.state).toBe("interrupted");
    expect(interruptedBody.stage).toBe("working");
    expect(interruptedBody.current_task).toBe(1);
    expect(interruptedBody.waiting_for).toBeNull();
    expect(interruptedBody.events.at(-1)).toMatchObject({ kind: "interrupted" });
    expect(typeof interruptedBody.events.at(-1).detail).toBe("string");

    // the old server's step finishes now; it must not overwrite the record
    hold.release("not json");
    await a.all();
    await Bun.sleep(50);
    expect(await a.get(`/v1/jobs/${jobA}`)).toEqual(interruptedBody);

    // worktree, branch and commits are kept, uncommitted work untouched
    expect(existsSync(wtA)).toBe(true);
    expect(branchExists(jobA)).toBe(true);
    expect(git(folder, "rev-parse", `ken-code/${jobA}`).out).toBe(headA);
    expect(git(wtA, "log", "--format=%s").out).toContain("ken-code: task 1: shout the greeting");
    expect(existsSync(join(wtA, "src/bye.ts"))).toBe(true);

    // no queued job starts while one is interrupted
    const queuedB = await a.get(`/v1/jobs/${jobB}`);
    expect(queuedB.state).toBe("queued");
    expect(queuedB.worktree).toBeNull();
    for (let i = 0; i < 3; i++) expect((await a.get(`/v1/jobs/${jobB}`)).state).toBe("queued");
    expect(((await (await a.post("/v1/jobs/run-queue")).json()) as any).started).toBeNull();
    expect((await a.get(`/v1/jobs/${jobB}`)).state).toBe("queued");
  }, 240000);

  it("resume is refused for a job that is not interrupted (409) and for an unknown job (404)", async () => {
    const res = await a.post(`/v1/jobs/${jobB}/resume`);
    expect(res.status).toBe(409);
    expect(((await res.json()) as any).error).toBe("wrong_state");
    const unknown = await a.post("/v1/jobs/no-such-job/resume");
    expect(unknown.status).toBe(404);
    expect(((await unknown.json()) as any).error).toBe("job_not_found");
    const unauthorised = await fetch(`http://127.0.0.1:${atOnce.port}/v1/jobs/${jobA}/resume`, { method: "POST" });
    expect(unauthorised.status).toBe(401);
    expect((await a.get(`/v1/jobs/${jobA}`)).state).toBe("interrupted");
  });

  it("M42-AC4: resume discards uncommitted work, restarts the interrupted task from the last commit, then the queue proceeds", async () => {
    const first = held();
    queues.action.push(first.reply, finish);
    const before = calls.length;

    const res = await a.post(`/v1/jobs/${jobA}/resume`);
    expect(res.status).toBe(200);
    const resumed = (await res.json()) as any;
    expect(resumed.state).toBe("running");
    expect(resumed.stage).toBe("working");
    expect(resumed.current_task).toBe(1);
    expect(resumed.decisions.at(-1)).toMatchObject({ kind: "resume" });
    expect(resumed.events.map((e: any) => e.kind)).toContain("resumed");
    expect((await a.get(`/v1/jobs/${jobB}`)).state).toBe("queued");

    // the interrupted task restarted on a clean worktree at the last commit
    await until(() => first.arrived, "A's restarted worker turn");
    expect(existsSync(join(wtA, "src/bye.ts"))).toBe(false);
    expect(readFileSync(join(wtA, "src/greet.ts"), "utf-8")).toBe(GREET_LOUD);
    expect(git(wtA, "rev-parse", "HEAD").out).toBe(headA);
    expect(git(wtA, "status", "--porcelain").out).toBe("");
    first.release(edit("src/bye.ts", "", BYE));

    const done = await a.waitUntil(jobA, (j) => j.state !== "running", "A to finish");
    expect(done.state).toBe("ready_for_sign_off");

    // only task 2 was asked for again: no plan, no step definitions, no worker turn for task 1
    expect(callsAfter(before, "tasks")).toEqual([]);
    expect(callsAfter(before, "files").every((c) => jobIdIn(c.text) !== jobA)).toBe(true);
    const workerTurns = callsAfter(before, "action");
    expect(workerTurns.length).toBeGreaterThanOrEqual(2);
    expect(workerTurns.slice(0, 2).every((c) => c.text.includes("Goal: add a farewell"))).toBe(true);
    expect(workerTurns.slice(0, 2).some((c) => c.text.includes("Goal: shout the greeting"))).toBe(false);
    expect(workerTurns[0].text).toContain("(new file, does not exist yet)");
    expect(done.events.filter((e: any) => e.kind === "task_committed").map((e: any) => e.detail)).toEqual([
      expect.stringMatching(/^task 1: /),
      expect.stringMatching(/^task 2: /),
    ]);
    const log = git(wtA, "log", "--format=%s").out.split("\n");
    expect(log.filter((s) => s.startsWith("ken-code: task 1:"))).toHaveLength(1);
    expect(log.filter((s) => s.startsWith("ken-code: task 2:"))).toHaveLength(1);
    expect(log.filter((s) => s === "ken-code: checks frozen")).toHaveLength(1);
    expect(readFileSync(join(wtA, "src/bye.ts"), "utf-8")).toBe(BYE);

    // start at once: B starts now that A has left "running"
    const startedB = await a.waitUntil(jobB, (j) => j.state !== "queued", "B to start");
    expect(["running", "stuck"]).toContain(startedB.state);
    await a.waitUntil(jobB, (j) => j.state === "stuck", "B stuck on default replies");
  }, 240000);

  it("M42-AC4: throwing an interrupted job away deletes its worktree and branch; start at once then starts the next job", async () => {
    const c = await a.proposed();
    const d = await a.proposed();
    alreadySentBackOnce(dirs.atOnce.jobsDir, d);
    const hold = held();
    queues.files.push(hold.reply);
    expect((await a.approve(c)).state).toBe("running");
    expect((await a.approve(d)).state).toBe("queued");
    await until(() => hold.arrived, "C asking for step definitions");
    const wtC = (await a.get(`/v1/jobs/${c}`)).worktree.path;

    atOnce.stop(true);
    atOnce = start(dirs.atOnce);
    const interrupted = await a.get(`/v1/jobs/${c}`);
    expect(interrupted.state).toBe("interrupted");
    expect(interrupted.stage).toBe("checking");
    hold.release("{}");
    await a.all();
    await Bun.sleep(50);
    expect(await a.get(`/v1/jobs/${c}`)).toEqual(interrupted);
    expect((await a.get(`/v1/jobs/${d}`)).state).toBe("queued");

    const unconfirmed = await a.post(`/v1/jobs/${c}/throw-away`, {});
    expect(unconfirmed.status).toBe(400);
    expect((await a.get(`/v1/jobs/${c}`)).state).toBe("interrupted");
    expect((await a.get(`/v1/jobs/${d}`)).state).toBe("queued");

    const res = await a.post(`/v1/jobs/${c}/throw-away`, { confirm: true });
    expect(res.status).toBe(200);
    expect(((await res.json()) as any).state).toBe("thrown_away");
    expect(existsSync(wtC)).toBe(false);
    expect(branchExists(c)).toBe(false);
    expect(git(folder, "worktree", "list").out).not.toContain(wtC);
    expect((await a.get(`/v1/jobs/${d}`)).state).toBe("running");
    await a.waitUntil(d, (j) => j.state === "stuck", "D stuck on default replies");
  }, 240000);

  it("M42-AC3 and M42-AC4: every job keeps its state and record across a restart; run on my word waits for Run queue after a throw-away", async () => {
    // r: ready for sign-off
    const r = await b.proposed();
    queues.files.push(goodSteps);
    queues.tasks.push(JSON.stringify({ tasks: [shoutTask] }));
    queues.action.push(edit("src/greet.ts", "", GREET_LOUD), finish);
    expect((await b.approve(r)).state).toBe("queued");
    expect(((await (await b.post("/v1/jobs/run-queue")).json()) as any).started).toBe(r);
    expect((await b.waitUntil(r, (j) => j.state !== "running" && j.state !== "queued", "r ready")).state).toBe("ready_for_sign_off");

    // w waits for approval; x is running (held); q1 and q2 are queued behind it
    const w = await b.proposed();
    const x = await b.proposed();
    const q1 = await b.proposed();
    alreadySentBackOnce(dirs.onWord.jobsDir, q1);
    const q2 = await b.proposed();
    alreadySentBackOnce(dirs.onWord.jobsDir, q2);
    const hold = held();
    queues.files.push(hold.reply);
    expect((await b.approve(x)).state).toBe("queued");
    expect(((await (await b.post("/v1/jobs/run-queue")).json()) as any).started).toBe(x);
    await until(() => hold.arrived, "x asking for step definitions");
    expect((await b.approve(q1)).state).toBe("queued");
    expect((await b.approve(q2)).state).toBe("queued");
    const wtX = (await b.get(`/v1/jobs/${x}`)).worktree.path;

    const listBefore = (await b.get("/v1/jobs")).jobs as any[];
    const kept = [r, w, q1, q2];
    const bodiesBefore: Record<string, any> = {};
    for (const id of kept) bodiesBefore[id] = await b.get(`/v1/jobs/${id}`);
    const signOffBefore = await b.get(`/v1/jobs/${r}/sign-off`);
    expect(bodiesBefore[r].state).toBe("ready_for_sign_off");
    expect(bodiesBefore[w].state).toBe("waiting_for_you");
    expect(bodiesBefore[q1].state).toBe("queued");
    expect(bodiesBefore[q2].state).toBe("queued");

    onWord.stop(true);
    onWord = start(dirs.onWord);
    const xBody = await b.get(`/v1/jobs/${x}`);
    expect(xBody.state).toBe("interrupted");
    hold.release("{}");
    await b.all();
    await Bun.sleep(50);
    expect(await b.get(`/v1/jobs/${x}`)).toEqual(xBody);

    // M42-AC3: every other job and its record is unchanged, in the same list order
    for (const id of kept) expect(withoutWaitReason(await b.get(`/v1/jobs/${id}`))).toEqual(withoutWaitReason(bodiesBefore[id]));
    expect(await b.get(`/v1/jobs/${r}/sign-off`)).toEqual(signOffBefore);
    const listAfter = (await b.get("/v1/jobs")).jobs as any[];
    expect(listAfter.map((j) => j.id)).toEqual(listBefore.map((j) => j.id));
    expect(listAfter.filter((j) => j.id !== x).map(withoutWaitReason)).toEqual(listBefore.filter((j) => j.id !== x).map(withoutWaitReason));
    const queuedOrder = listAfter.filter((j) => j.state === "queued").sort((p, q) => (p.queued_at < q.queued_at ? -1 : 1)).map((j) => j.id);
    expect(queuedOrder).toEqual([q1, q2]);
    // FR228 (1): after the restart the interrupted job x is what q1 waits behind
    expect((await b.get(`/v1/jobs/${q1}`)).waiting_to_start_because).toBe(`job ${x} (demo) is interrupted`);

    // resume is refused for a job waiting for the owner
    expect((await b.post(`/v1/jobs/${w}/resume`)).status).toBe(409);

    // throw x away: worktree and branch go, and in run-on-my-word nothing starts until Run queue
    const callsBefore = calls.length;
    const res = await b.post(`/v1/jobs/${x}/throw-away`, { confirm: true });
    expect(res.status).toBe(200);
    expect(existsSync(wtX)).toBe(false);
    expect(branchExists(x)).toBe(false);
    for (let i = 0; i < 3; i++) {
      expect((await b.get(`/v1/jobs/${q1}`)).state).toBe("queued");
      expect((await b.get(`/v1/jobs/${q2}`)).state).toBe("queued");
    }
    expect(calls.length).toBe(callsBefore);

    const run = (await (await b.post("/v1/jobs/run-queue")).json()) as any;
    expect(run.started).toBe(q1);
    expect(run.queued).toEqual([q2]);
    await b.waitUntil(q2, (j) => j.state === "stuck", "q2 stuck on default replies");
    expect((await b.get(`/v1/jobs/${q1}`)).state).toBe("stuck");
  }, 400000);
});
