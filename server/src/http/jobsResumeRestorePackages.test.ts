import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzzzr-T1 (FR234 (1), AC233): after a resume resets the worktree, the packages the owner already allowed in the job
 * are installed again before the first worker prompt of the resumed run (one packages_restored event, the prompt line,
 * the manifest in the task's commit). A resume with no allowed request records nothing.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-resume-restore-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

type Reply = string | (() => string);
const replies: Reply[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
    const next = replies.shift() ?? "{}";
    const content = typeof next === "function" ? next() : next;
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

/** The fake install runner: records each call and writes the package into package.json, as `bun add` would. */
const installs: Array<{ cwd: string; argv: string[] }> = [];
const installRunner = async (cwd: string, argv: string[]) => {
  installs.push({ cwd, argv });
  const spec = argv[argv.length - 1];
  const at = spec.lastIndexOf("@");
  const pkg = JSON.parse(readFileSync(join(cwd, "package.json"), "utf-8"));
  pkg.dependencies = { ...(pkg.dependencies ?? {}), [spec.slice(0, at)]: spec.slice(at + 1) };
  writeFileSync(join(cwd, "package.json"), `${JSON.stringify(pkg, null, 2)}\n`);
  return { exit_status: 0, output: `installed ${spec}`, timed_out: false };
};

const configFile = join(base, "projects.json");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => servers.forEach((s) => s.stop(true)));

function serverWith(name: string, turnCap: number) {
  const server = createServer({
    ollama: fakeOllama,
    port: 0,
    projects: { configFile },
    jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, `jobs-${name}`), worktreesDir: join(base, `wt-${name}`), taskLimits: { clock: () => 0, taskTurnCap: turnCap, taskWallMs: 600_000, redGreen: true, installRunner } },
  });
  servers.push(server);
  return {
    name,
    post: (path: string, body?: unknown) =>
      fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
    get: (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth }),
  };
}
type Api = ReturnType<typeof serverWith>;

async function waitUntil(api: Api, id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 120000;
  for (;;) {
    const job = (await (await api.get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-4), job.model_calls.slice(-3)])}`);
    await Bun.sleep(50);
  }
}
const waitingForPackage = (api: Api, id: string) => waitUntil(api, id, (j) => (j.state === "waiting_for_you" && j.waiting_for === "package") || j.state === "stuck", "waiting for a package answer");
const ended = (j: any) => j.state === "stuck" || j.state === "ready_for_sign_off" || (j.state === "waiting_for_you" && j.waiting_for !== "package");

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

const NEW_TEST = "src/shout.test.ts";
const SUB_TEST = "src/loud.test.ts";
const task = (goal: string, testFile: string, over: object = {}) => ({
  goal,
  files: ["src/greet.ts"],
  test_file: testFile,
  unit_test_command: `bun test ${testFile}`,
  scenarios: ["Shout at Ann"],
  ...over,
});
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const addPackage = (pkg: string, version: string) => JSON.stringify({ action: "add_package", registry: "npm", package: pkg, version, reason: "it pads strings" });
const failingTest = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n`;
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const goodSplit = planOf(task("make greet take a loud flag", SUB_TEST), task("tidy greet", "src/tidy.test.ts", { scenarios: [] }));
const kinds = (job: any) => job.events.map((e: any) => e.kind);
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const firstUser = (r: any) => r.messages[1].content as string;
const LINE = "Already installed for this job: left-pad@1.3.0. Do not ask for them again.";

function worktreeOf(api: Api): string {
  const dir = join(base, `wt-${api.name}`);
  return join(dir, readdirSync(dir)[0]);
}
/** Creates a job, approves it and scripts the worker replies from the plan on; returns the job id. */
async function start(api: Api, plan: string, afterPlan: Reply[]): Promise<string> {
  replies.length = 0;
  installs.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(api, job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(goodSteps, plan, ...afterPlan);
  requests.length = 0;
  expect((await api.post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const answer = async (api: Api, id: string, what: "allow" | "refuse") => {
  await waitingForPackage(api, id);
  expect((await api.post(`/v1/jobs/${id}/package/${what}`)).status).toBe(200);
};
const pkgJsonOf = (text: string) => JSON.parse(text) as { dependencies?: Record<string, string> };
const WAVE_TEST = "src/wave.test.ts";
const waveTest = `import { expect, test } from "bun:test";\nimport { wave } from "./greet.ts";\n\ntest("wave", () => {\n  expect(wave("Ann")).toBe("Wave, Ann!");\n});\n`;
const GREET_WAVE = `${GREET_LOUD}export function wave(name: string): string {\n  return \`Wave, \${name}!\`;\n}\n`;
const twoTasks = planOf(task("shout the greeting", NEW_TEST), task("add a wave", WAVE_TEST, { scenarios: [] }));
const git = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString();

/** Records the request a reply answers. */
let seen: any = null;
const seeing = (then: string): Reply => () => {
  seen = requests[requests.length - 1];
  return then;
};

describe("allowed packages come back after a resume (FR234 (1))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  async function runToStop(api: Api, afterTask1: Reply[]): Promise<string> {
    const id = await start(api, twoTasks, [edit(NEW_TEST, failingTest), finish, edit("src/greet.ts", GREET_LOUD), finish, ...afterTask1]);
    return id;
  }

  it("(a) a package allowed in task 2, uncommitted, is installed again after stop and resume; the prompt line and task 2's commit carry it", async () => {
    const api = serverWith("resumed", 6);
    let marked = false;
    const id = await runToStop(api, [
      addPackage("left-pad", "1.3.0"),
      () => {
        marked = true;
        return edit(WAVE_TEST, waveTest);
      },
    ]);
    await answer(api, id, "allow");
    await waitUntil(api, id, (j) => marked || ended(j), "the request after the install");
    await api.post(`/v1/jobs/${id}/stop`);
    await waitUntil(api, id, (j) => j.state === "stopped", "the job to stop");
    expect(marked).toBe(true);
    const wt = worktreeOf(api);
    const before = installs.length;
    replies.length = 0;
    seen = null;
    replies.push(seeing(edit(WAVE_TEST, waveTest)), finish, edit("src/greet.ts", GREET_WAVE), finish);
    expect((await api.post(`/v1/jobs/${id}/resume`)).status).toBe(200);
    const job = await waitUntil(api, id, ended, "an end state");
    expect(kinds(job)).toContain("task_committed");
    const events = kinds(job);
    const resumedAt = events.indexOf("resumed");
    const restoredAt = events.indexOf("packages_restored");
    expect(resumedAt).toBeGreaterThan(-1);
    expect(restoredAt).toBeGreaterThan(resumedAt);
    expect(job.events.filter((e: any) => e.kind === "packages_restored")).toEqual([
      expect.objectContaining({ detail: "task 2: re-installed after the reset: left-pad@1.3.0" }),
    ]);
    expect(installs.length - before).toBeGreaterThanOrEqual(1);
    expect(seen).not.toBeNull();
    expect(firstUser(seen)).toContain(LINE);
    expect(pkgJsonOf(git(wt, "show", "HEAD:package.json")).dependencies?.["left-pad"]).toBe("1.3.0");
  }, 240000);

  it("(b) a resume with no allowed package request records no packages_restored event", async () => {
    const api = serverWith("noreq", 6);
    let marked = false;
    const id = await runToStop(api, [
      () => {
        marked = true;
        return edit(WAVE_TEST, waveTest);
      },
    ]);
    await waitUntil(api, id, (j) => marked || ended(j), "task 2's first request");
    await api.post(`/v1/jobs/${id}/stop`);
    await waitUntil(api, id, (j) => j.state === "stopped", "the job to stop");
    replies.length = 0;
    seen = null;
    replies.push(seeing(edit(WAVE_TEST, waveTest)), finish, edit("src/greet.ts", GREET_WAVE), finish);
    expect((await api.post(`/v1/jobs/${id}/resume`)).status).toBe(200);
    const job = await waitUntil(api, id, ended, "an end state");
    expect(kinds(job)).toContain("resumed");
    expect(kinds(job)).not.toContain("packages_restored");
    expect(installs.length).toBe(0);
    expect(firstUser(seen)).not.toContain("Already installed");
  }, 240000);
});
