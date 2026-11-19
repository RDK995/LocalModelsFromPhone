import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/** FR193 (2) / AC192 (b): an allowed react install also installs a listed react-dom at the same exact version. */

const base = mkdtempSync(join(tmpdir(), "jobs-react-pair-"));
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

let argvs: string[][] = [];
let onInstall: (cwd: string) => { exit_status: number; output: string; timed_out: boolean } = () => ({ exit_status: 0, output: "installed", timed_out: false });
const installRunner = async (cwd: string, argv: string[], _timeoutMs: number) => {
  argvs.push(argv);
  return onInstall(cwd);
};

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

async function allowedJob(afterApprove: Array<string | (() => string)>, packageJson?: object): Promise<any> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  // A valid package request is installed at once (FR255), so the project's package.json is set before the add_package reply is handed out.
  const seeded = (reply: string | (() => string)): string | (() => string) =>
    packageJson === undefined || typeof reply !== "string" || !reply.includes('"add_package"')
      ? reply
      : () => {
          const path = join(worktreesDir, job.id);
          const file = join(path, "package.json");
          writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf-8")), ...packageJson }));
          Bun.spawnSync(["git", "add", "package.json"], { cwd: path });
          Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "package.json for the test"], { cwd: path });
          return reply;
        };
  replies.push(goodSteps, ...afterApprove.map(seeded));
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return waitUntil(job.id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "an end state");
}
const kinds = (job: any) => job.events.map((e: any) => e.kind);
const gitOut = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString();
const taskSha = (cwd: string) => gitOut(cwd, "log", "--format=%H", "--grep=^ken-code: task 1").trim().split("\n")[0];
const taskCommitFiles = (cwd: string) => gitOut(cwd, "show", "--name-only", "--format=", taskSha(cwd)).trim().split("\n").sort();
const installNothing = () => ({ exit_status: 0, output: "installed", timed_out: false });


describe("react install pairs with a listed react-dom (FR193 (2), AC192 (b))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("react@19.0.0 with react-dom listed installs both at 19.0.0 and records an event", async () => {
    onInstall = installNothing;
    argvs = [];
    const job = await allowedJob([goodPlan, addPackage("react", "19.0.0"), fix, finish], { dependencies: { "react-dom": "^19.0.0" } });
    expect(job.state).toBe("ready_for_sign_off");
    expect(argvs.filter((a) => a[1] === "add")).toEqual([["bun", "add", "--exact", "react@19.0.0", "react-dom@19.0.0"]]);
    expect(job.events.find((e: any) => e.kind === "react_pair_installed").detail).toBe("task 1: react-dom@19.0.0 installed with react@19.0.0");
    expect(job.checks.find((c: any) => c.check === "package_install").command).toBe("bun add --exact react@19.0.0 react-dom@19.0.0");
  }, 240000);

  it("react@19.0.0 with no react-dom listed installs only react and records no pair event", async () => {
    onInstall = installNothing;
    argvs = [];
    const job = await allowedJob([goodPlan, addPackage("react", "19.0.0"), fix, finish], { dependencies: {} });
    expect(job.state).toBe("ready_for_sign_off");
    expect(argvs.filter((a) => a[1] === "add")).toEqual([["bun", "add", "--exact", "react@19.0.0"]]);
    expect(kinds(job)).not.toContain("react_pair_installed");
  }, 240000);
});
