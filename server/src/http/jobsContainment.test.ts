import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-containment-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<string | (() => string)> = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
    const next = replies.shift();
    const content = typeof next === "function" ? next() : next ?? "{}";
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

let clockMs = 0;
const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { jobsDir, worktreesDir, taskLimits: { taskTurnCap: 8, taskWallMs: 1000, clock: () => clockMs } } });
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
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-3), job.model_calls.slice(-3), job.checks.slice(-3)])}`);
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
const whole = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const finish = JSON.stringify({ action: "finish", summary: "done" });
/** The edit that makes the "Shout at Ann" scenario pass while the unit test still passes. */
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fix = whole("src/greet.ts", GREET_LOUD);

/** Create a job, approve it, script the replies from the step definitions on. Returns the job id. */
let currentJobId = "";
async function approved(afterApprove: Array<string | (() => string)>): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(goodSteps, ...afterApprove);
  requests.length = 0;
  logLines.length = 0;
  currentJobId = job.id;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const lastUser = (r: any) => r.messages.at(-1).content as string;

const read = (path: string, start_line: number, end_line: number) => JSON.stringify({ action: "read", path, start_line, end_line });
const search = (query: string, path?: string) => JSON.stringify({ action: "search", query, ...(path === undefined ? {} : { path }) });
const callsOf = (job: any) => job.model_calls.filter((c: any) => c.step === "worker");
const wt = (job: any) => job.worktree.path as string;

// A folder outside every worktree holding a sentinel file. The project commits two symlinks into it
// (escape.txt -> the sentinel, escdir -> the folder), so every job worktree contains them.
const outsideDir = join(base, "outside");
const SENTINEL = "SENTINEL-CONTENT-7f3a9c";
const SENTINEL_FILE = join(outsideDir, "sentinel.txt");
const outsideListing = () => readdirSync(outsideDir).sort();
// worktrees are <base>/worktrees/<job id>, so this lexically reaches <base>/outside
const DOTDOT_SENTINEL = "../../outside/sentinel.txt";
const OUTSIDE = "outside the project folder";

function expectOutsideUntouched() {
  expect(readFileSync(SENTINEL_FILE, "utf-8")).toBe(`${SENTINEL}\n`);
  expect(outsideListing()).toEqual(["sentinel.txt"]);
  expect(existsSync(join(base, "worktrees", "outside.txt"))).toBe(false);
}

describe("job containment (M44a-AC2)", () => {
  it("setup: a ready TypeScript project whose committed tree has symlinks pointing outside it", async () => {
    mkdirSync(outsideDir, { recursive: true });
    writeFileSync(SENTINEL_FILE, `${SENTINEL}\n`);
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    const project = await createProject(configFile, { name: "demo", language: "typescript" });
    symlinkSync(SENTINEL_FILE, join(project.folder, "escape.txt"));
    symlinkSync(outsideDir, join(project.folder, "escdir"));
    const git = (...args: string[]) => {
      const r = Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd: project.folder });
      expect(r.exitCode).toBe(0);
    };
    git("add", "escape.txt", "escdir");
    git("commit", "-q", "-m", "symlinks pointing outside");
    // per-file checks that always pass, so only containment decides what the worker sees
    const cfg = JSON.parse(readFileSync(configFile, "utf-8"));
    cfg.projects[0].commands.lint_file = "true";
    cfg.projects[0].commands.typecheck_file = "true";
    writeFileSync(configFile, JSON.stringify(cfg));
  }, 240000);

  it("reads and searches of a path outside the worktree, by .., a symlinked file or a symlinked directory, are refused and leak nothing", async () => {
    clockMs = 0;
    const id = await approved([
      goodPlan,
      read(DOTDOT_SENTINEL, 1, 5),
      read("escape.txt", 1, 5),
      read("escdir/sentinel.txt", 1, 5),
      search("SENTINEL", "escdir"),
      search("SENTINEL"), // a whole-worktree search does not follow the symlinks
      fix,
      finish,
    ]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const w = workerRequests();
    expect(lastUser(w[1])).toContain(`"${DOTDOT_SENTINEL}" is ${OUTSIDE}`);
    expect(lastUser(w[2])).toContain(`"escape.txt" is ${OUTSIDE}`);
    expect(lastUser(w[3])).toContain(`"escdir/sentinel.txt" is ${OUTSIDE}`);
    expect(lastUser(w[4])).toContain(`"escdir" is ${OUTSIDE}`);
    expect(lastUser(w[5])).toContain('No matches for "SENTINEL"');
    expect(callsOf(job).slice(0, 4).map((c: any) => c.outcome)).toEqual(["invalid", "invalid", "invalid", "invalid"]);
    // the sentinel's content never reaches the model
    for (const r of requests) expect(JSON.stringify(r)).not.toContain(SENTINEL);
    expect(existsSync(join(wt(job), "escape.txt"))).toBe(true); // the links really are in the worktree
    expectOutsideUntouched();
  }, 240000);

  it("whole-file edits of ../outside.txt, a .. path into the outside folder and a symlinked file are refused and write nothing outside", async () => {
    clockMs = 0;
    const task = { ...goodTask, files: ["escape.txt", "src/greet.ts"] };
    const id = await approved([planOf(task), whole("../outside.txt", "PWNED"), whole("../../outside/new.txt", "PWNED"), whole("escape.txt", "PWNED"), fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const w = workerRequests();
    expect(lastUser(w[1])).toContain(`"../outside.txt" is ${OUTSIDE}`);
    expect(lastUser(w[2])).toContain(`"../../outside/new.txt" is ${OUTSIDE}`);
    expect(lastUser(w[3])).toContain(`"escape.txt" is ${OUTSIDE}`);
    expect(lastUser(w[4])).toContain("Edit applied to src/greet.ts (whole file)");
    expect(callsOf(job).slice(0, 3).map((c: any) => c.outcome)).toEqual(["invalid", "invalid", "invalid"]);
    expect(existsSync(join(wt(job), "..", "outside.txt"))).toBe(false);
    expectOutsideUntouched();
  }, 240000);

  it("a whole-file edit creating a new file under a symlinked directory that points outside is refused and creates nothing", async () => {
    clockMs = 0;
    const task = { ...goodTask, files: ["escdir/new.ts", "src/greet.ts"] };
    const id = await approved([planOf(task), whole("escdir/new.ts", "export const pwned = 1;\n"), fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const w = workerRequests();
    expect(lastUser(w[1])).toContain(`"escdir/new.ts" is ${OUTSIDE}`);
    expect(lastUser(w[2])).toContain("Edit applied to src/greet.ts (whole file)");
    expect(callsOf(job)[0].outcome).toBe("invalid");
    expectOutsideUntouched();
  }, 240000);
});
