import { describe, it, expect, afterAll } from "bun:test";
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { readProjectsConfig } from "../jobs/projects";

/**
 * FR73 / M46-AC2: Stop on a running job. The in-flight step is aborted, the worktree goes back to its last
 * commit (the current task's uncommitted work, untracked files included, is discarded), committed tasks
 * are kept, and the job is "stopped": it no longer counts as running, and it holds the queue until it is
 * resumed (from the task that was in progress) or thrown away (with confirmation).
 */

const base = mkdtempSync(join(tmpdir(), "jobs-stop-"));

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
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const BYE = "export function bye(name: string): string {\n  return `Bye, ${name}!`;\n}\n";

/**
 * Scripted fake Ollama, one reply queue per kind of job request (told apart by the JSON schema asked for);
 * a request without a schema is a chat reply and answers "ok". A queued reply may be a function, called
 * when the request arrives, so a test can hold the call open. The fake ignores the abort signal on
 * purpose: a stopped job must not depend on the model call ending.
 */
type Kind = "questions" | "scenarios" | "files" | "tasks" | "action";
type Reply = string | (() => string | Promise<string>);
const queues: Record<Kind, Reply[]> = { questions: [], scenarios: [], files: [], tasks: [], action: [] };
const defaults: Record<Kind, string> = { questions: JSON.stringify({ questions: [] }), scenarios: shout, files: "{}", tasks: "{}", action: "{}" };
const calls: Array<{ kind: Kind; text: string }> = [];
const kindOf = (request: any): Kind =>
  (["questions", "scenarios", "files", "tasks", "action"] as Kind[]).find((k) => k in (request.format?.properties ?? {})) ?? "action";
const MODEL = "m";
const fakeOllama = {
  chat: (request: any) => {
    if (!request.format) {
      return (async function* () {
        yield { message: { role: "assistant", content: "ok" }, done: true };
      })();
    }
    const kind = kindOf(request);
    calls.push({ kind, text: JSON.stringify(request.messages) });
    const next = queues[kind].shift() ?? defaults[kind];
    const content = Promise.resolve(typeof next === "function" ? next() : next);
    return (async function* () {
      yield { message: { role: "assistant", content: await content }, done: true };
    })();
  },
  tags: async () => ({ models: [{ name: MODEL, size: 1, details: {} }] }),
  ps: async () => ({ models: [{ name: MODEL }] }),
  load: async () => {},
  unload: async () => {},
  show: async () => ({ capabilities: ["completion", "tools"] }),
} as unknown as OllamaStateClient;
const callsAfter = (n: number, kind: Kind) => calls.slice(n).filter((c) => c.kind === kind);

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
const server = createServer({
  ollama: fakeOllama,
  researchModel: MODEL,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir: join(base, "wt") },
});
afterAll(() => {
  server.stop(true);
  for (const g of gates) g.resolve("{}");
  console.log = realLog;
  rmSync(base, { recursive: true, force: true });
});

const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = async (path: string) => (await (await fetch(url(path), { headers: auth })).json()) as any;
const until = async (ok: () => boolean | Promise<boolean>, what: string) => {
  const deadline = Date.now() + 200000;
  while (!(await ok())) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await Bun.sleep(20);
  }
};
const waitUntil = async (id: string, ok: (job: any) => boolean, what: string): Promise<any> => {
  let job: any = null;
  await until(async () => ok((job = await get(`/v1/jobs/${id}`))), `${what} (job ${job?.state}/${job?.stage})`);
  return job;
};
const proposed = async (): Promise<string> => {
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  return job.id;
};
/** FR131: the job is recorded as already sent back once for untestable checks, so its first exhaustion of the 4 attempts makes it stuck. */
function alreadySentBackOnce(id: string): void {
  const file = join(base, "jobs", `${id}.json`);
  const stored = JSON.parse(readFileSync(file, "utf-8"));
  stored.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  writeFileSync(file, JSON.stringify(stored));
}
const approve = async (id: string) => (await (await post(`/v1/jobs/${id}/approve`)).json()) as any;
const chat = () => post("/v1/chat", { model: MODEL, messages: [{ role: "user", content: "hi" }] });

let folder = "";
const git = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe" });
  return { code: r.exitCode, out: r.stdout.toString().trim() };
};
const branchExists = (id: string) => git(folder, "branch", "--list", `ken-code/${id}`).out !== "";

/** A held model call: `arrived` once the request came in; `release` answers it. */
const held = () => {
  const g = gate();
  const h = {
    arrived: false,
    reply: (() => {
      h.arrived = true;
      return g.promise;
    }) as Reply,
    release: (content: string) => g.resolve(content),
  };
  return h;
};

describe("stopping a running job (FR73, M46-AC2)", () => {
  let jobA = "";
  let jobB = "";
  let wtA = "";
  let headA = "";
  let stoppedBody: any = null;
  const holdA = held();

  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = readProjectsConfig(configFile).projects[0].folder;
  }, 240000);

  it("Stop during task 2 discards its uncommitted work, keeps task 1's commit, frees chat, and the queue waits", async () => {
    jobA = await proposed();
    jobB = await proposed();
    alreadySentBackOnce(jobB);
    queues.files.push(goodSteps);
    queues.tasks.push(JSON.stringify({ tasks: [shoutTask, farewellTask] }));
    queues.action.push(edit("src/greet.ts", GREET_LOUD), finish, holdA.reply);
    expect((await approve(jobA)).state).toBe("running");
    expect((await approve(jobB)).state).toBe("queued");

    // A is held in its first worker turn of task 2, with task 1 committed
    await until(() => holdA.arrived, "A's first worker turn on task 2");
    const running = await get(`/v1/jobs/${jobA}`);
    expect(running.state).toBe("running");
    expect(running.stage).toBe("working");
    expect(running.current_task).toBe(1);
    wtA = running.worktree.path;
    headA = git(wtA, "rev-parse", "HEAD").out;
    expect(git(wtA, "log", "--format=%s").out).toContain("ken-code: task 1: shout the greeting");
    // task 2's uncommitted work: a new untracked file and a tracked edit
    writeFileSync(join(wtA, "src/bye.ts"), "export const half = 1;\n");
    appendFileSync(join(wtA, "src/greet.ts"), "// half done\n");
    expect(git(wtA, "status", "--porcelain").out).not.toBe("");
    const refused = await chat();
    expect(refused.status).toBe(409);
    expect(((await refused.json()) as any).error).toBe("job_running");

    const res = await post(`/v1/jobs/${jobA}/stop`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.state).toBe("stopped");
    expect(body.stage).toBe("working");
    expect(body.current_task).toBe(1);
    expect(body.events.at(-1)).toMatchObject({ kind: "stopped" });
    expect(body.decisions.at(-1)).toMatchObject({ kind: "stop" });

    // once the aborted step has settled, the worktree is clean at the task-1 commit
    // (polled without optional locks: a plain `git status` takes the index lock the reset needs)
    await until(() => git(wtA, "--no-optional-locks", "status", "--porcelain").out === "", "the worktree reset");
    expect(existsSync(join(wtA, "src/bye.ts"))).toBe(false);
    expect(readFileSync(join(wtA, "src/greet.ts"), "utf-8")).toBe(GREET_LOUD);
    expect(git(wtA, "rev-parse", "HEAD").out).toBe(headA);
    expect(git(folder, "rev-parse", `ken-code/${jobA}`).out).toBe(headA);
    stoppedBody = await get(`/v1/jobs/${jobA}`);
    expect(stoppedBody.state).toBe("stopped");

    // the job no longer counts as running: chat is allowed again
    const allowed = await chat();
    expect(allowed.status).toBe(200);
    await allowed.text();

    // a stopped job holds the queue
    for (let i = 0; i < 3; i++) expect((await get(`/v1/jobs/${jobB}`)).state).toBe("queued");
    expect(((await (await post("/v1/jobs/run-queue")).json()) as any).started).toBeNull();
    expect((await get(`/v1/jobs/${jobB}`)).state).toBe("queued");
  }, 240000);

  it("a step that finishes after Stop neither overwrites the stopped record nor commits", async () => {
    const before = calls.length;
    holdA.release(finish);
    await Bun.sleep(300);
    expect(await get(`/v1/jobs/${jobA}`)).toEqual(stoppedBody);
    expect(git(wtA, "rev-parse", "HEAD").out).toBe(headA);
    expect(git(wtA, "status", "--porcelain").out).toBe("");
    expect(calls.length).toBe(before);
    expect((await get(`/v1/jobs/${jobB}`)).state).toBe("queued");
  });

  it("Stop on a job that is not running is 409 wrong_state; an unknown job is 404", async () => {
    for (const id of [jobA, jobB]) {
      const res = await post(`/v1/jobs/${id}/stop`);
      expect(res.status).toBe(409);
      expect(((await res.json()) as any).error).toBe("wrong_state");
    }
    const unknown = await post("/v1/jobs/no-such-job/stop");
    expect(unknown.status).toBe(404);
    expect(((await unknown.json()) as any).error).toBe("job_not_found");
    expect((await get(`/v1/jobs/${jobA}`)).state).toBe("stopped");
    expect((await get(`/v1/jobs/${jobB}`)).state).toBe("queued");
  });

  it("resume runs from task 2 without redoing task 1, then the queue proceeds", async () => {
    queues.action.push(edit("src/bye.ts", BYE), finish);
    const before = calls.length;
    const res = await post(`/v1/jobs/${jobA}/resume`);
    expect(res.status).toBe(200);
    const resumed = (await res.json()) as any;
    expect(resumed.state).toBe("running");
    expect(resumed.stage).toBe("working");
    expect(resumed.current_task).toBe(1);
    expect(resumed.decisions.at(-1)).toMatchObject({ kind: "resume" });

    const done = await waitUntil(jobA, (j) => j.state !== "running", "A to finish");
    expect(done.state).toBe("ready_for_sign_off");
    expect(callsAfter(before, "tasks")).toEqual([]);
    expect(callsAfter(before, "files")).toEqual([]);
    const workerTurns = callsAfter(before, "action");
    expect(workerTurns.length).toBe(2);
    expect(workerTurns.every((c) => c.text.includes("Goal: add a farewell"))).toBe(true);
    expect(workerTurns[0].text).toContain("(new file, does not exist yet)");
    expect(done.events.filter((e: any) => e.kind === "task_committed").map((e: any) => e.detail)).toEqual([
      expect.stringMatching(/^task 1: /),
      expect.stringMatching(/^task 2: /),
    ]);
    // task 1's commit is unchanged and is the parent of task 2's
    expect(git(wtA, "rev-parse", "HEAD~1").out).toBe(headA);
    const log = git(wtA, "log", "--format=%s").out.split("\n");
    expect(log.filter((s) => s.startsWith("ken-code: task 1:"))).toHaveLength(1);
    expect(log.filter((s) => s.startsWith("ken-code: task 2:"))).toHaveLength(1);
    expect(readFileSync(join(wtA, "src/bye.ts"), "utf-8")).toBe(BYE);

    // start at once: B starts now that A has left "running", and gets stuck on default replies
    await waitUntil(jobB, (j) => j.state === "stuck", "B stuck on default replies");
  }, 240000);

  it("a stopped job is thrown away only with confirmation: worktree and branch deleted; the queue then proceeds", async () => {
    const c = await proposed();
    const d = await proposed();
    alreadySentBackOnce(d);
    const hold = held();
    queues.files.push(goodSteps);
    queues.tasks.push(JSON.stringify({ tasks: [shoutTask] }));
    queues.action.push(hold.reply);
    expect((await approve(c)).state).toBe("running");
    expect((await approve(d)).state).toBe("queued");
    await until(() => hold.arrived, "C's first worker turn");
    const wtC = (await get(`/v1/jobs/${c}`)).worktree.path;
    writeFileSync(join(wtC, "src/greet.ts"), "// half done\n");

    const stopped = await post(`/v1/jobs/${c}/stop`);
    expect(stopped.status).toBe(200);
    expect(((await stopped.json()) as any).state).toBe("stopped");

    const unconfirmed = await post(`/v1/jobs/${c}/throw-away`, {});
    expect(unconfirmed.status).toBe(400);
    expect(((await unconfirmed.json()) as any).error).toBe("confirmation_required");
    expect((await get(`/v1/jobs/${c}`)).state).toBe("stopped");
    expect(existsSync(wtC)).toBe(true);
    expect(branchExists(c)).toBe(true);
    expect((await get(`/v1/jobs/${d}`)).state).toBe("queued");

    const res = await post(`/v1/jobs/${c}/throw-away`, { confirm: true });
    expect(res.status).toBe(200);
    const thrown = (await res.json()) as any;
    expect(thrown.state).toBe("thrown_away");
    expect(thrown.decisions.at(-1)).toMatchObject({ kind: "throw_away" });
    expect(existsSync(wtC)).toBe(false);
    expect(branchExists(c)).toBe(false);
    expect(git(folder, "worktree", "list").out).not.toContain(wtC);

    // the held step finishing now changes nothing
    hold.release(finish);
    await Bun.sleep(200);
    expect((await get(`/v1/jobs/${c}`)).state).toBe("thrown_away");

    expect((await get(`/v1/jobs/${d}`)).state).not.toBe("queued");
    await waitUntil(d, (j) => j.state === "stuck", "D stuck on default replies");
  }, 240000);
});
