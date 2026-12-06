import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";

const base = mkdtempSync(join(tmpdir(), "jobs-record-"));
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
let server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir } });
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
const shoutAgainSteps = JSON.stringify({
  files: [
    {
      path: "features/steps/loud.steps.ts",
      // red until src/greet.ts gets a loud mode, as goodSteps
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the loud greeting reads {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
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

const question = { text: "Which greeting?", options: [{ label: "Loud", suggested: true }, { label: "Quiet", suggested: false }] };
const onDisk = (id: string) => JSON.parse(readFileSync(join(jobsDir, `${id}.json`), "utf-8")) as any;
const bodies = async (id: string) => ({
  job: await (await get(`/v1/jobs/${id}`)).json(),
  signOff: await (await get(`/v1/jobs/${id}/sign-off`)).json(),
});

describe("the job record (FR76)", () => {
  let idA = "";
  let idB = "";
  let before: Record<string, any> = {};

  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M41-AC5: a job with questions, approved, holds everything FR76 lists", async () => {
    replies.length = 0;
    requests.length = 0;
    logLines.length = 0;
    replies.push(JSON.stringify({ questions: [question] }));
    const created = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    idA = created.id;
    await waitUntil(idA, (j) => j.state === "waiting_for_you" && j.waiting_for === "answers", "questions");
    replies.push(shout);
    expect((await post(`/v1/jobs/${idA}/answers`, { answers: [{ question: 0, option: 0 }] })).status).toBe(200);
    await waitUntil(idA, (j) => j.waiting_for === "approval", "approval");
    replies.push(goodSteps, goodPlan, fix, finish);
    expect((await post(`/v1/jobs/${idA}/approve`)).status).toBe(200);
    const ready = await waitUntil(idA, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(ready.state).toBe("ready_for_sign_off");
    const pre = await bodies(idA);
    expect((pre.signOff as any).files.length).toBeGreaterThan(0);
    expect((await post(`/v1/jobs/${idA}/sign-off/approve`)).status).toBe(200);

    const rec = onDisk(idA);
    expect(rec.request).toBe("shout at people");
    expect(rec.questions).toHaveLength(1);
    expect(rec.answers).toHaveLength(1);
    expect(rec.answers[0]).toMatchObject({ question: 0, option: 0 });
    expect(typeof rec.answers[0].at).toBe("string");
    expect(rec.approved_scenarios.feature).toContain("Shout at Ann");
    expect(rec.plan.tasks).toHaveLength(1);
    expect(typeof rec.plan.at).toBe("string");

    // one model_calls entry per request the fake Ollama received
    expect(rec.model_calls).toHaveLength(requests.length);
    expect(rec.model_calls.map((c: any) => c.step).slice(0, 4)).toEqual(["questions", "proposal", "step_definitions", "plan"]);
    expect(rec.model_calls.slice(4).every((c: any) => c.step === "worker")).toBe(true);
    for (const c of rec.model_calls) {
      expect(typeof c.at).toBe("string");
      expect(typeof c.model).toBe("string");
      expect(typeof c.duration_ms).toBe("number");
      expect(["ok", "invalid", "error"]).toContain(c.outcome);
    }
    // every FR41 log line has a matching entry, same step and order
    expect(logLines.length).toBeGreaterThan(0);
    expect(logLines.map((l) => l.step)).toEqual(rec.model_calls.map((c: any) => c.step).filter((s: string) => s === "plan" || s === "worker" || s === "proposal" || s === "step_definitions"));

    expect(rec.checks.length).toBeGreaterThan(0);
    for (const c of rec.checks) {
      expect(typeof c.at).toBe("string");
      expect(typeof c.command).toBe("string");
      expect(c.command.length).toBeGreaterThan(0);
      expect(typeof c.exit_status).toBe("number");
      expect(typeof c.output).toBe("string");
    }
    expect(rec.frozen_checks.files.length).toBeGreaterThan(0);
    for (const f of rec.frozen_checks.files) expect(f.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(Array.isArray(rec.protected_tests)).toBe(true);
    for (const f of rec.protected_tests) expect(f.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(rec.sign_off.files.length).toBeGreaterThan(0);
    for (const f of rec.sign_off.files) expect(f.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(rec.decisions).toHaveLength(1);
    expect(rec.decisions[0].kind).toBe("approve");
    expect(typeof rec.decisions[0].at).toBe("string");
    for (const e of rec.events) expect(typeof e.at).toBe("string");
    expect(typeof rec.created_at).toBe("string");
    expect(typeof rec.updated_at).toBe("string");
  }, 240000);

  it("a second job left at sign-off, then bodies from a new server match", async () => {
    replies.length = 0;
    replies.push(JSON.stringify({ questions: [] }), shoutAgain);
    const created = (await (await post("/v1/jobs", { project: "demo", request: "shout again" })).json()) as any;
    idB = created.id;
    await waitUntil(idB, (j) => j.waiting_for === "approval", "approval");
    replies.push(shoutAgainSteps, goodPlan, fix, finish);
    expect((await post(`/v1/jobs/${idB}/approve`)).status).toBe(200);
    const ready = await waitUntil(idB, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(ready.state).toBe("ready_for_sign_off");

    before = { a: await bodies(idA), b: await bodies(idB) };
    expect((before.b.signOff as any).files.length).toBeGreaterThan(0);
    expect((before.a.job as any).state).toBe("approved");
    server.stop(true);
    server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir } });
    expect(await bodies(idA)).toEqual(before.a);
    expect(await bodies(idB)).toEqual(before.b);
  }, 240000);
});
