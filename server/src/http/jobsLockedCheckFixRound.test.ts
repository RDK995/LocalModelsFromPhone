import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import type { TaskLimits } from "../jobs/jobs";

/**
 * M51zzu-AC2 (AC80 (c), FR67 amended 2026-10-24): a locked-check send-back that fires during an FR72 fix round (the owner sent the
 * job back from sign-off with a note), or after an FR71 stuck send-back with a note, keeps the work the owner already reviewed: the
 * branch goes back to the commit at which that round began, not to the job's starting commit. The rewrite's red gate still runs
 * against the job's starting commit; planning then plans the owner's asked-for changes as before. Also after a stop and resume in
 * the middle of such a rewrite. Through the server API with a scripted fake Ollama.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-locked-fix-round-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<string | (() => string | Promise<string>)> = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(JSON.parse(JSON.stringify(request)));
    const next = replies.shift();
    return (async function* () {
      const content = typeof next === "function" ? await next() : next ?? "{}";
      yield { message: { role: "assistant", content }, done: true };
    })();
  },
} as unknown as OllamaStateClient;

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

let clockMs = 0;
const configFile = join(base, "projects.json");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => servers.forEach((s) => s.stop(true)));

function serverWith(name: string, limits: TaskLimits) {
  const server = createServer({
    ollama: fakeOllama,
    port: 0,
    projects: { configFile },
    jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, `jobs-${name}`), worktreesDir: join(base, `wt-${name}`), taskLimits: { clock: () => clockMs, ...limits } },
  });
  servers.push(server);
  const port = () => server.port;
  return {
    post: (path: string, body?: unknown) =>
      fetch(`http://127.0.0.1:${port()}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
    get: (path: string) => fetch(`http://127.0.0.1:${port()}${path}`, { headers: auth }),
  };
}
type Api = ReturnType<typeof serverWith>;

async function waitUntil(api: Api, id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 400000;
  for (;;) {
    const job = (await (await api.get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-6), job.model_calls.slice(-3)])}`);
    await Bun.sleep(50);
  }
}
const settled = (api: Api, id: string) =>
  waitUntil(api, id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off" || (j.state === "waiting_for_you" && j.waiting_for !== null), "stuck, ready or waiting");

const shoutOnly = JSON.stringify({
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
const SHOUT_STEPS = `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`;
const stepsReply = (content: string) => JSON.stringify({ files: [{ path: "features/steps/shout.steps.ts", content }] });
const goodSteps = stepsReply(SHOUT_STEPS);
const rewrittenSteps = stepsReply(`// rewritten after the send-back\n${SHOUT_STEPS}`);

const task = (goal: string, scenarios = ["Shout at Ann"]) => ({ goal, files: ["src/greet.ts"], unit_test_command: "bun test", scenarios });
const planOf = (...tasks: ReturnType<typeof task>[]) => JSON.stringify({ tasks });
const edit = (content: string) => JSON.stringify({ action: "edit", path: "src/greet.ts", content });
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const GREET_POLISHED = `// polished after the owner's note\n${GREET_LOUD}`;
/** Loud, but forgets the upper case: "Shout at Ann" fails; the kit's unit test still passes. */
const GREET_BROKEN = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name}!` : `Hello, ${name}!`;\n}\n";
const finish = JSON.stringify({ action: "finish", summary: "done" });
const finishWith = (summary: string) => JSON.stringify({ action: "finish", summary });
const read = JSON.stringify({ action: "read", path: "src/greet.ts", start_line: 1, end_line: 2 });

const NOTE = "Keep the shout, and add a comment that says the greeting was polished.";
/**
 * The fix round's task fails "Shout at Ann" at the scenario check on attempts 1, 2 and 3 (the fresh retry starts from the reviewed
 * code, which shouts, so it breaks the code again): the locked step definitions are sent back.
 */
const roundFailsOnShout = [
  planOf(task("polish the greeting")),
  edit(GREET_BROKEN), finish, // attempt 1
  finish, finish, // attempt 2
  edit(GREET_BROKEN), finishWith("greet shouts already; the step definition must be wrong"), // attempt 3: fresh retry
];
/** After the rewrite the work starts over: one plan, one task that keeps the shout and polishes the code. */
const startOver = [planOf(task("polish the greeting again")), edit(GREET_POLISHED), finish];

async function readyJob(api: Api): Promise<any> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shoutOnly);
  const job = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(api, job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(goodSteps, planOf(task("shout the greeting")), edit(GREET_LOUD), finish);
  expect((await api.post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  const ready = await settled(api, job.id);
  expect(ready.state).toBe("ready_for_sign_off");
  return ready;
}

function git(cwd: string, args: string[]): { code: number; out: string } {
  const r = Bun.spawnSync(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  return { code: r.exitCode ?? 1, out: new TextDecoder().decode(r.stdout).trim() };
}
const subjects = (cwd: string, from: string) => git(cwd, ["log", "--reverse", "--format=%s", `${from}..HEAD`]).out.split("\n").filter(Boolean);
const isAncestor = (cwd: string, commit: string) => git(cwd, ["merge-base", "--is-ancestor", commit, "HEAD"]).code === 0;
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const userText = (r: any) => r.messages.filter((m: any) => m.role === "user").map((m: any) => m.content).join("\n\n");
const planRequests = () => requests.filter((r) => r.format?.properties?.tasks);
const stepDefinitionRequests = () => requests.filter((r) => r.format?.properties?.files);

/** The reviewed work stays: the round's starting commit is on the branch, with the reviewed task commit, then the rewrite and the new task. */
function expectReviewedWorkKept(job: any, roundBase: string): void {
  const wt = job.worktree.path;
  expect(job.locked_check_send_backs.length).toBe(1);
  const sent = job.locked_check_send_backs[0];
  expect(sent.round_base).toBe(roundBase);
  // nothing after the round's start was committed (every attempt failed), so nothing was discarded; the reviewed commits are not listed
  expect(sent.discarded_commits).toEqual([]);
  expect(sent.replaced_files).toEqual(["features/steps/shout.steps.ts"]);
  expect(isAncestor(wt, roundBase)).toBe(true);
  const log = subjects(wt, job.worktree.base_commit);
  expect(log[0]).toBe("ken-code: checks frozen");
  expect(log[1]).toBe("ken-code: task 1: shout the greeting");
  expect(subjects(wt, roundBase)).toEqual(["ken-code: checks frozen", "ken-code: task 1: polish the greeting again"]);
  expect(job.frozen_checks.commit).toBe(git(wt, ["rev-parse", "HEAD~1"]).out);
  expect(readFileSync(join(wt, "features/steps/shout.steps.ts"), "utf-8")).toContain("rewritten after the send-back");
  expect(readFileSync(join(wt, "src/greet.ts"), "utf-8")).toBe(GREET_POLISHED);
  expect(git(wt, ["status", "--porcelain"]).out).toBe("");
  // the rewrite's red gate ran against the job's starting commit, where "Shout at Ann" fails as a new scenario must
  const gates = job.events.filter((e: any) => e.kind === "red_gate");
  expect(gates[gates.length - 1].detail).toBe("attempt 1: passed");
  expect(kinds(job).filter((k) => k === "checks_frozen").length).toBe(2);
  // planning then plans the owner's asked-for changes as before
  const plans = planRequests();
  expect(userText(plans[plans.length - 1])).toContain(NOTE);
  expect(job.plan.tasks.map((t: any) => t.goal)).toEqual(["polish the greeting again"]);
}

describe("M51zzu-AC2: a locked-check send-back during a fix round starts over from that round's starting commit", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("sent back from sign-off with a note: the branch goes back to the reviewed head, not to the job's starting commit", async () => {
    const api = serverWith("signoff", { taskTurnCap: 2, taskWallMs: 600_000 });
    const ready = await readyJob(api);
    const reviewed = ready.sign_off.head_commit as string;
    expect(reviewed).not.toBe(ready.worktree.base_commit);

    replies.length = 0;
    replies.push(...roundFailsOnShout, rewrittenSteps, ...startOver);
    requests.length = 0;
    expect((await api.post(`/v1/jobs/${ready.id}/send-back`, { note: NOTE })).status).toBe(200);
    const job = await settled(api, ready.id);
    expect(job.state).toBe("ready_for_sign_off");
    expect(job.decisions.filter((d: any) => d.kind === "send_back")[0].base_commit).toBe(reviewed);
    expectReviewedWorkKept(job, reviewed);
    expect(replies.length).toBe(0);
  }, 600000);

  it("sent back from stuck with a note: the branch goes back to the commit the stuck job had reached", async () => {
    const api = serverWith("stuck", { taskTurnCap: 2, taskWallMs: 600_000, jobBudgetMs: 1_000_000 });
    replies.length = 0;
    replies.push(JSON.stringify({ questions: [] }), shoutOnly);
    const created = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    await waitUntil(api, created.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    // task 1 is committed; task 2 runs out of the job time budget, so the job becomes stuck with task 1's commit on the branch
    replies.push(goodSteps, planOf(task("shout the greeting"), task("tidy the greeting")), edit(GREET_LOUD), finish, () => {
      clockMs += 2_000_000;
      return read;
    });
    expect((await api.post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);
    const stuck = await settled(api, created.id);
    expect(stuck.state).toBe("stuck");
    const reached = git(stuck.worktree.path, ["rev-parse", "HEAD"]).out;
    expect(subjects(stuck.worktree.path, stuck.worktree.base_commit)).toEqual(["ken-code: checks frozen", "ken-code: task 1: shout the greeting"]);

    replies.length = 0;
    replies.push(...roundFailsOnShout, rewrittenSteps, ...startOver);
    requests.length = 0;
    expect((await api.post(`/v1/jobs/${created.id}/send-back`, { note: NOTE })).status).toBe(200);
    const job = await settled(api, created.id);
    expect(job.state).toBe("ready_for_sign_off");
    expect(job.decisions.filter((d: any) => d.kind === "send_back")[0].base_commit).toBe(reached);
    expectReviewedWorkKept(job, reached);
    expect(replies.length).toBe(0);
  }, 600000);

  it("stopped in the middle of the rewrite in a fix round and resumed: the work resumes from the round's starting commit", async () => {
    const api = serverWith("resume", { taskTurnCap: 2, taskWallMs: 600_000 });
    const ready = await readyJob(api);
    const reviewed = ready.sign_off.head_commit as string;

    let held = false;
    let release: (reply: string) => void = () => {};
    const hold = () =>
      new Promise<string>((resolve) => {
        held = true;
        release = resolve;
      });
    replies.length = 0;
    replies.push(...roundFailsOnShout, hold);
    requests.length = 0;
    expect((await api.post(`/v1/jobs/${ready.id}/send-back`, { note: NOTE })).status).toBe(200);
    const deadline = Date.now() + 400000;
    for (; !held; ) {
      if (Date.now() > deadline) throw new Error("the rewrite writer was never called");
      await Bun.sleep(50);
    }
    expect((await api.post(`/v1/jobs/${ready.id}/stop`)).status).toBe(200);
    release("{}");
    const stopped = await waitUntil(api, ready.id, (j) => j.state === "stopped", "stopped");
    expect(stopped.locked_check_send_backs.length).toBe(1);
    expect(stopped.locked_check_send_backs[0].round_base).toBe(reviewed);
    await Bun.sleep(300);

    replies.length = 0;
    replies.push(rewrittenSteps, ...startOver);
    requests.length = 0;
    expect((await api.post(`/v1/jobs/${ready.id}/resume`)).status).toBe(200);
    const job = await settled(api, ready.id);
    expect(job.state).toBe("ready_for_sign_off");
    const writes = stepDefinitionRequests();
    expect(writes.length).toBe(1);
    expect(userText(writes[0])).toContain("REWRITE OF LOCKED STEP DEFINITIONS");
    expect(userText(writes[0])).toContain('assert.equal(loud("Ann", true), expected);');
    expectReviewedWorkKept(job, reviewed);
    expect(replies.length).toBe(0);
  }, 600000);
});
