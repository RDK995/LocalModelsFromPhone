import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * FR162 (2) / AC160 (b): after an allowed npm react-dom install in a TypeScript project the server sets
 * the worktree's tsconfig.json for React (jsx "react-jsx", "DOM" in lib), the task commits it past the
 * file guard, and an event says so. Another package leaves it alone; a tsconfig.json that does not parse
 * is left as it was with a tsconfig_not_set event.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-react-tsconfig-"));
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

let onInstall: (cwd: string) => { exit_status: number; output: string; timed_out: boolean } = () => ({ exit_status: 0, output: "installed", timed_out: false });
const installRunner = async (cwd: string, _argv: string[], _timeoutMs: number) => onInstall(cwd);

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 1, taskTurnCap: 8, taskWallMs: 60000, installRunner, installTimeoutMs: 1234 } },
});
afterAll(() => server.stop(true));
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-3), job.checks.slice(-3)])}`);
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
const addPackage = (pkg: string, version: string) =>
  JSON.stringify({ action: "add_package", registry: "npm", package: pkg, version, reason: "the UI needs it" });

async function allowedJob(afterApprove: Array<string | (() => string)>): Promise<any> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(goodSteps, ...afterApprove);
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "package", "waiting for a package answer");
  expect((await post(`/v1/jobs/${job.id}/package/allow`)).status).toBe(200);
  return waitUntil(job.id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "an end state");
}
const kinds = (job: any) => job.events.map((e: any) => e.kind);
const gitOut = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString();
const taskSha = (cwd: string) => gitOut(cwd, "log", "--format=%H", "--grep=^ken-code: task 1").trim().split("\n")[0];
const taskCommitFiles = (cwd: string) => gitOut(cwd, "show", "--name-only", "--format=", taskSha(cwd)).trim().split("\n").sort();
const installNothing = () => ({ exit_status: 0, output: "installed", timed_out: false });

describe("react-dom sets up tsconfig.json (FR162 (2), AC160 (b))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("an allowed react-dom install sets jsx and DOM, the task commits tsconfig.json, and an event is recorded", async () => {
    onInstall = installNothing;
    const job = await allowedJob([goodPlan, addPackage("react-dom", "18.3.1"), fix, finish]);
    expect(job.state).toBe("ready_for_sign_off");
    expect(kinds(job)).toContain("tsconfig_set_for_react");
    expect(kinds(job)).not.toContain("tsconfig_not_set");
    expect(job.checks.filter((c: any) => c.check === "guard").every((c: any) => c.exit_status === 0)).toBe(true);
    expect(taskCommitFiles(job.worktree.path)).toEqual(["src/greet.ts", "tsconfig.json"]);
    const committed = JSON.parse(gitOut(job.worktree.path, "show", `${taskSha(job.worktree.path)}:tsconfig.json`));
    expect(committed.compilerOptions.jsx).toBe("react-jsx");
    expect(committed.compilerOptions.lib).toEqual(["ES2022", "DOM"]);
    expect(committed.compilerOptions.strict).toBe(true);
    expect(committed.compilerOptions.types).toEqual(["bun"]);
  }, 240000);

  it("an allowed package other than react-dom leaves tsconfig.json unchanged and records neither event", async () => {
    onInstall = installNothing;
    const job = await allowedJob([goodPlan, addPackage("left-pad", "1.3.0"), fix, finish]);
    expect(job.state).toBe("ready_for_sign_off");
    expect(kinds(job)).not.toContain("tsconfig_set_for_react");
    expect(kinds(job)).not.toContain("tsconfig_not_set");
    expect(taskCommitFiles(job.worktree.path)).toEqual(["src/greet.ts"]);
    const text = readFileSync(join(job.worktree.path, "tsconfig.json"), "utf-8");
    expect(JSON.parse(text).compilerOptions.jsx).toBeUndefined();
  }, 240000);

  it("a tsconfig.json that does not parse is left as it was and a tsconfig_not_set event is recorded", async () => {
    const commented = '{\n  // not plain JSON\n  "compilerOptions": {}\n}\n';
    onInstall = (cwd) => {
      writeFileSync(join(cwd, "tsconfig.json"), commented);
      return { exit_status: 0, output: "installed", timed_out: false };
    };
    const job = await allowedJob([goodPlan, addPackage("react-dom", "18.3.1"), fix, finish]);
    expect(kinds(job)).toContain("tsconfig_not_set");
    expect(kinds(job)).not.toContain("tsconfig_set_for_react");
    expect(job.events.find((e: any) => e.kind === "tsconfig_not_set").detail).toContain("plain JSON");
    expect(readFileSync(join(job.worktree.path, "tsconfig.json"), "utf-8")).toBe(commented);
  }, 240000);
});
