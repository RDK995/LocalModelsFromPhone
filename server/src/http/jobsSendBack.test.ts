import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-send-back-"));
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


const sha = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");
const comment2 = edit("src/greet.ts", "// shouts when asked\n", "// shouts when asked, loudly\n");

describe("send back with a note", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M41-AC3: a send-back runs one more round with the note, scenarios frozen; a third is refused", async () => {
    const repo = join(base, "root", "demo");
    const early = (await (await post("/v1/jobs", { project: "demo", request: "x" })).json()) as any;
    const tooEarly = await post(`/v1/jobs/${early.id}/send-back`, { note: "n" });
    expect(tooEarly.status).toBe(409);
    expect(((await tooEarly.json()) as any).error).toBe("wrong_state");
    expect((await post("/v1/jobs/no-such-job/send-back", { note: "n" })).status).toBe(404);
    await waitUntil(early.id, (j) => j.state !== "clarifying", "settled");

    const id = await approved([goodPlan, fix, finish]);
    const ready = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(ready.state).toBe("ready_for_sign_off");
    const branch = `ken-code/${id}`;
    const frozen = ready.frozen_checks.files.map((f: any) => f.path) as string[];
    const hashes = () => frozen.map((p) => sha(join(ready.worktree.path, p)));
    const frozenBefore = hashes();
    const tip1 = gitOut(repo, "rev-parse", branch);
    const checks1 = ready.checks.length;

    for (const bad of [{}, { note: "" }, { note: "   " }, { note: 5 }]) {
      const res = await post(`/v1/jobs/${id}/send-back`, bad);
      expect(res.status).toBe(400);
      expect(((await res.json()) as any).error).toBe("invalid_request");
    }
    expect(((await (await get(`/v1/jobs/${id}`)).json()) as any).state).toBe("ready_for_sign_off");

    // round 1
    requests.length = 0;
    replies.length = 0;
    replies.push(goodPlan, comment, finish);
    const res1 = await post(`/v1/jobs/${id}/send-back`, { note: "N1" });
    expect(res1.status).toBe(200);
    const body1 = (await res1.json()) as any;
    expect(body1.state).toBe("running");
    expect(body1.decisions.map((d: any) => d.kind)).toEqual(["send_back"]);
    expect(body1.decisions[0].note).toBe("N1");
    expect(kinds(body1)).toContain("sent_back");
    const again1 = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready again");
    expect(again1.state).toBe("ready_for_sign_off");
    expect(planRequests()).toHaveLength(1);
    expect(planRequests()[0].messages.map((m: any) => m.content).join("\n")).toContain("N1");
    expect(again1.earlier_plans).toHaveLength(1);
    const tip2 = gitOut(repo, "rev-parse", branch);
    expect(tip2).not.toBe(tip1);
    expect(Bun.spawnSync(["git", "merge-base", "--is-ancestor", tip1, tip2], { cwd: repo }).exitCode).toBe(0);
    expect(again1.checks.length).toBeGreaterThan(checks1);
    expect(again1.checks.slice(0, checks1)).toEqual(ready.checks);
    expect(again1.checks.slice(checks1).map((c: any) => c.check)).toContain("guard");
    expect(hashes()).toEqual(frozenBefore);
    expect(again1.sign_off.head_commit).toBe(tip2);

    // round 2
    requests.length = 0;
    replies.length = 0;
    replies.push(goodPlan, comment2, finish);
    expect((await post(`/v1/jobs/${id}/send-back`, { note: "N2" })).status).toBe(200);
    const again2 = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready again");
    expect(again2.state).toBe("ready_for_sign_off");
    const text = planRequests()[0].messages.map((m: any) => m.content).join("\n");
    expect(text).toContain("N1");
    expect(text).toContain("N2");
    expect(text.indexOf("N1")).toBeLessThan(text.indexOf("N2"));
    expect(again2.earlier_plans).toHaveLength(2);
    expect(again2.decisions.map((d: any) => d.note)).toEqual(["N1", "N2"]);
    expect(hashes()).toEqual(frozenBefore);
    expect(again2.sign_off.head_commit).toBe(gitOut(repo, "rev-parse", branch));

    // a third is refused and nothing changes
    const res3 = await post(`/v1/jobs/${id}/send-back`, { note: "N3" });
    expect(res3.status).toBe(409);
    expect(((await res3.json()) as any).error).toBe("send_back_limit");
    const after = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    expect(after).toEqual(again2);
  }, 480000);
});
