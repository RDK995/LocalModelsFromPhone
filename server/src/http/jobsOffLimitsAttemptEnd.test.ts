import { describe, it, expect, afterAll } from "bun:test";
import { createHash } from "crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/*
 * M63zzzzzzd-C2 (FR243 (2), (4), owner decision 2026-11-16 "Use it more widely"; replaces FR223's two-in-a-row trigger): a green
 * attempt that ENDS with the locked red test still failing on an assertion mismatch counts as blocked at that first attempt end.
 * No FR223 fixed rule decides this failure, so the one review-model decision opens before any turn of attempt 2: allow sends the
 * test back through the red gate (the rewrite must fail first, then it is locked with its new sha256); keep lets attempt 2 run as
 * today and no second decision or dispute opens in the task. A mismatch inside an attempt that later passes opens nothing.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-offlimits-attemptend-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<string | (() => string)> = [];
const reviewReplies: string[] = [];
const requests: any[] = [];
const JOB = "job-model-x";
const REVIEW = "review-model-y";
const fakeOllama = {
  tags: async () => ({ models: [{ name: JOB, size: 1, details: {} }, { name: REVIEW, size: 2, details: {} }] }),
  chat: (request: any) => {
    requests.push(request);
    const next = request.model === REVIEW ? reviewReplies.shift() : replies.shift();
    const content = typeof next === "function" ? next() : next ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true, load_duration: 1, prompt_eval_count: 1, prompt_eval_duration: 1, eval_count: 1, eval_duration: 1 };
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
function makeServer(tag: string, taskTurnCap: number) {
  const dirs = { jobsDir: join(base, `jobs-${tag}`), worktreesDir: join(base, `worktrees-${tag}`) };
  const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { jobModel: { ok: true, model: JOB, numCtx: 8192, reviewModel: REVIEW }, scenarioReview: false, stepDefinitionReview: false, ...dirs, taskLimits: { taskAttemptCap: 6, redGreen: true, taskTurnCap } } });
  afterAll(() => server.stop(true));
  return { server, ...dirs };
}
/** Four turns per attempt: attempt 1 is the red write, the red finish and two green finishes. */
const serverA = makeServer("a", 4);
/** Six turns per attempt, so one attempt can fail a check and still pass later. */
const serverWide = makeServer("wide", 6);
let active = serverA;
const url = (p: string) => `http://127.0.0.1:${active.server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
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
  scenarios: [{ name: "Shout at Ann", given: [{ phrase: "the name {string}", args: ["Ann"] }], when: [{ phrase: "I greet them", args: [] }], then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }] }],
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
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";

let currentJobId = "";
async function approved(afterApprove: Array<string | (() => string)>, review: string[]): Promise<string> {
  replies.length = 0;
  reviewReplies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(goodSteps, ...afterApprove);
  reviewReplies.push(...review);
  requests.length = 0;
  currentJobId = job.id;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const settled = (j: any) => j.state !== "running" && j.state !== "planning";
const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const lockOf = (job: any, path: string): string | undefined => (job.protected_tests ?? []).find((t: any) => t.path === path)?.sha256;
const decisions = (job: any) => job.events.filter((e: any) => e.kind === "off_limits_decision");
const disputes = (job: any) => job.events.filter((e: any) => e.kind === "red_test_dispute" || e.kind === "red_test_dispute_decided");
const verdict = (v: string, reason: string) => JSON.stringify({ verdict: v, reason });

interface Seen {
  testExists: boolean;
  lock: string | undefined;
  kinds: string[];
  feedback: string;
}
function peeker(path: string) {
  const seen: Seen[] = [];
  const at = (reply: string) => () => {
    const job = JSON.parse(readFileSync(join(active.jobsDir, `${currentJobId}.json`), "utf-8"));
    seen.push({ testExists: existsSync(join(job.worktree.path, path)), lock: lockOf(job, path), kinds: kinds(job), feedback: requests[requests.length - 1].messages.at(-1).content });
    return reply;
  };
  return { seen, at };
}

const LOUD = "src/loud.test.ts";
const LOUD_CALL = '(greet as (n: string, l?: boolean) => string)("Ann", true)';
const CLEAN = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect(${LOUD_CALL}).toBe("HELLO, ANN!");\n});\n`;
const CLEAN_REWRITTEN = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("shouts at Ann", () => {\n  const shouted = ${LOUD_CALL};\n  expect(shouted).toBe("HELLO, ANN!");\n});\n`;
const GREEN = edit("src/greet.ts", GREET_LOUD);
const task = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };

describe("an attempt that ends with the locked red test failing on its answer opens the one review-model decision (M63zzzzzzd-C2)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("(i) the decision opens at the end of attempt 1, made by the review model; allow sends the test back through the red gate", async () => {
    active = serverA;
    const red = peeker(LOUD);
    const reason = "the test asks for upper-case output the scenario never states";
    const id = await approved([planOf(task), edit(LOUD, CLEAN), finish, finish, finish, red.at(edit(LOUD, CLEAN_REWRITTEN)), finish, GREEN, finish], [verdict("allow", reason)]);
    const job = await waitUntil(id, settled, "settled");
    expect(job.state).toBe("ready_for_sign_off");
    expect(decisions(job).length).toBe(1);
    expect(decisions(job)[0].detail).toBe(`task 1: decided by the review model on ${LOUD} (green check): allow: ${reason}`);
    // made by the review model, never the job (worker) model
    const decided = requests.filter((r) => r.model === REVIEW);
    expect(decided.length).toBe(1);
    expect(decided[0].messages.length).toBe(2);
    const calls = job.model_calls.filter((c: any) => c.step === "off_limits_decision");
    expect(calls.length).toBe(1);
    expect(calls[0].model).toBe(REVIEW);
    // at the end of attempt 1, before any attempt 2 turn: no retry, no dispute; the test was removed and unlocked
    expect(red.seen.length).toBe(1);
    expect(red.seen[0].kinds).toContain("off_limits_decision");
    expect(red.seen[0].kinds).not.toContain("task_retry");
    expect(red.seen[0].testExists).toBe(false);
    expect(red.seen[0].lock).toBeUndefined();
    expect(red.seen[0].feedback).toContain(`The locked test ${LOUD} was found wrong (review model)`);
    expect(disputes(job).length).toBe(0);
    // the rewrite failed first, passed the red gate and is locked with its new sha256
    const k = kinds(job);
    expect(k.lastIndexOf("red_passed")).toBeGreaterThan(k.indexOf("off_limits_decision"));
    expect(k.filter((x) => x === "red_passed").length).toBe(2);
    expect(lockOf(job, LOUD)).toBe(sha(CLEAN_REWRITTEN));
    expect(k).not.toContain("task_retry");
  }, 240000);

  it("(ii) keep: attempt 2 runs as today with the same lock and no second decision or dispute opens in the task", async () => {
    active = serverA;
    const p = peeker(LOUD);
    // attempt 1 ends on the turn cap, attempt 2 on the loop guard (the same mismatch again), attempt 3 (fresh) passes
    const id = await approved([planOf(task), edit(LOUD, CLEAN), finish, finish, finish, p.at(finish), finish, finish, GREEN, finish], [verdict("keep", "a correct greet could pass it"), verdict("allow", "never asked")]);
    const job = await waitUntil(id, settled, "settled");
    expect(job.state).toBe("ready_for_sign_off");
    expect(decisions(job).length).toBe(1);
    expect(decisions(job)[0].detail).toBe(`task 1: decided by the review model on ${LOUD} (green check): keep: a correct greet could pass it`);
    expect(p.seen[0].kinds).toContain("off_limits_decision");
    expect(p.seen[0].lock).toBe(sha(CLEAN));
    const k = kinds(job);
    expect(k.indexOf("off_limits_decision")).toBeLessThan(k.indexOf("task_retry"));
    expect(k).toContain("task_retry_fresh");
    expect(disputes(job).length).toBe(0);
    expect(requests.filter((r) => r.model === REVIEW).length).toBe(1);
    expect(lockOf(job, LOUD)).toBe(sha(CLEAN));
  }, 240000);

  it("(iii) a mismatch inside an attempt that later passes opens nothing", async () => {
    active = serverWide;
    const id = await approved([planOf(task), edit(LOUD, CLEAN), finish, finish, GREEN, finish], [verdict("allow", "never asked")]);
    const job = await waitUntil(id, settled, "settled");
    expect(job.state).toBe("ready_for_sign_off");
    expect(job.task_stages.some((s: any) => s.stage === "green" && s.result === "passed")).toBe(true);
    expect(decisions(job).length).toBe(0);
    expect(disputes(job).length).toBe(0);
    expect(requests.filter((r) => r.model === REVIEW).length).toBe(0);
    expect(kinds(job)).not.toContain("task_retry");
  }, 240000);
});
