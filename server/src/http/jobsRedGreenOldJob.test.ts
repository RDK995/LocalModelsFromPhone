import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63p-AC4 (FR118, last sentence): "Jobs already started when this ships finish under the old rule."
 * A job whose stored record has no `task_rule` (made before the red/green change) keeps the old single flow,
 * even when the server now runs with the red/green option on. A job made through the routes with the option
 * on gets `task_rule: "red_green"` and a red stage.
 *
 * Built like jobsRedGreen.test.ts (scripted fake Ollama, temp git project) and jobsRestart.test.ts (a restart
 * is `server.stop(true)` and a new `createServer` on the same job store and worktrees).
 */

const base = mkdtempSync(join(tmpdir(), "jobs-redgreen-old-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

type Kind = "questions" | "scenarios" | "files" | "tasks" | "action";
type Reply = string | (() => string | Promise<string>);
const queues: Record<Kind, Reply[]> = { questions: [], scenarios: [], files: [], tasks: [], action: [] };
const defaults: Record<Kind, string> = { questions: JSON.stringify({ questions: [] }), scenarios: "{}", files: "{}", tasks: "{}", action: "{}" };
const requests: any[] = [];
const kindOf = (request: any): Kind =>
  (["questions", "scenarios", "files", "tasks", "action"] as Kind[]).find((k) => k in (request.format?.properties ?? {})) ?? "action";
const fakeOllama = {
  chat: (request: any) => {
    requests.push(request);
    const kind = kindOf(request);
    const next = queues[kind].shift() ?? (kind === "scenarios" ? shout : defaults[kind]);
    const content = Promise.resolve(typeof next === "function" ? next() : next);
    return (async function* () {
      yield { message: { role: "assistant", content: await content, thinking: "hmm" }, done: true, load_duration: 11, prompt_eval_count: 22, prompt_eval_duration: 33, eval_count: 44, eval_duration: 55 };
    })();
  },
} as unknown as OllamaStateClient;

// FR41 log lines go to console.log as JSON; keep the test output readable.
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
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const jobsOld = { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 3 } };
const jobsNew = { ...jobsOld, taskLimits: { taskAttemptCap: 3, redGreen: true } };
const start = (jobs: object) => createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: jobs as any });
let server = start(jobsOld);
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = async (path: string) => (await fetch(url(path), { headers: auth })).json() as Promise<any>;

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 200000;
  for (;;) {
    const job = await get(`/v1/jobs/${id}`);
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}`);
    await Bun.sleep(20);
  }
}

/** A reply that is held until released; `arrived` is set once the request came in. */
function held() {
  let release!: (content: string) => void;
  const gate = new Promise<string>((r) => (release = r));
  const h = {
    arrived: false,
    reply: (() => {
      h.arrived = true;
      return gate;
    }) as Reply,
    release,
  };
  return h;
}
async function until(ok: () => boolean, what: string) {
  const deadline = Date.now() + 200000;
  while (!ok()) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await Bun.sleep(20);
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
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const LOUD = "src/loud.test.ts";
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const FAILING_TEST = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n`;
// a short or new file is rewritten whole (FR68): an empty search means the whole new text
const edit = (path: string, search: string, replace: string) =>
  JSON.stringify(search === "" ? { action: "edit", path, content: replace } : { action: "edit", path, search, replace });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const fix = edit("src/greet.ts", "", GREET_LOUD);
// the plan the old rule asks for: no test file per task
const oldTask = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] };
const newTask = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const reds = (job: any) => job.checks.filter((c: any) => c.check === "red");
const planRequests = () => requests.filter((r) => r.format?.properties?.tasks);
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const lastUser = (r: any) => r.messages[r.messages.length - 1].content as string;
const git = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString().trim();
const recordOf = (id: string) => JSON.parse(readFileSync(join(jobsDir, `${id}.json`), "utf-8")) as any;

describe("a job made before the red/green change keeps the old rule (M63p-AC4, FR118)", () => {
  let oldId = "";
  let oldWorktree = "";

  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63p-AC4 (i): a job started under the old server resumes under a server with the red/green option on and runs the old single flow", async () => {
    // the job is made and approved on the server without the option, so its record has no task_rule
    queues.files.push(goodSteps);
    const planHeld = held();
    queues.tasks.push(planHeld.reply);
    const created = await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json() as any;
    oldId = created.id;
    await waitUntil(oldId, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    expect((await post(`/v1/jobs/${oldId}/approve`)).status).toBe(200);
    await until(() => planHeld.arrived, "the old server's planning call");
    expect(recordOf(oldId)).not.toHaveProperty("task_rule");

    // restart with the red/green option on; the job is interrupted during planning
    server.stop(true);
    server = start(jobsNew);
    const interrupted = await get(`/v1/jobs/${oldId}`);
    expect(interrupted.state).toBe("interrupted");
    // the old server's planning call finishes now; it must not overwrite the record
    planHeld.release("not json");
    await Bun.sleep(50);
    expect((await get(`/v1/jobs/${oldId}`)).state).toBe("interrupted");

    // the resumed run gets an old-rule plan and old-rule worker turns
    queues.tasks.push(JSON.stringify({ tasks: [oldTask] }));
    queues.action.push(fix, finish);
    const before = requests.length;
    const res = await post(`/v1/jobs/${oldId}/resume`);
    expect(res.status).toBe(200);
    const done = await waitUntil(oldId, (j) => j.state !== "running", "the old job to settle");
    expect(done.state).toBe("ready_for_sign_off");
    oldWorktree = done.worktree.path;

    // the old rule: no red stage ran, and the task was committed
    expect(reds(done)).toEqual([]);
    expect(done.events.filter((e: any) => e.kind === "task_committed").length).toBe(1);
    expect(git(oldWorktree, "log", "--format=%s")).toContain("ken-code: task 1: shout the greeting");

    // the record still has no task_rule
    expect(recordOf(oldId)).not.toHaveProperty("task_rule");

    // the re-plan (if any) used the old schema: no test_file in its format
    const plansSince = requests.slice(before).filter((r) => r.format?.properties?.tasks);
    for (const plan of plansSince) expect(JSON.stringify(plan.format)).not.toContain("test_file");

    // the worker's first turn after resume is the single flow, not the red stage
    const turns = requests.slice(before).filter((r) => r.format?.properties?.action);
    expect(turns.length).toBeGreaterThanOrEqual(1);
    expect(lastUser(turns[0]).toLowerCase()).not.toContain("red stage");
  }, 240000);

  it("M63p-AC4 (ii): a job created through the routes with the option on gets task_rule red_green and its source task records a red check", async () => {
    queues.files.push(goodSteps);
    queues.tasks.push(JSON.stringify({ tasks: [newTask] }));
    queues.action.push(edit(LOUD, "", FAILING_TEST), finish, fix, finish);
    const created = await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json() as any;
    const newId = created.id;
    await waitUntil(newId, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    expect((await post(`/v1/jobs/${newId}/approve`)).status).toBe(200);
    const done = await waitUntil(newId, (j) => j.state !== "running" && j.state !== "queued", "the new job to settle");
    expect(done.state).toBe("ready_for_sign_off");

    expect(recordOf(newId).task_rule).toBe("red_green");
    const red = reds(done);
    const unitRed = red.find((c: any) => c.command === `bun test ${LOUD}`);
    expect(unitRed).toBeDefined();
    expect(unitRed.exit_status).not.toBe(0);
    expect(unitRed.task).toBe(0);
    const reqs = planRequests();
    expect(JSON.stringify(reqs[reqs.length - 1].format)).not.toContain("test_file");
  }, 240000);
});
