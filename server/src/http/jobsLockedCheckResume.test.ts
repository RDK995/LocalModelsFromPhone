import { describe, it, expect, afterAll } from "bun:test";
import { createHash } from "crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import type { TaskLimits } from "../jobs/jobs";

/**
 * M51zzq-T6 (review cycle 1): a job stopped while its locked step definitions are being rewritten, then resumed, gives the
 * resumed rewrite's step-definition writer the replaced files' original content, also for a task-1 send-back (no task commits
 * discarded); through the server API with a scripted fake Ollama. Tested with stop and resume (not a server restart).
 */

const base = mkdtempSync(join(tmpdir(), "jobs-locked-resume-"));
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

function serverWith(name: string, limits: TaskLimits, stepDefinitionReview = false) {
  const server = createServer({
    ollama: fakeOllama,
    port: 0,
    projects: { configFile },
    jobs: { scenarioReview: false, stepDefinitionReview, jobsDir: join(base, `jobs-${name}`), worktreesDir: join(base, `wt-${name}`), taskLimits: { clock: () => clockMs, ...limits } },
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

const scenario = (name: string, then: string) => ({
  name,
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: then }],
});
const shoutOnly = JSON.stringify({ feature: "Greeting", scenarios: [scenario("Shout at Ann", 'the greeting shouts "HELLO, ANN!"')] });
const shoutAndWhisper = JSON.stringify({
  feature: "Greeting",
  scenarios: [scenario("Shout at Ann", 'the greeting shouts "HELLO, ANN!"'), scenario("Whisper to Ann", 'the greeting whispers "hello, ann"')],
});
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const SHOUT_STEPS = `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`;
const stepsReply = (content: string) => JSON.stringify({ files: [{ path: "features/steps/shout.steps.ts", content }] });
const goodSteps = stepsReply(SHOUT_STEPS);
const REWRITTEN_STEPS = `// rewritten after the send-back\n${SHOUT_STEPS}`;
const rewrittenSteps = stepsReply(REWRITTEN_STEPS);
const BOTH_STEPS =
  `import { greet } from "../../src/greet.ts";\n${HEAD}const g = greet as (name: string, loud?: boolean, soft?: boolean) => string;\n` +
  `Then("the greeting shouts {string}", (expected: string) => {\n  assert.equal(g("Ann", true), expected);\n});\n` +
  `Then("the greeting whispers {string}", (expected: string) => {\n  assert.equal(g("Ann", false, true), expected);\n});\n`;
const bothSteps = stepsReply(BOTH_STEPS);
/** A rewrite that also writes a feature file: refused, it uses an attempt. */
const featureWrite = JSON.stringify({
  files: [
    { path: "features/steps/shout.steps.ts", content: SHOUT_STEPS },
    { path: "features/greeting-changed.feature", content: "Feature: Changed\n" },
  ],
});

const task = (goal: string, scenarios = ["Shout at Ann"]) => ({ goal, files: ["src/greet.ts"], unit_test_command: "bun test", scenarios });
const planOf = (...tasks: ReturnType<typeof task>[]) => JSON.stringify({ tasks });
const edit = (content: string) => JSON.stringify({ action: "edit", path: "src/greet.ts", content });
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
/** Loud, but forgets the upper case: "Shout at Ann" fails; the kit's unit test still passes. */
const GREET_BROKEN = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name}!` : `Hello, ${name}!`;\n}\n";
/** Whispers but shouts wrongly: only "Shout at Ann" fails. */
const GREET_WHISPER_ONLY =
  "export function greet(name: string, loud = false, soft = false): string {\n  if (soft) return `hello, ${name.toLowerCase()}`;\n  return loud ? `HELLO, ${name}!` : `Hello, ${name}!`;\n}\n";
/** Shouts but cannot whisper: only "Whisper to Ann" fails. */
const GREET_SHOUT_ONLY =
  "export function greet(name: string, loud = false, soft = false): string {\n  if (soft) return `Hello, ${name}!`;\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
/** Fails the typecheck. */
const GREET_TYPE_ERROR = 'export function greet(name: string, loud = false): string {\n  const n: number = name;\n  return loud ? "x" : `${n}`;\n}\n';
const finish = JSON.stringify({ action: "finish", summary: "done" });
const finishWith = (summary: string) => JSON.stringify({ action: "finish", summary });
const read = JSON.stringify({ action: "read", path: "src/greet.ts", start_line: 1, end_line: 2 });
/** One attempt (turn cap 2) whose two finishes both fail the checks. */
const failingAttempt = [finish, finish];

async function approved(api: Api, proposal: string, afterApprove: Array<string | (() => string | Promise<string>)>): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposal);
  const job = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(api, job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(...afterApprove);
  requests.length = 0;
  expect((await api.post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const stepDefinitionRequests = () => requests.filter((r) => r.format?.properties?.files);
const userText = (r: any) => r.messages.filter((m: any) => m.role === "user").map((m: any) => m.content).join("\n\n");

describe("M51zzq-T6: a resumed locked-check rewrite still gives the writer the replaced step files", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("a task-1 send-back stopped during the rewrite and resumed: the writer request carries the original step file and the work starts over", async () => {
    const api = serverWith("main", { taskTurnCap: 2, taskWallMs: 600_000 });
    let held = false;
    let release: (reply: string) => void = () => {};
    const hold = () =>
      new Promise<string>((resolve) => {
        held = true;
        release = resolve;
      });
    const id = await approved(api, shoutOnly, [
      goodSteps,
      planOf(task("shout the greeting")),
      edit(GREET_BROKEN), finish, // task 1 attempt 1
      ...failingAttempt, // attempt 2
      finish, finishWith("greet already shouts; the step definition must be wrong"), // attempt 3: fresh retry
      hold, // the rewrite's writer call, held until Stop has been posted
    ]);
    const deadline = Date.now() + 400000;
    for (; !held; ) {
      if (Date.now() > deadline) throw new Error("the rewrite writer was never called");
      await Bun.sleep(50);
    }
    expect((await api.post(`/v1/jobs/${id}/stop`)).status).toBe(200);
    release("{}");
    const stopped = await waitUntil(api, id, (j) => j.state === "stopped", "stopped");
    expect(stopped.locked_check_send_backs.length).toBe(1);
    expect(stopped.locked_check_send_backs[0].task).toBe(0);
    expect(stopped.locked_check_send_backs[0].discarded_commits).toEqual([]);
    expect(stopped.locked_check_send_backs[0].frozen_commit).toMatch(/^[0-9a-f]{40}$/);
    await Bun.sleep(300);

    replies.length = 0;
    replies.push(rewrittenSteps, planOf(task("shout again")), edit(GREET_LOUD), finish);
    requests.length = 0;
    expect((await api.post(`/v1/jobs/${id}/resume`)).status).toBe(200);
    const job = await settled(api, id);
    expect(job.state).toBe("ready_for_sign_off");

    const writes = stepDefinitionRequests();
    expect(writes.length).toBe(1);
    const asked = userText(writes[0]);
    expect(asked).toContain("REWRITE OF LOCKED STEP DEFINITIONS");
    expect(asked).toContain("--- features/steps/shout.steps.ts");
    expect(asked).toContain('assert.equal(loud("Ann", true), expected);');
    expect(asked).not.toContain("(its earlier content is not available after the restart)");

    // the work starts over: planning ran again after the resume, and the job ended cleanly
    expect(requests.filter((r) => r.format?.properties?.tasks).length).toBe(1);
    expect(kinds(job).filter((x) => x === "checks_frozen").length).toBe(2);
    expect(job.plan.tasks.map((t: any) => t.goal)).toEqual(["shout again"]);
    expect(readFileSync(join(job.worktree.path, "features/steps/shout.steps.ts"), "utf-8")).toContain("rewritten after the send-back");
    expect(replies.length).toBe(0);
  }, 600000);
});
