import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-signoff-view-"));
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

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir } });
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

const gitOut = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString().trim();
const twoTaskPlan = JSON.stringify({ tasks: [goodTask, { ...goodTask, goal: "comment the greeting" }] });
const comment = edit("src/greet.ts", "export function greet", "// shouts when asked\nexport function greet");
const taskSequence = ["lint", "typecheck", "unit", "scenarios", "guard"];

import { createHash } from "crypto";

describe("sign-off view", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M41-AC1: a ready job's view lists scenarios with results, checks with exit status, and files with counts and git diffs", async () => {
    const repo = join(base, "root", "demo");
    const checkedOut = { head: gitOut(repo, "rev-parse", "HEAD"), branch: gitOut(repo, "rev-parse", "--abbrev-ref", "HEAD") };
    const earlyJob = (await (await post("/v1/jobs", { project: "demo", request: "x" })).json()) as any;
    const early = await get(`/v1/jobs/${earlyJob.id}/sign-off`);
    expect(early.status).toBe(409);
    expect(((await early.json()) as any).error).toBe("wrong_state");
    expect((await get("/v1/jobs/no-such-job/sign-off")).status).toBe(404);
    expect((await (await get("/v1/jobs/no-such-job/sign-off")).json() as any).error).toBe("job_not_found");
    await waitUntil(earlyJob.id, (j) => j.state !== "clarifying", "settled");

    const id = await approved([twoTaskPlan, fix, finish, comment, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(job.state).toBe("ready_for_sign_off");
    const res = await get(`/v1/jobs/${id}/sign-off`);
    expect(res.status).toBe(200);
    const view = (await res.json()) as any;
    expect(view.branch).toBe(`ken-code/${id}`);
    expect(view.base_commit).toBe(job.worktree.base_commit);
    expect(view.head_commit).toBe(gitOut(repo, "rev-parse", view.branch));
    expect(view.scenarios).toEqual([{ name: "Shout at Ann", label: "new", result: "passed" }]);
    expect(view.checks.map((c: any) => [c.check, c.task, c.command, c.exit_status])).toEqual(
      job.checks.map((c: any) => [c.check, c.task, c.command, c.exit_status])
    );
    const numstat = gitOut(repo, "diff", "--numstat", `${view.base_commit}..${view.branch}`)
      .split("\n")
      .filter(Boolean)
      .map((l) => l.split("\t"));
    expect(numstat.length).toBeGreaterThan(0);
    expect(view.files.map((f: any) => f.path).sort()).toEqual(numstat.map((n) => n[2]).sort());
    for (const [added, removed, path] of numstat) {
      const f = view.files.find((x: any) => x.path === path);
      expect(f.added).toBe(Number(added));
      expect(f.removed).toBe(Number(removed));
      const raw = Bun.spawnSync(["git", "diff", `${view.base_commit}..${view.branch}`, "--", path], { cwd: repo }).stdout.toString();
      expect(f.diff).toBe(raw);
      const tip = Bun.spawnSync(["git", "show", `${view.branch}:${path}`], { cwd: repo }).stdout;
      expect(f.sha256).toBe(createHash("sha256").update(tip).digest("hex"));
    }
    expect(view.files.some((f: any) => f.path === "src/greet.ts")).toBe(true);
    // read-only: producing the view left the project's checkout alone
    expect(gitOut(repo, "rev-parse", "HEAD")).toBe(checkedOut.head);
    expect(gitOut(repo, "rev-parse", "--abbrev-ref", "HEAD")).toBe(checkedOut.branch);
    // no route accepts changes to it
    expect((await post(`/v1/jobs/${id}/sign-off`, {})).status).not.toBe(200);
  }, 240000);
});
