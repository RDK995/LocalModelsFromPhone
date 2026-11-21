/**
 * M63zzzzzzz-T3 (FR262 (4)/(5), AC261): a menu job whose scenario check fails A, B, A (the same scenario, step and message on attempts 1 and 3, a
 * different message on attempt 2) stops with task_locked_check_same_failure and asks no task question. Through the job API with a scripted model,
 * real kit projects and the real checks (helpers copied from jobsCheckMenuGate.test.ts).
 */
import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import type { TaskLimits } from "../jobs/jobs";

const base = mkdtempSync(join(tmpdir(), "jobs-locked-same-any-"));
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

const CONTAINS_LOUD = scenario("The shout file is loud", "new", pick("the file {string} contains {string}", "src/shout.ts", "loud"));
const finish = JSON.stringify({ action: "finish", summary: "done" });
const task = (goal: string) => ({ goal, files: ["src/shout.ts"], unit_test_command: "bun test", scenarios: ["The shout file is loud", "The typecheck script stays"] });
const questionReply = JSON.stringify({ question: "The shout task keeps failing. How should I go on?", options: ["Rewrite it from scratch", "Stop the job"] });

/** Attempts 1-3 fail the scenario the same way, the split follows, then attempt 4 (the last before the question point) runs `attempt4`. */
async function runToQuestionPoint(name: string, attempt4: () => string) {
  const api = serverWith(name, true, { taskTurnCap: 1, taskAttemptCap: 6 });
  const id = await newJob(api, "demo", reply(CONTAINS_LOUD, TYPECHECK_STAYS));
  replies.push(
    JSON.stringify({ tasks: [task("add the shout module")] }),
    finish, finish, finish, // attempts 1-3
    JSON.stringify({ tasks: [task("add an empty shout module"), task("fill in the shout module")] }), // the split
    attempt4,
    questionReply,
  );
  expect((await api.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
  const job = await waitUntil(api, id, (j) => j.state === "stuck" || (j.state === "waiting_for_you" && j.waiting_for === "task_question"), "the question point");
  return job;
}


describe("M63zzzzzzz-T3: the same locked failure on any two attempts stops the job (FR262 (4))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 480000);

  it("A, B, A: attempts 1 and 3 fail the same way, attempt 2 differently: stuck, naming scenario, step and message, no task question", async () => {
    const worktrees = join(base, "wt-aba");
    const writeShout = (content: string) => () => {
      const [only] = [...new Bun.Glob("*").scanSync({ cwd: worktrees, onlyFiles: false })];
      writeFileSync(join(worktrees, only, "src/shout.ts"), content);
      return finish;
    };
    const api = serverWith("aba", true, { taskTurnCap: 1, taskAttemptCap: 6 });
    const id = await newJob(api, "demo", reply(CONTAINS_LOUD, TYPECHECK_STAYS));
    const questionsBefore = requests.length;
    const removeShout = () => {
      const [only] = [...new Bun.Glob("*").scanSync({ cwd: worktrees, onlyFiles: false })];
      rmSync(join(worktrees, only, "src/shout.ts"), { force: true });
      return finish;
    };
    // The split gets no scripted reply (an unusable one), so it is skipped and the stop rule is reached at attempt 3.
    replies.push(
      JSON.stringify({ tasks: [task("add the shout module")] }),
      finish, // attempt 1: no file (A)
      writeShout("export const quiet = 1;\n"), // attempt 2: the file lacks "loud" (B)
      removeShout, // attempt 3: no file again (A)
    );
    expect((await api.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await waitUntil(api, id, (j) => j.state === "stuck" || (j.state === "waiting_for_you" && j.waiting_for === "task_question"), "the stop or the question");
    expect(requests.length).toBeGreaterThan(questionsBefore);
    expect(job.state).toBe("stuck");
    const k = kinds(job);
    expect(k).not.toContain("task_question");
    const events = job.events.filter((e: any) => e.kind === "task_locked_check_same_failure");
    expect(events).toHaveLength(1);
    expect(events[0].detail).toContain('"The shout file is loud"');
    expect(events[0].detail).toContain('"Then the file "src/shout.ts" contains "loud""');
    expect(events[0].detail).toContain("found no such file");
    expect(job.stuck.reason).toContain("the check, not the code");
    expect(job.task_question ?? null).toBeNull();
    expect(requests.some((r) => userText(r).includes("keeps failing. How should I go on?"))).toBe(false);
  }, 400000);
});
