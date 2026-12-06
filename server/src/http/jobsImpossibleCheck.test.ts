/**
 * M63zzzzzzw-T3 (FR259 (3), AC258): in a menu job, a task attempt that ends with an approved scenario failing at a step whose message says
 * the check itself cannot run ("no project command was run before this step", ...) makes the job stuck after that one attempt, with a
 * task_locked_check_impossible event, before any retry, split or task question. Any other failure keeps today's path. Through the job API
 * with a scripted model, real kit projects and the real checks (helpers copied from jobsLockedSameFailure.test.ts).
 */
import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { impossibleCheckOf, IMPOSSIBLE_CHECK_FRAGMENTS } from "../jobs/lockedFailure";
import { createProject } from "../jobs/createProject";
import type { TaskLimits } from "../jobs/jobs";

const base = mkdtempSync(join(tmpdir(), "jobs-impossible-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);
setValidToken("t");
const configFile = join(base, "projects.json");

const replies: Array<string | (() => string)> = [];
const requests: any[] = [];
const ollama = {
  chat: (request: unknown) => {
    requests.push(request);
    const next = replies.shift();
    const content = typeof next === "function" ? next() : (next ?? "{}");
    return (async function* () {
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

const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => servers.forEach((s) => s.stop(true)));
function serverWith(name: string, checkMenu: boolean, limits: TaskLimits = {}) {
  const server = createServer({
    ollama,
    port: 0,
    projects: { configFile },
    jobs: {
      checkMenu,
      scenarioReview: false,
      stepDefinitionReview: false,
      jobsDir: join(base, `jobs-${name}`),
      worktreesDir: join(base, `wt-${name}`),
      taskLimits: { taskWallMs: 600_000, ...limits },
    },
  });
  servers.push(server);
  return {
    post: (path: string, body?: unknown) =>
      fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
    get: async (path: string): Promise<any> => (await fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth })).json(),
  };
}
type Api = ReturnType<typeof serverWith>;

async function waitUntil(api: Api, id: string, done: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 400000;
  for (;;) {
    const job = await api.get(`/v1/jobs/${id}`);
    if (done(job)) return job;
    if (Date.now() > deadline) throw new Error(`job ${job.state}/${job.stage} never reached ${what}: ${JSON.stringify(job.events.slice(-8))}`);
    await Bun.sleep(50);
  }
}
const waitForApproval = (api: Api, id: string, proposals: number) =>
  waitUntil(api, id, (j) => {
    if (j.state === "stuck") throw new Error(`stuck: ${JSON.stringify(j.events)}`);
    return j.state === "waiting_for_you" && j.waiting_for === "approval" && j.proposals.length === proposals;
  }, `approval of proposal ${proposals}`);
const waitForStuck = (api: Api, id: string) => waitUntil(api, id, (j) => j.state === "stuck", "stuck");

const pick = (phrase: string, ...args: string[]) => ({ phrase, args });
const HAS_PACKAGE = pick("the project folder has a package.json");
const LOOK = pick("I look at the project files");
const READ = pick("I read the project's package.json");
const scenario = (name: string, label: "new" | "keeps_working", then: { phrase: string; args: string[] }, when = LOOK) => ({ name, label, given: [HAS_PACKAGE], when: [when], then: [then] });
const SHOUT_ADDED = scenario("The shout file is added", "new", pick("the file {string} exists", "src/shout.ts"));
const TYPECHECK_STAYS = scenario("The typecheck script stays", "keeps_working", pick("package.json has the script {string}", "typecheck"), READ);
const reply = (...scenarios: unknown[]) => JSON.stringify({ feature: "Shout", scenarios });
const noQuestions = JSON.stringify({ questions: [] });
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const calls = (job: any, step: string) => job.model_calls.filter((c: any) => c.step === step).length;
const proposalRequests = () => requests.filter((r) => typeof r.format === "object" && r.format?.properties?.scenarios);
const userText = (r: any): string => r.messages.map((m: any) => m.content).join("\n\n");

async function newJob(api: Api, project: string, proposal: string, request = "add a shout module"): Promise<string> {
  replies.length = 0;
  replies.push(noQuestions, proposal);
  const made = (await (await api.post("/v1/jobs", { project, request })).json()) as any;
  await waitForApproval(api, made.id, 1);
  return made.id;
}

const OUTPUT = pick("the command output contains {string}", "Test Value 123");
// The write-time rules (FR259 (1)) refuse a command-output check with no command run before it, so this scenario runs one; the attempt then makes
// the run step record nothing (as if the step ran no command), so the real scenarios check still prints the "no project command was run before this step" failure.
const RUN = pick("I run the project command {string}", "bun run typecheck");
const CONSOLE = scenario("Submitting the form logs the typed value to the console", "new", OUTPUT, RUN);
const forgetRunsIn = (name: string) => () => {
  const worktrees = join(base, `wt-${name}`);
  const [only] = [...new Bun.Glob("*").scanSync({ cwd: worktrees, onlyFiles: false })];
  const steps = join(worktrees, only!, "features/steps/ken-menu.steps.ts");
  writeFileSync(steps, readFileSync(steps, "utf8").replace("  ran = {\n    command,", "  void {\n    command,"));
  return finish;
};
const CONTAINS_LOUD = scenario("The shout file is loud", "new", pick("the file {string} contains {string}", "src/shout.ts", "loud"));
const finish = JSON.stringify({ action: "finish", summary: "done" });
const task = (goal: string, scenarios: string[]) => ({ goal, files: ["src/shout.ts"], unit_test_command: "bun test", scenarios });
const workerCalls = () => requests.filter((r) => r.format?.properties?.action !== undefined || JSON.stringify(r.format ?? "").includes('"action"')).length;

async function runOne(name: string, first: unknown, goal: string, scenarios: string[], attempt1: string | (() => string) = finish) {
  const api = serverWith(name, true, { taskTurnCap: 1, taskAttemptCap: 2 });
  const id = await newJob(api, "demo", reply(first, TYPECHECK_STAYS));
  replies.push(JSON.stringify({ tasks: [task(goal, [...scenarios, "The typecheck script stays"])] }), attempt1, finish, finish);
  expect((await api.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
  const j = await waitUntil(api, id, (j) => j.state === "stuck", "stuck");
  return j;
}

describe("impossibleCheckOf (FR259 (3))", () => {
  const output = (message: string) => `Failed scenarios:\n  1) A # features/a.feature:8\n       Then the thing # features/steps/ken-menu.steps.ts:165\n           AssertionError [ERR_ASSERTION]: the thing: ${message}\n`;
  for (const fragment of IMPOSSIBLE_CHECK_FRAGMENTS) {
    it(`matches "${fragment}"`, () => {
      const r = impossibleCheckOf(output(fragment));
      expect(r?.step).toBe("Then the thing");
      expect(r?.message).toContain(fragment);
    });
  }
  it("is null for an ordinary message and for unparsable output", () => {
    expect(impossibleCheckOf(output('the page has no element matching "#x"'))).toBeNull();
    expect(impossibleCheckOf("nothing useful here")).toBeNull();
  });
});

describe("M63zzzzzzw-T3: an impossible locked check stops the task after one attempt (FR259 (3))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 480000);

  it("(a) the command output check with no command run: stuck after one attempt, no question, no split", async () => {
    const job = await runOne("imp", CONSOLE, "add the shout module", ["Submitting the form logs the typed value to the console"], forgetRunsIn("imp"));
    expect(workerCalls()).toBe(1);
    const k = kinds(job);
    for (const kind of ["task_retry", "task_retry_fresh", "task_split", "task_question"]) expect(k).not.toContain(kind);
    expect(calls(job, "split")).toBe(0);
    expect(calls(job, "task_question")).toBe(0);
    const events = job.events.filter((e: any) => e.kind === "task_locked_check_impossible");
    expect(events).toHaveLength(1);
    expect(events[0].detail).toContain('"Submitting the form logs the typed value to the console"');
    expect(events[0].detail).toContain('Then the command output contains "Test Value 123"');
    expect(events[0].detail).toContain("no project command was run before this step");
    expect(job.stuck.reason).toContain("cannot be passed by changing the code");
    expect(job.stuck.failing_check).toBe("scenarios");
    expect(job.task_question ?? null).toBeNull();
  }, 400000);

  it("(b) an ordinary scenario failure keeps today's path: a retry follows", async () => {
    const job = await runOne("ord", CONTAINS_LOUD, "add the shout module", ["The shout file is loud"]);
    expect(workerCalls()).toBeGreaterThan(1);
    expect(kinds(job)).toContain("task_retry");
    expect(kinds(job)).not.toContain("task_locked_check_impossible");
  }, 400000);
});
