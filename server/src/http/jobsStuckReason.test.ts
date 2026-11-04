import { describe, it, expect, afterAll } from "bun:test";
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51m: every way a job ends "stuck" fills in the record's `stuck`, and its reason is the detail of the
 * stuck event pushed at the same moment. Each test drives one path through the server API with a scripted fake Ollama.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-stuck-reason-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<string | (() => string)> = [];
const fakeOllama = {
  chat: () => {
    const next = replies.shift();
    const content = typeof next === "function" ? next() : next ?? "{}";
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
const worktreesDir = join(base, "wt");
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir, taskLimits: { taskTurnCap: 2, taskWallMs: 600_000, taskAttemptCap: 1 } },
});
afterAll(() => server.stop(true));
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const post = (path: string, body?: unknown) => fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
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
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const goodPlan = JSON.stringify({ tasks: [{ goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] }] });
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fix = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const noQuestions = JSON.stringify({ questions: [] });

const withoutProjects = () => writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
const gitOut = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString().trim();

/** The M51m check: stuck, with a `stuck` view whose reason is the last stuck event's detail. */
function expectReasonMatchesEvent(job: any, startsWith: string): void {
  expect(job.state).toBe("stuck");
  expect(job.stuck).not.toBeNull();
  const stuckEvents = job.events.filter((e: any) => e.kind === "stuck");
  expect(stuckEvents.length).toBeGreaterThan(0);
  const detail = stuckEvents.at(-1).detail as string;
  expect(job.stuck.reason).toBe(detail);
  expect(detail.length).toBeGreaterThan(0);
  expect(detail.startsWith(startsWith)).toBe(true);
}

/** Start a job and wait for the owner to be asked to approve its scenarios (questions and proposal scripted). */
async function proposed(): Promise<string> {
  replies.length = 0;
  replies.push(noQuestions, shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "approval");
  return job.id;
}
/** FR131: these tests are about the stuck record, so the job is recorded as already sent back once for untestable checks; its first exhaustion of the 4 step-definition attempts makes it stuck. */
function alreadySentBackOnce(id: string): void {
  const file = join(base, "jobs", `${id}.json`);
  const stored = JSON.parse(readFileSync(file, "utf-8"));
  stored.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  writeFileSync(file, JSON.stringify(stored));
}

async function approve(id: string, scripted: Array<string | (() => string)>): Promise<void> {
  replies.length = 0;
  alreadySentBackOnce(id);
  replies.push(...scripted);
  expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
}
const stuckOf = (id: string) => waitUntil(id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off", "stuck");

describe("a stuck job says why (M51m)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M51m-AC1: both plan model calls failing makes the job stuck with the plan-rejected reason", async () => {
    const id = await proposed();
    await approve(id, [goodSteps, "here is my plan", "still not a plan"]);
    const job = await stuckOf(id);
    expectReasonMatchesEvent(job, "The plan was rejected 3 times:");
  }, 240000);

  it("M51m-AC2: no usable questions in 3 attempts", async () => {
    replies.length = 0;
    const res = await post("/v1/jobs", { project: "demo", request: "shout at people" });
    const job = await stuckOf(((await res.json()) as any).id);
    expectReasonMatchesEvent(job, "The model gave no usable questions in 3 attempts.");
  }, 240000);

  it("M51m-AC2: no usable scenario proposal in 3 attempts", async () => {
    replies.length = 0;
    replies.push(noQuestions);
    const res = await post("/v1/jobs", { project: "demo", request: "shout at people" });
    const job = await stuckOf(((await res.json()) as any).id);
    expectReasonMatchesEvent(job, "The model gave no usable scenario proposal in 3 attempts.");
    expect(job.stuck.failing_check).toBe("scenario_proposal");
  }, 240000);

  it("M51m-AC2: the project is gone when the scenario proposal starts", async () => {
    const config = readFileSync(configFile, "utf-8");
    try {
      replies.length = 0;
      replies.push(() => {
        withoutProjects();
        return noQuestions;
      });
      const res = await post("/v1/jobs", { project: "demo", request: "shout at people" });
      const job = await stuckOf(((await res.json()) as any).id);
      expectReasonMatchesEvent(job, 'Project "demo" can no longer be found.');
    } finally {
      writeFileSync(configFile, config);
    }
  }, 240000);

  it("M51m-AC2: the project is gone when the owner approves (worktree step)", async () => {
    const id = await proposed();
    const config = readFileSync(configFile, "utf-8");
    try {
      withoutProjects();
      await approve(id, []);
      const job = await stuckOf(id);
      expectReasonMatchesEvent(job, 'Project "demo" can no longer be found.');
    } finally {
      writeFileSync(configFile, config);
    }
  }, 240000);

  it("M51m-AC2: the job's worktree cannot be created (its branch already exists)", async () => {
    const id = await proposed();
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects.find((p: any) => p.name === "demo").folder as string;
    gitOut(folder, "branch", `ken-code/${id}`);
    await approve(id, []);
    const job = await stuckOf(id);
    expectReasonMatchesEvent(job, "Could not create the job's worktree:");
  }, 240000);

  it("M51m-AC2: the feature file cannot be written", async () => {
    const id = await proposed();
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects.find((p: any) => p.name === "demo").folder as string;
    // a folder where the feature file should go, so the write fails
    mkdirSync(join(folder, "features", `job-${id}.feature`), { recursive: true });
    writeFileSync(join(folder, "features", `job-${id}.feature`, ".keep"), "");
    gitOut(folder, "add", "-A");
    gitOut(folder, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "block the feature file");
    await approve(id, []);
    const job = await stuckOf(id);
    expectReasonMatchesEvent(job, "Could not write the feature file:");
    // take the blocking folder out again: a folder named like a feature file would break every later job's scenario run
    rmSync(join(folder, "features", `job-${id}.feature`), { recursive: true, force: true });
    gitOut(folder, "add", "-A");
    gitOut(folder, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "unblock");
  }, 240000);

  it("M51m-AC2: the step definitions fail the red gate every time (keeps its richer stuck view)", async () => {
    const id = await proposed();
    await approve(id, ["{}", "{}", "{}", "{}"]);
    const job = await stuckOf(id);
    expectReasonMatchesEvent(job, "The step definitions failed their checks 4 times;");
    expect(job.stuck.failing_check).toBe("red_gate");
  }, 240000);

  it("M51m-AC2: the frozen checks cannot be committed", async () => {
    const id = await proposed();
    const lockFor = () => {
      const gitFile = readFileSync(join(worktreesDir, id, ".git"), "utf-8").replace(/^gitdir:\s*/, "").trim();
      writeFileSync(join(gitFile, "index.lock"), "");
      return goodSteps;
    };
    await approve(id, [lockFor]);
    const job = await stuckOf(id);
    expectReasonMatchesEvent(job, "Could not commit the frozen checks:");
  }, 240000);

  it("M51m-AC2: the task cannot be finished (the ladder gives up) and keeps its richer stuck view", async () => {
    const id = await proposed();
    await approve(id, [goodSteps, goodPlan, finish]);
    const job = await stuckOf(id);
    expectReasonMatchesEvent(job, "");
    expect(job.stuck.failing_check).toBe("scenarios");
  }, 240000);

  it("M51m-AC2: the final checks fail (the task's own narrow unit run passes, the full one does not)", async () => {
    const id = await proposed();
    const narrowPlan = JSON.stringify({ tasks: [{ goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test src/greet.test.ts", scenarios: ["Shout at Ann"] }] });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects.find((p: any) => p.name === "demo").folder as string;
    const breakFullRun = () => {
      // ignored by git (like the real project's build output), so the task's change list does not see the file
      appendFileSync(join(folder, ".git", "info", "exclude"), "\nzzFinalFails.test.ts\n");
      writeFileSync(join(worktreesDir, id, "src", "zzFinalFails.test.ts"), 'import { it, expect } from "bun:test";\nit("fails", () => expect(1).toBe(2));\n');
      return finish;
    };
    await approve(id, [goodSteps, narrowPlan, fix, breakFullRun]);
    const job = await stuckOf(id);
    expectReasonMatchesEvent(job, "The final_unit check failed");
  }, 240000);

  // Paths with no API seam (the project vanishing between two background steps, the sign-off capture failing, the step wrapper
  // catching a throw) are covered by this: every stuck transition is made by the one helper, which fills in `stuck`.
  it("M51m-AC2: every stuck transition in jobs.ts goes through the one helper", () => {
    const source = readFileSync(join(import.meta.dir, "..", "jobs", "jobs.ts"), "utf-8");
    // the helper itself, and the start-refused path (it fills `stuck` and pushes a "start_refused" event)
    expect(source.match(/state = "stuck"/g)).toHaveLength(2);
    expect(source.match(/kind: "stuck"/g)).toHaveLength(1);
    const helper = source.slice(source.indexOf("function markStuck("), source.indexOf("export class JobError"));
    expect(helper).toContain('job.state = "stuck"');
    expect(helper).toContain('kind: "stuck"');
    expect(helper).toContain("job.stuck ??= { reason: detail,");
  });
});
