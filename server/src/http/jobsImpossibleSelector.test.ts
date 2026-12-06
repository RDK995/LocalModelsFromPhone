/**
 * M63zzzzzzy-T2 (FR261 (2), (3), AC260): a locked scenarios check whose failure says `the page has no element matching "X"` where X is not a real
 * CSS selector (for example jQuery's `button:contains('Delete')`) cannot be passed by changing the code, so the job stops after one attempt through
 * FR259 (3)'s route. A real selector that merely matches nothing keeps today's path. Helpers copied from jobsImpossibleCheck.test.ts.
 */
import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { impossibleCheckOf } from "../jobs/lockedFailure";
import { createProject } from "../jobs/createProject";
import type { TaskLimits } from "../jobs/jobs";

const base = mkdtempSync(join(tmpdir(), "jobs-impossible-selector-"));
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

const pick = (phrase: string, ...args: string[]) => ({ phrase, args });
const HAS_PACKAGE = pick("the project folder has a package.json");
const LOOK = pick("I look at the project files");
const READ = pick("I read the project's package.json");
const scenario = (name: string, label: "new" | "keeps_working", then: { phrase: string; args: string[] }, when = LOOK) => ({ name, label, given: [HAS_PACKAGE], when: [when], then: [then] });
const TYPECHECK_STAYS = scenario("The typecheck script stays", "keeps_working", pick("package.json has the script {string}", "typecheck"), READ);
const reply = (...scenarios: unknown[]) => JSON.stringify({ feature: "Shout", scenarios });
const noQuestions = JSON.stringify({ questions: [] });
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const calls = (job: any, step: string) => job.model_calls.filter((c: any) => c.step === step).length;

async function newJob(api: Api, project: string, proposal: string, request = "add a shout module"): Promise<string> {
  replies.length = 0;
  replies.push(noQuestions, proposal);
  const made = (await (await api.post("/v1/jobs", { project, request })).json()) as any;
  await waitForApproval(api, made.id, 1);
  return made.id;
}

const finish = JSON.stringify({ action: "finish", summary: "done" });
const task = (goal: string, scenarios: string[]) => ({ goal, files: ["src/shout.ts"], unit_test_command: "bun test", scenarios });
const workerCalls = () => requests.filter((r) => r.format?.properties?.action !== undefined || JSON.stringify(r.format ?? "").includes('"action"')).length;

async function runOne(name: string, first: unknown, goal: string, scenarios: string[], attempt1: string | (() => string) = finish) {
  const api = serverWith(name, true, { taskTurnCap: 1, taskAttemptCap: 2 });
  const id = await newJob(api, "demo", reply(first, TYPECHECK_STAYS));
  replies.push(JSON.stringify({ tasks: [task(goal, [...scenarios, "The typecheck script stays"])] }), attempt1, finish, finish);
  expect((await api.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
  return waitUntil(api, id, (j) => j.state === "stuck", "stuck");
}

// The failing scenario's output from run 1ba3r7 (list screen), job 95e1145b-47c2-4710-83e6-ca1cb43e9679, scenarios check, copied verbatim (that job
// log is not tracked by git): a click step named a jQuery-only selector, so the later Then step could not read the page.
const REAL_OUTPUT = `Failed scenarios:
  1) Verify clicking delete removes the item from the list # features/job-95e1145b-47c2-4710-83e6-ca1cb43e9679.feature:10
       Then the page contains the text "Item B" # features/steps/ken-menu.steps.ts:360
           AssertionError [ERR_ASSERTION]: the page contains the text "Item B": the page could not be read or rendered (I click "button:contains('Delete')": the page has no element matching "button:contains('Delete')")
               at pageNow (/worktrees/95e1145b/features/steps/ken-menu.steps.ts:252:12)
`;
const outputWith = (selector: string) =>
  `Failed scenarios:\n  1) A # features/a.feature:8\n       Then the page contains the text "Item B" # features/steps/ken-menu.steps.ts:360\n           AssertionError [ERR_ASSERTION]: the page contains the text "Item B": the page could not be read or rendered (I click "${selector}": the page has no element matching "${selector}")\n`;

describe("impossibleCheckOf with a non-CSS selector (FR261 (2))", () => {
  it("is non-null for the real run output and names the selector", () => {
    const r = impossibleCheckOf(REAL_OUTPUT);
    expect(r).not.toBeNull();
    expect(r?.step).toBe('Then the page contains the text "Item B"');
    expect(r?.message).toContain(`the page has no element matching "button:contains('Delete')"`);
  });
  it("is null for the same shape with a real selector", () => {
    expect(impossibleCheckOf(outputWith("#x"))).toBeNull();
    expect(impossibleCheckOf(outputWith("li:nth-child(2) button"))).toBeNull();
  });
  it("is non-null for a bare (un-nested) message too", () => {
    const bare = `Failed scenarios:\n  1) A # features/a.feature:8\n       Then the thing # features/steps/ken-menu.steps.ts:165\n           AssertionError [ERR_ASSERTION]: the thing: the page has no element matching "li:contains('x')"\n`;
    expect(impossibleCheckOf(bare)).not.toBeNull();
  });
});

describe("M63zzzzzzy-T2: a locked check on a non-CSS selector stops the task after one attempt (FR261 (3))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 480000);

  it("stuck after one attempt, with task_locked_check_impossible, no retry, split or question", async () => {
    const SELECTOR = "button:contains('Delete')";
    const CLICK = scenario("Deleting an item", "new", pick("the file {string} exists", "src/shout.ts"));
    const job = await runOne("sel", CLICK, "add the shout module", ["Deleting an item"], () => {
      // Rewrite the locked scenario's check so the real scenarios check prints the no-element failure for the jQuery selector.
      const worktrees = join(base, "wt-sel");
      const [only] = [...new Bun.Glob("*").scanSync({ cwd: worktrees, onlyFiles: false })];
      const steps = join(worktrees, only!, "features/steps/ken-menu.steps.ts");
      const code = readFileSync(steps, "utf8");
      const from = "found no such file in the project folder";
      expect(code).toContain(from);
      writeFileSync(steps, code.replace(from, `the page has no element matching "${SELECTOR}"`));
      return finish;
    });
    expect(workerCalls()).toBe(1);
    const k = kinds(job);
    for (const kind of ["task_retry", "task_retry_fresh", "task_split", "task_question"]) expect(k).not.toContain(kind);
    expect(calls(job, "split")).toBe(0);
    expect(calls(job, "task_question")).toBe(0);
    const events = job.events.filter((e: any) => e.kind === "task_locked_check_impossible");
    expect(events).toHaveLength(1);
    expect(events[0].detail).toContain(`the page has no element matching "${SELECTOR}"`);
    expect(job.stuck.failing_check).toBe("scenarios");
    expect(job.task_question ?? null).toBeNull();
  }, 400000);
});
