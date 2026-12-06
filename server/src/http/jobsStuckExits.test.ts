import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * FR71, FR72 / M45-AC3: from stuck (worktree kept) the owner can send the job back with a note (one more
 * round, counted toward the limit of 2 send-backs) or throw it away (confirmed: worktree and branch deleted).
 */

const base = mkdtempSync(join(tmpdir(), "jobs-stuck-exits-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<string | (() => string)> = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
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
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir: join(base, "wt"), taskLimits: { taskTurnCap: 2, taskWallMs: 600_000, taskAttemptCap: 1 } },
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
const settled = (id: string, state: string) => waitUntil(id, (j) => j.state === state || j.state === "ready_for_sign_off" || j.state === "stuck", state);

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
const comment = JSON.stringify({ action: "edit", path: "src/greet.ts", search: "export function greet", replace: "// shouts when asked\nexport function greet" });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const planRequests = () => requests.filter((r) => r.format?.properties?.tasks);
const gitOut = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString().trim();

/** FR131: these tests are about the stuck record, so the job is recorded as already sent back once for untestable checks; its first exhaustion of the 4 step-definition attempts makes it stuck. */
function alreadySentBackOnce(id: string): void {
  const file = join(base, "jobs", `${id}.json`);
  const stored = JSON.parse(readFileSync(file, "utf-8"));
  stored.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  writeFileSync(file, JSON.stringify(stored));
}

/** A job driven to stuck: the worker only finishes, so the scenario fails on the one allowed attempt. */
async function stuckJob(): Promise<any> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "approval");
  replies.push(goodSteps, goodPlan, finish);
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  const stuck = await settled(job.id, "stuck");
  expect(stuck.state).toBe("stuck");
  expect(stuck.stuck.failing_check).toBe("scenarios");
  return stuck;
}

describe("the two exits from stuck (M45-AC3)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("send back with a note from stuck runs one more round; it counts toward the limit of 2", async () => {
    const stuck = await stuckJob();
    const id = stuck.id as string;

    for (const bad of [{}, { note: "" }, { note: "  " }, { note: 5 }]) {
      const res = await post(`/v1/jobs/${id}/send-back`, bad);
      expect(res.status).toBe(400);
      expect(((await res.json()) as any).error).toBe("invalid_request");
    }
    expect(((await (await get(`/v1/jobs/${id}`)).json()) as any).state).toBe("stuck");

    // round 1, from stuck
    requests.length = 0;
    replies.length = 0;
    replies.push(goodPlan, fix, finish);
    const res1 = await post(`/v1/jobs/${id}/send-back`, { note: "S1" });
    expect(res1.status).toBe(200);
    const body1 = (await res1.json()) as any;
    expect(body1.state).toBe("running");
    expect(body1.stuck).toBeNull();
    expect(body1.decisions.map((d: any) => d.kind)).toEqual(["send_back"]);
    expect(body1.decisions[0].note).toBe("S1");
    const again1 = await settled(id, "ready_for_sign_off");
    expect(again1.state).toBe("ready_for_sign_off");
    expect(planRequests()).toHaveLength(1);
    expect(planRequests()[0].messages.map((m: any) => m.content).join("\n")).toContain("S1");
    expect(again1.earlier_plans).toHaveLength(1);
    expect(again1.decisions).toHaveLength(1);

    // round 2, from sign-off: counts together with the one from stuck
    requests.length = 0;
    replies.length = 0;
    replies.push(goodPlan, comment, finish);
    expect((await post(`/v1/jobs/${id}/send-back`, { note: "S2" })).status).toBe(200);
    const again2 = await settled(id, "ready_for_sign_off");
    expect(again2.state).toBe("ready_for_sign_off");
    expect(again2.decisions.map((d: any) => d.note)).toEqual(["S1", "S2"]);

    // a third is refused and nothing changes
    const res3 = await post(`/v1/jobs/${id}/send-back`, { note: "S3" });
    expect(res3.status).toBe(409);
    expect(((await res3.json()) as any).error).toBe("send_back_limit");
    expect(((await (await get(`/v1/jobs/${id}`)).json()) as any)).toEqual(again2);
  }, 480000);

  it("a second send-back from stuck again is refused as the third", async () => {
    const stuck = await stuckJob();
    const id = stuck.id as string;
    // first send-back from stuck, and the round gets stuck again (the worker only finishes)
    replies.length = 0;
    replies.push(goodPlan, finish);
    expect((await post(`/v1/jobs/${id}/send-back`, { note: "A" })).status).toBe(200);
    const again = await waitUntil(id, (j) => j.state === "stuck" && j.decisions.length === 1 && j.events.at(-1).kind === "stuck" && j.stuck !== null, "stuck again");
    expect(again.state).toBe("stuck");
    replies.length = 0;
    replies.push(goodPlan, finish);
    expect((await post(`/v1/jobs/${id}/send-back`, { note: "B" })).status).toBe(200);
    const third = await waitUntil(id, (j) => j.state === "stuck" && j.decisions.length === 2 && j.events.at(-1).kind === "stuck" && j.stuck !== null, "stuck a third time");
    const refused = await post(`/v1/jobs/${id}/send-back`, { note: "C" });
    expect(refused.status).toBe(409);
    expect(((await refused.json()) as any).error).toBe("send_back_limit");
    expect(((await (await get(`/v1/jobs/${id}`)).json()) as any).decisions).toEqual(third.decisions);
  }, 480000);

  it("wrong state names both allowed states", async () => {
    const early = (await (await post("/v1/jobs", { project: "demo", request: "x" })).json()) as any;
    const res = await post(`/v1/jobs/${early.id}/send-back`, { note: "n" });
    expect(res.status).toBe(409);
    const body = (await res.json()) as any;
    expect(body.error).toBe("wrong_state");
    expect(JSON.stringify(body)).toContain("stuck");
    expect(JSON.stringify(body)).toContain("sign-off");
    await waitUntil(early.id, (j) => j.state !== "clarifying", "settled");
  }, 240000);

  it("throw away from stuck: refused without confirm; with confirm the worktree and the branch are deleted", async () => {
    const stuck = await stuckJob();
    const id = stuck.id as string;
    const repo = join(base, "root", "demo");
    const branch = stuck.worktree.branch as string;
    expect(existsSync(stuck.worktree.path)).toBe(true);

    for (const body of [undefined, {}, { confirm: false }, { confirm: "yes" }]) {
      const res = await post(`/v1/jobs/${id}/throw-away`, body);
      expect(res.status).toBe(400);
      expect(((await res.json()) as any).error).toBe("confirmation_required");
    }
    const still = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    expect(still.state).toBe("stuck");
    expect(existsSync(stuck.worktree.path)).toBe(true);

    const res = await post(`/v1/jobs/${id}/throw-away`, { confirm: true });
    expect(res.status).toBe(200);
    expect(((await res.json()) as any).state).toBe("thrown_away");
    expect(existsSync(stuck.worktree.path)).toBe(false);
    expect(gitOut(repo, "branch", "--list", branch)).toBe("");
    expect(((await (await get(`/v1/jobs/${id}`)).json()) as any).state).toBe("thrown_away");
  }, 240000);

  it("from stuck before the checks were frozen (red gate): send back is refused as wrong_state and recorded nothing; throw away still works", async () => {
    // step definitions that the red gate rejects three times: pending, no assertion, does not compile
    const pendingSteps = JSON.stringify({ files: [{ path: "features/steps/shout.steps.ts", content: `${HEAD}Then("the greeting shouts {string}", (_expected: string) => {\n  assert.ok(true);\n  return "pending";\n});\n` }] });
    const noAssertionSteps = JSON.stringify({ files: [{ path: "features/steps/shout.steps.ts", content: `${HEAD}Then("the greeting shouts {string}", (_expected: string) => {});\n` }] });
    const wontCompileSteps = JSON.stringify({ files: [{ path: "features/steps/shout.steps.ts", content: `${HEAD}const broken: number = "not a number";\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(broken, expected);\n});\n` }] });
    replies.length = 0;
    replies.push(JSON.stringify({ questions: [] }), shout);
    const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "approval");
    alreadySentBackOnce(job.id);
    replies.push(pendingSteps, noAssertionSteps, wontCompileSteps);
    expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
    const stuck = await waitUntil(job.id, (j) => j.state === "stuck", "stuck at the red gate");
    const id = stuck.id as string;
    expect(stuck.state).toBe("stuck");
    expect(stuck.frozen_checks).toBeNull();
    const repo = join(base, "root", "demo");
    const branch = stuck.worktree.branch as string;
    expect(existsSync(stuck.worktree.path)).toBe(true);

    const res = await post(`/v1/jobs/${id}/send-back`, { note: "try again" });
    expect(res.status).toBe(409);
    expect(((await res.json()) as any).error).toBe("wrong_state");
    const after = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    expect(after.state).toBe("stuck");
    expect(after.decisions.filter((d: any) => d.kind === "send_back")).toHaveLength(0);
    expect(after.decisions).toEqual(stuck.decisions);

    const thrown = await post(`/v1/jobs/${id}/throw-away`, { confirm: true });
    expect(thrown.status).toBe(200);
    expect(((await thrown.json()) as any).state).toBe("thrown_away");
    expect(existsSync(stuck.worktree.path)).toBe(false);
    expect(gitOut(repo, "branch", "--list", branch)).toBe("");
  }, 240000);
});
