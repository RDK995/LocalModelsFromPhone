import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync, readdirSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzp-AC1 (FR162, AC160): after a usable FR71 split the job worktree is reset to the last commit, so the first sub-task
 * starts with no uncommitted changes and its red stage is not blamed for files a failed attempt left behind; a skipped split
 * behaves as before.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-split-reset-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

type Reply = string | (() => string);
const replies: Reply[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
    const next = replies.shift() ?? "{}";
    const content = typeof next === "function" ? next() : next;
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

const configFile = join(base, "projects.json");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => servers.forEach((s) => s.stop(true)));

function serverWith(name: string, turnCap = 3) {
  const server = createServer({
    ollama: fakeOllama,
    port: 0,
    projects: { configFile },
    jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, `jobs-${name}`), worktreesDir: join(base, `wt-${name}`), taskLimits: { clock: () => 0, taskTurnCap: turnCap, taskWallMs: 600_000, redGreen: true } },
  });
  servers.push(server);
  return {
    name,
    turnCap,
    post: (path: string, body?: unknown) =>
      fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
    get: (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth }),
  };
}
type Api = ReturnType<typeof serverWith>;

async function waitUntil(api: Api, id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await api.get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-4), job.model_calls.slice(-3)])}`);
    await Bun.sleep(50);
  }
}
const waitingForQuestion = (api: Api, id: string) =>
  waitUntil(api, id, (j) => (j.state === "waiting_for_you" && j.waiting_for === "task_question") || j.state === "stuck" || j.state === "ready_for_sign_off", "waiting for a task question");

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

/** The original task's test file: written and passed red in the failed attempt, then left behind uncommitted. */
const NEW_TEST = "src/shout.test.ts";
/** The first sub-task's own test file. */
const SUB_TEST = "src/loud.test.ts";
const task = (goal: string, testFile: string, over: object = {}) => ({
  goal,
  files: ["src/greet.ts"],
  test_file: testFile,
  unit_test_command: `bun test ${testFile}`,
  scenarios: ["Shout at Ann"],
  ...over,
});
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const failingTest = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n`;
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const kinds = (job: any) => job.events.map((e: any) => e.kind);

const goodSplit = planOf(task("make greet take a loud flag", SUB_TEST), task("tidy greet", "src/tidy.test.ts", { scenarios: [] }));

/** The job worktree directory, found under the server's worktrees dir. */
function worktreeOf(api: Api): string {
  const dir = join(base, `wt-${api.name}`);
  const entries = readdirSync(dir);
  return join(dir, entries[0]);
}
const statusIn = (dir: string) => Bun.spawnSync(["git", "status", "--porcelain"], { cwd: dir }).stdout.toString();

/**
 * A red/green task: attempts 1 and 2 finish with no test change; attempt 3 writes NEW_TEST (red passes), changes the tracked
 * src/greet.ts in green and runs out of turns, so both stay uncommitted. Then the planner answers `split`; `atSubTask` runs
 * at the next worker call (the first sub-task's first turn when the split is usable), which writes SUB_TEST and finishes red.
 */
async function run(api: Api, split: string, atSubTask: () => void, more: Reply[] = [], until = waitingForQuestion): Promise<any> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(api, job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(
    goodSteps,
    planOf(task("shout the greeting", NEW_TEST)),
    finish,
    finish,
    finish,
    finish,
    edit(NEW_TEST, failingTest),
    finish,
    edit("src/greet.ts", GREET_LOUD),
    ...(api.turnCap > 3 ? [edit("src/greet.ts", GREET_LOUD + "// still going\n")] : []),
    split,
    () => {
      atSubTask();
      return edit(SUB_TEST, failingTest);
    },
    finish,
    ...more
  );
  requests.length = 0;
  expect((await api.post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return until(api, job.id);
}

describe("the FR71 split resets the job worktree to the last commit (M63zzp)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63zzp-AC1: the first sub-task starts with no uncommitted changes and its red stage does not name the leftover files", async () => {
    const api = serverWith("reset");
    let atStart: string | null = null;
    const waiting = await run(api, goodSplit, () => {
      atStart = statusIn(worktreeOf(api));
    });
    expect(kinds(waiting)).toContain("task_split");
    // the failed attempt left a new test file and a changed tracked source file behind
    expect(waiting.events.some((e: any) => e.kind === "red_passed" && e.detail.includes(NEW_TEST))).toBe(true);
    expect(atStart).not.toBeNull();
    const splitAt = waiting.events.findIndex((e: any) => e.kind === "task_split");
    const after = waiting.events.slice(splitAt + 1);
    // one comparison, so a failure shows the worktree status and the sub-task's red-stage outcome together
    expect({
      statusAtFirstSubTaskStart: atStart as string | null,
      subTaskRedPassed: after.some((e: any) => e.kind === "red_passed" && e.detail === `task 1: ${SUB_TEST} fails as expected`),
      eventsNamingLeftovers: after
        .filter((e: any) => String(e.detail).includes(NEW_TEST) || String(e.detail).includes("src/greet.ts also changed"))
        .map((e: any) => `${e.kind}: ${String(e.detail).split("\n")[0]}`),
    }).toEqual({ statusAtFirstSubTaskStart: "", subTaskRedPassed: true, eventsNamingLeftovers: [] });
  }, 240000);

  it("M63zzp-AC1: the first sub-task is committed, and the original task's deleted red test does not trip the protected-test guard", async () => {
    const api = serverWith("commit", 4);
    const committedOrEnded = (a: Api, id: string) =>
      waitUntil(a, id, (j) => j.events.some((e: any) => e.kind === "task_committed") || j.state === "stuck" || j.state === "ready_for_sign_off" || (j.state === "waiting_for_you" && j.waiting_for === "task_question"), "task 1 committed");
    const job = await run(api, goodSplit, () => {}, [edit("src/greet.ts", GREET_LOUD), finish], committedOrEnded);
    expect(kinds(job)).toContain("task_split");
    const splitAt = job.events.findIndex((e: any) => e.kind === "task_split");
    const after = job.events.slice(splitAt + 1);
    const violations = [...after.map((e: any) => String(e.detail)), ...job.checks.map((c: any) => String(c.output))].filter((t) => t.includes(`Protected test file ${NEW_TEST}`));
    expect({ committed: after.some((e: any) => e.kind === "task_committed" && e.detail.startsWith("task 1:")), violations }).toEqual({ committed: true, violations: [] });
    expect(Bun.spawnSync(["git", "show", "--stat", "--format=%s", "HEAD"], { cwd: worktreeOf(api) }).stdout.toString()).toContain(SUB_TEST);
    // The job is not finished (sub-task 2 starts with a fresh ladder and keeps calling the shared fake model); stop it so it
    // cannot consume the next test's queued replies.
    await api.post(`/v1/jobs/${job.id}/stop`);
    await waitUntil(api, job.id, (j) => j.state !== "running", "the job to stop");
  }, 240000);

  it("M63zzp-AC1: a skipped split (no usable plan) records task_split_skipped and carries on as before", async () => {
    const api = serverWith("skipped");
    const waiting = await run(api, "{}", () => {});
    expect(kinds(waiting)).toContain("task_split_skipped");
    expect(kinds(waiting)).not.toContain("task_split");
  }, 240000);
});
