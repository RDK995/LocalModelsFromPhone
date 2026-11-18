import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { interactionDepsArgv } from "../jobs/interactionDeps";
import { DOM_TEST_PRELOAD_SOURCE, RTL_CLEANUP_PRELOAD_SOURCE } from "../jobs/domTestPreload";

/**
 * M63zzzzzzm-T3 (FR250 (1), (2)): wherever the job sets the simulated page up (or finds the screen kit's), and Testing Library's
 * React package is listed or imported, the server also sets its own Testing Library cleanup preload (test/rtl-cleanup.ts, listed
 * in bunfig.toml after the happy-dom entry). The file joins the task commit and is not counted as a stray change.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-rtl-cleanup-"));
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

type InstallResult = { exit_status: number; output: string; timed_out: boolean };
const installs: Array<{ cwd: string; argv: string[] }> = [];
let onInstall: (cwd: string, argv: string[]) => InstallResult = () => ({ exit_status: 0, output: "installed", timed_out: false });
const installRunner = async (cwd: string, argv: string[], _timeoutMs: number) => {
  installs.push({ cwd, argv });
  return onInstall(cwd, argv);
};
const stub = (cwd: string, name: string, js: string, dts: string) => {
  const dir = join(cwd, "node_modules", name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name, version: "1.0.0", main: "index.js", types: "index.d.ts" }));
  writeFileSync(join(dir, "index.js"), js);
  writeFileSync(join(dir, "index.d.ts"), dts);
};
const stubTestingLibrary = (cwd: string) =>
  stub(
    cwd,
    "@testing-library/react",
    "export function render(ui) { return ui; }\nexport function cleanup() {}\n",
    "export declare function render(ui: unknown): unknown;\nexport declare function cleanup(): void;\n",
  );
/** What a real `bun add happy-dom @happy-dom/global-registrator` leaves: both in devDependencies, a lock file, and the packages. */
const addsHappyDom = (cwd: string): InstallResult => {
  const file = join(cwd, "package.json");
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  pkg.devDependencies = { ...pkg.devDependencies, "happy-dom": "20.12.0", "@happy-dom/global-registrator": "20.12.0", "@testing-library/react": "16.3.0" };
  writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
  writeFileSync(join(cwd, "bun.lock"), "# lock\n");
  stub(cwd, "@happy-dom/global-registrator", "export const GlobalRegistrator = { register() {} };\n", "export declare const GlobalRegistrator: { register(): void };\n");
  stubTestingLibrary(cwd);
  return { exit_status: 0, output: "installed", timed_out: false };
};
const isHappyDomInstall = (argv: string[]) => argv.join(" ") === interactionDepsArgv().join(" ");

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 1, taskTurnCap: 8, taskWallMs: 60000, redGreen: true, installRunner, installTimeoutMs: 1234 } },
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
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-4), job.checks.slice(-3)])}`);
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
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fix = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const LOUD = "src/loud.test.ts";
const testWith = (importLine: string) =>
  `import { expect, test } from "bun:test";\n${importLine}\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n`;
const DRAWING_TEST = testWith('import { render } from "@testing-library/react";\nrender(null);');
const DRAWING_DOM_TEST = testWith('import { screen } from "@testing-library/dom";\nvoid screen;');
const PLAIN_TEST = testWith('import { basename } from "node:path";\nbasename("x");');
const task = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const planOf = (t: object) => JSON.stringify({ tasks: [t] });
const writeTest = (content: string) => JSON.stringify({ action: "edit", path: LOUD, content });

async function runJob(project: string, afterApprove: Array<string | (() => string)>): Promise<any> {
  replies.length = 0;
  installs.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project, request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(goodSteps, ...afterApprove);
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return waitUntil(job.id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "an end state");
}
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const gitOut = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString();
const taskSha = (cwd: string) => gitOut(cwd, "log", "--format=%H", "--grep=^ken-code: task 1").trim().split("\n")[0];
const taskCommitFiles = (cwd: string) => gitOut(cwd, "show", "--name-only", "--format=", taskSha(cwd)).trim().split("\n").sort();
const commit = (cwd: string, message: string) => {
  Bun.spawnSync(["git", "add", "-A"], { cwd });
  Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", message], { cwd });
};
const BUNFIG_TWO = '[test]\npreload = ["./test/happydom.ts", "./test/rtl-cleanup.ts"]\n';

/** A project with real happy-dom, Testing Library (dom and react) and the screen kit marker, as a laid kit has. */
async function kitProject(name: string, withCleanup: boolean): Promise<void> {
  await createProject(configFile, { name, language: "typescript" });
  const folder = join(base, "root", name);
  expect(Bun.spawnSync(interactionDepsArgv(), { cwd: folder }).exitCode).toBe(0);
  const added = Bun.spawnSync(["bun", "add", "--dev", "--exact", "@testing-library/dom@10.4.0", "@testing-library/react@16.3.0"], { cwd: folder });
  if (added.exitCode !== 0) throw new Error(`setup: bun add failed: ${added.stderr.toString()}`);
  const file = join(folder, "package.json");
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  pkg.kenCodeKit = "typescript-screen";
  writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
  mkdirSync(join(folder, "test"), { recursive: true });
  writeFileSync(join(folder, "test/happydom.ts"), DOM_TEST_PRELOAD_SOURCE);
  if (withCleanup) writeFileSync(join(folder, "test/rtl-cleanup.ts"), RTL_CLEANUP_PRELOAD_SOURCE);
  writeFileSync(join(folder, "bunfig.toml"), withCleanup ? BUNFIG_TWO : '[test]\npreload = ["./test/happydom.ts"]\n');
  commit(folder, "kit");
}

describe("the server sets Testing Library's cleanup preload wherever it sets the simulated page up (FR250 (1), (2))", () => {
  it("setup: ready TypeScript projects", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    await createProject(configFile, { name: "plain", language: "typescript" });
    await kitProject("kit", true);
    await kitProject("oldkit", false);
  }, 240000);

  it("(a) a test that renders with @testing-library/react, no screen kit: bunfig lists the cleanup after happy-dom, the file is the server's source, and it is in the task commit", async () => {
    onInstall = (cwd, argv) => (isHappyDomInstall(argv) ? addsHappyDom(cwd) : { exit_status: 0, output: "", timed_out: false });
    const job = await runJob("demo", [planOf(task), writeTest(DRAWING_TEST), finish, fix, finish]);
    expect(job.state).toBe("ready_for_sign_off");
    const wt = job.worktree.path;
    expect(readFileSync(join(wt, "bunfig.toml"), "utf-8")).toContain('preload = ["./test/happydom.ts", "./test/rtl-cleanup.ts"]');
    expect(readFileSync(join(wt, "test/rtl-cleanup.ts"), "utf-8")).toBe(RTL_CLEANUP_PRELOAD_SOURCE);
    expect(taskCommitFiles(wt)).toContain("test/rtl-cleanup.ts");
    expect(taskCommitFiles(wt)).toContain("test/happydom.ts");
    expect(job.events.find((e: any) => e.kind === "dom_test_preload_set").detail).toContain("test/rtl-cleanup.ts");
    expect(kinds(job)).not.toContain("dom_test_preload_not_set");
    expect(kinds(job)).toContain("red_passed");
  }, 240000);

  it("(b) a laid screen kit: the cleanup is in place and the job runs unchanged", async () => {
    onInstall = () => ({ exit_status: 0, output: "", timed_out: false });
    const job = await runJob("kit", [planOf(task), writeTest(DRAWING_DOM_TEST), finish, fix, finish]);
    expect(job.state).toBe("ready_for_sign_off");
    const wt = job.worktree.path;
    expect(installs.length).toBe(0);
    expect(readFileSync(join(wt, "bunfig.toml"), "utf-8")).toBe(BUNFIG_TWO);
    expect(readFileSync(join(wt, "test/rtl-cleanup.ts"), "utf-8")).toBe(RTL_CLEANUP_PRELOAD_SOURCE);
    expect(taskCommitFiles(wt)).not.toContain("bunfig.toml");
    expect(taskCommitFiles(wt)).not.toContain("test/rtl-cleanup.ts");
    expect(kinds(job).filter((k) => k.startsWith("dom_test_preload"))).toEqual([]);
  }, 240000);

  it("(b2) a screen kit laid before the cleanup existed gets it set, and the task commit holds it", async () => {
    onInstall = () => ({ exit_status: 0, output: "", timed_out: false });
    const job = await runJob("oldkit", [planOf(task), writeTest(DRAWING_DOM_TEST), finish, fix, finish]);
    expect(job.state).toBe("ready_for_sign_off");
    const wt = job.worktree.path;
    expect(installs.length).toBe(0);
    expect(readFileSync(join(wt, "bunfig.toml"), "utf-8")).toBe(BUNFIG_TWO);
    expect(readFileSync(join(wt, "test/rtl-cleanup.ts"), "utf-8")).toBe(RTL_CLEANUP_PRELOAD_SOURCE);
    expect(taskCommitFiles(wt)).toContain("test/rtl-cleanup.ts");
    expect(taskCommitFiles(wt)).toContain("bunfig.toml");
  }, 240000);

  it("(c) a job whose tests draw no screen: no cleanup file, no bunfig.toml", async () => {
    onInstall = addsHappyDom;
    const job = await runJob("plain", [planOf(task), writeTest(PLAIN_TEST), finish, fix, finish]);
    expect(job.state).toBe("ready_for_sign_off");
    expect(installs.length).toBe(0);
    expect(existsSync(join(job.worktree.path, "test/rtl-cleanup.ts"))).toBe(false);
    expect(existsSync(join(job.worktree.path, "bunfig.toml"))).toBe(false);
    expect(taskCommitFiles(job.worktree.path)).not.toContain("test/rtl-cleanup.ts");
  }, 240000);
});
