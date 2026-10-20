import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-plan-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield {
        message: { role: "assistant", content, thinking: "hmm" },
        done: true,
        load_duration: 11,
        prompt_eval_count: 22,
        prompt_eval_duration: 33,
        eval_count: 44,
        eval_duration: 55,
      };
    })();
  },
} as unknown as OllamaStateClient;

// FR41 log lines go to console.log as JSON; keep them, pass nothing else through quietly.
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
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
// FR71 (M45): one attempt per task, so a failing task makes the job stuck at once, as these tests were written to show.
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 1 } } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}`);
    await Bun.sleep(50);
  }
}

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
      // red until src/greet.ts gets a loud mode: greet(name, true) must shout
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const planOf = (task: object) => JSON.stringify({ tasks: [task] });
const goodTask = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] };
const goodPlan = planOf(goodTask);
// a short or new file is rewritten whole (FR68): an empty search means the whole new text
const edit = (path: string, search: string, replace: string) =>
  JSON.stringify(search === "" ? { action: "edit", path, content: replace } : { action: "edit", path, search, replace });
const finish = JSON.stringify({ action: "finish", summary: "done" });
/** The edit that makes the "Shout at Ann" scenario pass while the unit test still passes. */
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fix = edit("src/greet.ts", "", GREET_LOUD);

/** Create a job, approve it, script the replies from the step definitions on. Returns the job id. */
async function approved(afterApprove: string[]): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(goodSteps, ...afterApprove);
  requests.length = 0;
  logLines.length = 0;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const planRequests = () => requests.filter((r) => r.format?.properties?.tasks);
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const kinds = (job: any) => job.events.map((e: any) => e.kind);

describe("planning and worker turns", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M40a-AC1: a valid plan is accepted; the worker's edit lands in the worktree; the job reaches tasks_checked", async () => {
    const id = await approved([goodPlan, fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(job.state).toBe("ready_for_sign_off");
    expect(kinds(job)).toEqual(expect.arrayContaining(["checks_frozen", "plan_accepted", "task_checked", "tasks_checked"]));
    expect(job.plan.tasks).toEqual([goodTask]);
    expect(job.current_task).toBe(0);
    expect(readFileSync(join(job.worktree.path, "src/greet.ts"), "utf-8")).toContain("HELLO");
    // the frozen checks and the passing task are the only two commits on top of the base commit
    expect(Bun.spawnSync(["git", "rev-parse", "HEAD~2"], { cwd: job.worktree.path }).stdout.toString().trim()).toBe(job.worktree.base_commit);
    // planning is asked with thinking off (FR81); the plan request names the scenario and the project files
    const [p] = planRequests();
    expect(p.think).toBe(false);
    expect(p.messages[1].content).toContain("Shout at Ann");
    expect(p.messages[1].content).toContain("src/greet.ts");
    // every worker request has the worker settings, and every worker call carries FR41's fields
    const workers = workerRequests();
    expect(workers.length).toBe(2);
    for (const w of workers) {
      expect(w.think).toBe(false);
      expect(w.keep_alive).toBe(-1);
      expect(w.options.num_predict).toBe(JOB_NUM_PREDICT);
      expect(w.options.num_ctx).toBe(JOB_NUM_CTX);
    }
    const workerLogs = logLines.filter((l) => l.step === "worker");
    expect(workerLogs.map((l) => l.attempt)).toEqual([1, 2]);
    for (const l of workerLogs) {
      expect(l).toMatchObject({
        think: false,
        load_duration: 11,
        prompt_eval_count: 22,
        prompt_eval_duration: 33,
        eval_count: 44,
        eval_duration: 55,
        thinking_chars: 3,
      });
      expect(typeof l.wall_ms).toBe("number");
    }
    expect(logLines.find((l) => l.step === "plan")).toMatchObject({ think: false, attempt: 1, thinking_chars: 3 });
  }, 240000);

  const badPlans: Array<[string, string, string]> = [
    ["an uncovered approved scenario", planOf({ ...goodTask, scenarios: [] }), 'The approved scenario "Shout at Ann" is not covered'],
    ["a file outside the project", planOf({ ...goodTask, files: ["../outside.ts"] }), "../outside.ts"],
    ["an absolute path", planOf({ ...goodTask, files: ["/etc/hosts"] }), "/etc/hosts"],
    ["a task with 3 files", planOf({ ...goodTask, files: ["a.ts", "b.ts", "c.ts"] }), "lists 3 files"],
    ["a reply that is not JSON", "here is my plan", "not JSON"],
  ];
  for (const [name, bad, reason] of badPlans) {
    it(`M40a-AC1: ${name} is rejected and re-planned with the reason; a second bad plan makes the job stuck`, async () => {
      const id = await approved([bad, bad]);
      const job = await waitUntil(id, (j) => j.state === "stuck", "stuck");
      const plans = planRequests();
      expect(plans.length).toBe(3);
      expect(plans[0].messages[1].content).not.toContain("rejected");
      expect(plans[1].messages[1].content).toContain(reason);
      expect(kinds(job).filter((k: string) => k === "plan_rejected").length).toBe(3);
      expect(job.model_calls.filter((c: any) => c.step === "plan" && c.outcome === "invalid").length).toBe(3);
      expect(job.events.at(-1)).toMatchObject({ kind: "stuck" });
      expect(job.events.at(-1).detail).toContain("plan was rejected");
      expect(job.plan).toBeNull();
      expect(workerRequests().length).toBe(0);
    }, 240000);
  }

  it("M40a-AC1: a bad plan followed by a good one is accepted", async () => {
    const id = await approved([goodPlan.replace("Shout at Ann", "Nope"), goodPlan, fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(kinds(job)).toEqual(expect.arrayContaining(["plan_rejected", "plan_accepted"]));
  }, 240000);

  it("M40a-AC1: an edit to a file outside the task's list is rejected, the file is unchanged, and the rejection reaches the next worker request", async () => {
    const id = await approved([goodPlan, edit("src/greet.test.ts", "", "export const hacked = 1;\n"), fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    expect(readFileSync(join(job.worktree.path, "src/greet.test.ts"), "utf-8")).not.toContain("hacked");
    const [first, second] = workerRequests();
    expect(JSON.stringify(first.messages)).not.toContain("Rejected");
    const lastUser = second.messages.at(-1);
    expect(lastUser.role).toBe("user");
    expect(lastUser.content).toContain('Rejected: "src/greet.test.ts" is not one of this task\'s files');
    expect(job.model_calls.filter((c: any) => c.step === "worker").map((c: any) => c.outcome)).toEqual(["invalid", "ok", "ok"]);
  }, 240000);

  it("an edit whose search text is not found exactly once, and a non-JSON reply, are rejected with the reason sent back", async () => {
    const id = await approved([planOf({ ...goodTask, files: ["src/greet.ts"] }), "oops", edit("src/greet.ts", "no such text", "x"), fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const w = workerRequests();
    expect(w[1].messages.at(-1).content).toContain("not JSON");
    expect(w[2].messages.at(-1).content).toContain("must be rewritten whole");
    expect(job.state).toBe("ready_for_sign_off");
  }, 240000);

  it("a task that never finishes within the turn cap makes the job stuck, naming the task", async () => {
    const id = await approved([goodPlan, ...Array.from({ length: 12 }, (_, i) => JSON.stringify({ action: "read", path: "src/greet.ts", start_line: i + 1, end_line: i + 1 }))]);
    const job = await waitUntil(id, (j) => j.state === "stuck", "stuck");
    expect(job.events.at(-1).detail).toContain("Task 1");
    expect(job.events.at(-1).detail).toContain("12 turns");
    expect(job.stage).toBe("working");
  }, 240000);
});
