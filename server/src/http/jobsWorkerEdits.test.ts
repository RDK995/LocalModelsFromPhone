import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-worker-edits-"));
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
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskTurnCap: 8, taskWallMs: 1000, clock: () => clockMs } } });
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
const edit = (path: string, search: string, replace: string) => JSON.stringify({ action: "edit", path, search, replace });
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
const planRequests = () => requests.filter((r) => r.format?.properties?.tasks);
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const kinds = (job: any) => job.events.map((e: any) => e.kind);
const checksOf = (job: any) => job.checks.map((c: any) => `${c.check}:${c.exit_status === 0 ? "ok" : "fail"}`);
const gitCount = (cwd: string, rev = "HEAD") => Number(Bun.spawnSync(["git", "rev-list", "--count", rev], { cwd }).stdout.toString().trim());
const lastUser = (r: any) => r.messages.at(-1).content as string;

const BROKEN_LINT = "export function greet(name: string, loud = false): string {\n  debugger;\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const BROKEN_TYPES = `${GREET_LOUD}export const bad: number = "a";\n`;
const BROKEN_UNIT = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hi, ${name}!`;\n}\n";

const read = (path: string, start_line: number, end_line: number) => JSON.stringify({ action: "read", path, start_line, end_line });
const search = (query: string, path?: string) => JSON.stringify({ action: "search", query, ...(path === undefined ? {} : { path }) });
const check = (name: string) => JSON.stringify({ action: "check", check: name });
const callsOf = (job: any) => job.model_calls.filter((c: any) => c.step === "worker");


const LONG = Array.from({ length: 120 }, (_, i) => `export const v${i} = ${i};`).join("\n") + "\n" + GREET_LOUD;
const longTask = { ...goodTask };
const longPlan = planOf(longTask);
const wt = (job: any) => job.worktree.path as string;
const disk = (job: any, p = "src/greet.ts") => readFileSync(join(wt(job), p), "utf-8");

describe("worker edits", () => {
  it("setup: a ready TypeScript project whose per-file checks are small scripts", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    // lint fails when the file has `debugger`; typecheck fails with a diagnostic on the file when it has BADTYPE,
    // and exits 1 with a diagnostic about some OTHER file when it has OTHERFILE (project-wide typecheck noise).
    writeFileSync(join(base, "lint.sh"), 'if grep -q debugger "$1"; then echo "$1:2:3 lint/suspicious/noDebugger debugger statement"; exit 1; fi\n');
    writeFileSync(join(base, "tc.sh"), 'if grep -q BADTYPE src/greet.ts; then echo "src/greet.ts(1,1): error TS2322: bad type"; exit 1; fi\nif grep -q OTHERFILE src/greet.ts; then echo "tests/other.test.ts(1,1): error TS2304: red gate"; exit 1; fi\n');
    const cfg = JSON.parse(readFileSync(configFile, "utf-8"));
    cfg.projects[0].commands.lint_file = `sh ${join(base, "lint.sh")} {file}`;
    cfg.projects[0].commands.typecheck_file = `sh ${join(base, "tc.sh")}`;
    writeFileSync(configFile, JSON.stringify(cfg));
  }, 240000);

  it("M43-AC2: a new file and a short file are rewritten whole; a search/replace on a short file is rejected with that reason", async () => {
    clockMs = 0;
    const id = await approved([goodPlan, edit("src/greet.ts", "Hello", "Howdy"), whole("src/greet.ts", GREET_LOUD), finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const w = workerRequests();
    expect(lastUser(w[0])).toContain('src/greet.ts: send the whole file as {"action":"edit","path","content"}');
    expect(lastUser(w[1])).toContain("must be rewritten whole");
    expect(callsOf(job)[0].outcome).toBe("invalid");
    expect(lastUser(w[2])).toContain("Edit applied to src/greet.ts (whole file)");
    expect(disk(job)).toBe(GREET_LOUD);
  }, 240000);

  it("M43-AC2: a whole-file edit to a long file is rejected; whitespace and near-match search/replace edits are applied with the forgiving applier", async () => {
    clockMs = 0;
    const wsDiff = "export function greet(name: string,   loud = false): string {"; // extra spaces
    const id = await approved([
      longPlan,
      whole("src/greet.ts", LONG),
      whole("src/greet.ts", "x\n"), // now long: rejected
      edit("src/greet.ts", wsDiff, "export function greet(name: string, loud = false): string {\n  // whitespace-matched"),
      edit("src/greet.ts", "export const v7 = 7", "export const v7 = 70"), // missing the trailing semicolon: near match
      finish,
    ]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const w = workerRequests();
    expect(lastUser(w[1])).toContain("Edit applied to src/greet.ts (whole file)");
    expect(lastUser(w[2])).toContain("long enough to edit in parts");
    expect(lastUser(w[3])).toMatch(/Edit applied to src\/greet\.ts \((whitespace|near) match\)/);
    expect(lastUser(w[4])).toMatch(/Edit applied to src\/greet\.ts \((exact|whitespace|near) match\)/);
    expect(disk(job)).toContain("// whitespace-matched");
    expect(disk(job)).toContain("export const v7 = 70");
  }, 240000);

  it("M43-AC2: after two failed applies to one file the next edit to it must be a whole-file rewrite whatever its length", async () => {
    clockMs = 0;
    const miss = edit("src/greet.ts", "this text is nowhere in the file at all", "y");
    const id = await approved([longPlan, whole("src/greet.ts", LONG), miss, miss, edit("src/greet.ts", "export const v1 = 1;", "export const v1 = 11;"), whole("src/greet.ts", GREET_LOUD), finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const w = workerRequests();
    expect(lastUser(w[2])).toContain("did not apply");
    expect(lastUser(w[2])).not.toContain("whole-file rewrite");
    expect(lastUser(w[2])).toContain("export const v0 = 0;"); // the current content is sent back
    expect(lastUser(w[3])).toContain("next edit to it must be a whole-file rewrite");
    expect(lastUser(w[4])).toContain("must be rewritten whole"); // the third search/replace is refused though it would match
    expect(lastUser(w[5])).toContain("Edit applied to src/greet.ts (whole file)");
    expect(disk(job)).toBe(GREET_LOUD);
    expect(callsOf(job).slice(1, 4).map((c: any) => c.outcome)).toEqual(["invalid", "invalid", "invalid"]);
  }, 240000);

  it("M43-AC2: every applied edit is followed by lint then typecheck of that file; a failing result is explained back and the edit stays", async () => {
    clockMs = 0;
    const id = await approved([goodPlan, whole("src/greet.ts", `${GREET_LOUD}debugger;\n`), whole("src/greet.ts", `${GREET_LOUD}export const x: BADTYPE = 1;\n`), whole("src/greet.ts", `${GREET_LOUD}// OTHERFILE\n`), fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const w = workerRequests();
    // lint fails: named, trimmed diagnostic, edit stays applied
    expect(lastUser(w[1])).toContain("Edit applied");
    expect(lastUser(w[1])).toContain("The lint check of src/greet.ts failed");
    expect(lastUser(w[1])).toContain("noDebugger");
    expect(lastUser(w[1])).toContain("The typecheck check of src/greet.ts passed");
    // typecheck fails with a diagnostic on the file
    expect(lastUser(w[2])).toContain("The lint check of src/greet.ts passed");
    expect(lastUser(w[2])).toContain("The typecheck check of src/greet.ts failed");
    expect(lastUser(w[2])).toContain("TS2322");
    // a typecheck that exits 1 only about another file does not fail this edit
    expect(lastUser(w[3])).toContain("The typecheck check of src/greet.ts passed");
    // a clean file passes both
    expect(lastUser(w[4])).toContain("The lint check of src/greet.ts passed");
    expect(lastUser(w[4])).toContain("The typecheck check of src/greet.ts passed");
    expect(lastUser(w[4]).indexOf("lint check")).toBeLessThan(lastUser(w[4]).indexOf("typecheck check"));
    expect(callsOf(job).every((c: any) => c.outcome === "ok")).toBe(true);
  }, 240000);

  it("M43-AC2: an edit naming a path outside the project or an absolute path is rejected and writes nothing", async () => {
    clockMs = 0;
    const id = await approved([goodPlan, whole("../outside.ts", "x"), whole(join(base, "abs.ts"), "x"), fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const w = workerRequests();
    expect(lastUser(w[1])).toContain("outside");
    expect(lastUser(w[2])).toContain("relative");
    expect(existsSync(join(wt(job), "..", "outside.ts"))).toBe(false);
    expect(existsSync(join(base, "abs.ts"))).toBe(false);
    expect(callsOf(job).slice(0, 2).map((c: any) => c.outcome)).toEqual(["invalid", "invalid"]);
  }, 240000);
});
