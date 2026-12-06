import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-signoff-approve-"));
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
/**
 * A later job on the same project, after an earlier job's shout step was approved into the server
 * step library: since M51zj a step marked new may not repeat a library step's words, so the later
 * job words its new step its own way.
 */
const shoutAgain = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: 'the loud greeting reads "HELLO, ANN!"' }],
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


describe("approve at sign-off", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M41-AC2: approve removes the worktree, keeps the branch, merges and pushes nothing, and the new steps join the library, frozen", async () => {
    const repo = join(base, "root", "demo");
    const early = await post("/v1/jobs", { project: "demo", request: "x" });
    const earlyJob = (await early.json()) as any;
    const tooEarly = await post(`/v1/jobs/${earlyJob.id}/sign-off/approve`);
    expect(tooEarly.status).toBe(409);
    expect(((await tooEarly.json()) as any).error).toBe("wrong_state");
    expect((await post("/v1/jobs/no-such-job/sign-off/approve")).status).toBe(404);
    await waitUntil(earlyJob.id, (j) => j.state !== "clarifying", "settled");

    const id = await approved([goodPlan, fix, finish]);
    const ready = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(ready.state).toBe("ready_for_sign_off");
    const branch = `ken-code/${id}`;
    const before = {
      name: gitOut(repo, "rev-parse", "--abbrev-ref", "HEAD"),
      head: gitOut(repo, "rev-parse", "HEAD"),
      tip: gitOut(repo, "rev-parse", branch),
    };
    expect(existsSync(ready.worktree.path)).toBe(true);

    const res = await post(`/v1/jobs/${id}/sign-off/approve`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.state).toBe("approved");
    expect(body.branch).toBe(branch);
    expect(body.worktree.branch).toBe(branch);
    expect(body.decisions).toHaveLength(1);
    expect(body.decisions[0].kind).toBe("approve");
    expect(typeof body.decisions[0].at).toBe("string");
    expect(kinds(body)).toContain("approved");

    expect(existsSync(ready.worktree.path)).toBe(false);
    expect(gitOut(repo, "worktree", "list")).not.toContain(ready.worktree.path);
    expect(gitOut(repo, "rev-parse", branch)).toBe(before.tip);
    expect(gitOut(repo, "rev-parse", "--abbrev-ref", "HEAD")).toBe(before.name);
    expect(gitOut(repo, "rev-parse", "HEAD")).toBe(before.head);
    expect(gitOut(repo, "remote")).toBe("");
    expect(gitCount(repo, branch)).toBe(gitCount(repo, before.tip));
    const stored = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    expect(stored.state).toBe("approved");
    // the approve path runs only `git worktree remove`: no push, merge or rebase anywhere in it
    const service = readFileSync(join(import.meta.dir, "../jobs/jobs.ts"), "utf-8");
    const approvePath = service.slice(service.indexOf("async approveSignOff"), service.indexOf("/** Resolves when everything queued"));
    expect(approvePath).not.toMatch(/"push"|merge|rebase|spawn|"git"/);
    const wt = readFileSync(join(import.meta.dir, "../jobs/worktree.ts"), "utf-8");
    const removal = wt.slice(wt.indexOf("export async function removeJobWorktree"));
    expect(removal).toContain('"git", "worktree", "remove"');
    expect(removal).not.toMatch(/"push"|"merge"|"rebase"|"branch"/);

    // not approvable twice
    expect((await post(`/v1/jobs/${id}/sign-off/approve`)).status).toBe(409);

    // the step library: the job's new step, frozen
    const phrase = 'the greeting shouts "HELLO, ANN!"';
    const library = JSON.parse(readFileSync(join(jobsDir, "step-library", "demo.json"), "utf-8")) as any[];
    const entry = library.find((e) => e.phrase === phrase);
    expect(entry).toBeDefined();
    expect(entry.frozen).toBe(true);
    expect(entry.job).toBe(id);
    expect(typeof entry.at).toBe("string");
    expect(entry.files.map((f: any) => f.path)).toEqual(ready.frozen_checks.files.map((f: any) => f.path).filter((p: string) => p.startsWith("features/steps/")));
    expect(entry.files.map((f: any) => f.path)).toContain("features/steps/shout.steps.ts");
    expect(entry.files[0].sha256).toMatch(/^[0-9a-f]{64}$/);
    // the library directory does not show up as a job
    const listed = (await (await get("/v1/jobs")).json()) as any;
    expect(listed.jobs.every((j: any) => typeof j.id === "string")).toBe(true);

    // the next job's scenario proposal is offered the phrase
    replies.length = 0;
    replies.push(JSON.stringify({ questions: [] }), shoutAgain);
    requests.length = 0;
    const next = (await (await post("/v1/jobs", { project: "demo", request: "again" })).json()) as any;
    await waitUntil(next.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
    const proposalRequest = requests.find((r) => r.format?.properties?.scenarios);
    expect(JSON.stringify(proposalRequest.format)).toContain(phrase.replace(/"/g, '\\"'));
  }, 240000);
});
