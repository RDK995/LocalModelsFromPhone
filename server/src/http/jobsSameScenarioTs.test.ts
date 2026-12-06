import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import type { TaskLimits } from "../jobs/jobs";

/**
 * M51zzv-AC2 / FR71 (amended 2026-10-24): the same approved scenario failing in three different tasks makes the job stuck at once
 * for a TypeScript job too, where every task has several scenarios (cucumber-js lists failures as `1) <name> # file:line`).
 */

const base = mkdtempSync(join(tmpdir(), "jobs-same-ts-"));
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
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => servers.forEach((s) => s.stop(true)));

function serverWith(name: string, limits: TaskLimits) {
  const server = createServer({
    ollama: fakeOllama,
    port: 0,
    projects: { configFile },
    jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, `jobs-${name}`), worktreesDir: join(base, `wt-${name}`), taskLimits: { clock: () => 0, ...limits } },
  });
  servers.push(server);
  return {
    post: (path: string, body?: unknown) => fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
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

const thenShout = { new_step: 'the greeting shouts "HELLO, ANN!"' };
const scenario = (name: string) => ({ name, given: [{ phrase: "the name {string}", args: ["Ann"] }], when: [{ phrase: "I greet them", args: [] }], then: [thenShout] });
const SHOUT = "Shout at Ann";
const AGAIN = "Shout once more";
const shout = JSON.stringify({ feature: "Greeting", scenarios: [scenario(SHOUT), scenario(AGAIN)] });
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const goodSteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
// Every task has two scenarios, so the run's failure list must be read (no single-scenario fallback).
const task = (goal: string) => ({ goal, files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: [SHOUT, AGAIN] });
const planOf = (...tasks: ReturnType<typeof task>[]) => JSON.stringify({ tasks });
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const GREET_BROKEN = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name}!` : `Hello, ${name}!`;\n}\n";
const fix = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const brk = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_BROKEN });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const read = JSON.stringify({ action: "read", path: "src/greet.ts", start_line: 1, end_line: 2 });
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);

describe("FR71 same-scenario stop for a TypeScript job whose tasks have several scenarios (M51zzv-AC2)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("the same approved scenario failing in three different tasks makes the job stuck at once", async () => {
    const B = serverWith("same", { taskTurnCap: 2, taskWallMs: 600_000 });
    replies.length = 0;
    replies.push(JSON.stringify({ questions: [] }), shout);
    const created = (await (await B.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    await waitUntil(B, created.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    replies.push(
      goodSteps,
      planOf(task("first"), task("second"), task("third")),
      finish, read, fix, finish, // task 1: fails both scenarios, then passes
      brk, finish, fix, finish, // task 2: fails both scenarios, then passes
      brk, finish, // task 3: fails both scenarios: the third task
    );
    requests.length = 0;
    expect((await B.post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);
    const job = await waitUntil(B, created.id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off" || j.state === "waiting_for_you", "stuck");
    expect(job.state).toBe("stuck");
    expect(workerRequests().length).toBe(10);
    expect(job.stuck.reason).toContain("3 different tasks");
    expect(job.stuck.reason).toMatch(new RegExp(`"(${SHOUT}|${AGAIN})"`));
    expect(job.stuck.failing_check).toBe("scenarios");
    expect(existsSync(job.worktree.path)).toBe(true);
  }, 240000);
});
