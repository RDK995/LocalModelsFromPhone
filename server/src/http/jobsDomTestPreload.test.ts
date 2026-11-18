import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { interactionDepsArgv } from "../jobs/interactionDeps";

/**
 * M63zzzn-AC3 / M63zzzn-AC4 (FR184 (3), (4), (5), AC183 (d), (e)): a TypeScript task whose test file imports react-dom or
 * Testing Library gets happy-dom installed (pinned, through the install runner) and the bun test preload set up before its
 * red and green checks, and the task commit holds bunfig.toml, test/happydom.ts and the manifest files. An allowed
 * @testing-library install does the same. Other jobs are left alone, and a failed install never sticks the job.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-dom-preload-"));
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
  stub(cwd, "@testing-library/react", "export function render(ui) { return ui; }\nexport function cleanup() {}\n", "export declare function render(ui: unknown): unknown;\nexport declare function cleanup(): void;\n");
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
const addPackage = (pkg: string, version: string) =>
  JSON.stringify({ action: "add_package", registry: "npm", package: pkg, version, reason: "the UI needs it" });
const LOUD = "src/loud.test.ts";
const testWith = (importLine: string) =>
  `import { expect, test } from "bun:test";\n${importLine}\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n`;
const DRAWING_TEST = testWith('import { render } from "@testing-library/react";\nrender(null);');
const DRAWING_DOM_TEST = testWith('import { screen } from "@testing-library/dom";\nvoid screen;');
const PLAIN_TEST = testWith('import { basename } from "node:path";\nbasename("x");');
const task = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const planOf = (t: object) => JSON.stringify({ tasks: [t] });
const writeTest = (content: string) => JSON.stringify({ action: "edit", path: LOUD, content });

async function runJob(project: string, afterApprove: Array<string | (() => string)>, allowPackage = false): Promise<any> {
  replies.length = 0;
  installs.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project, request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(goodSteps, ...afterApprove);
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  if (allowPackage) {
    await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "package", "waiting for a package answer");
    expect((await post(`/v1/jobs/${job.id}/package/allow`)).status).toBe(200);
  }
  const end = await waitUntil(job.id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "an end state");
  return end;
}
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const event = (job: any, kind: string) => job.events.find((e: any) => e.kind === kind);
const gitOut = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString();
const taskSha = (cwd: string) => gitOut(cwd, "log", "--format=%H", "--grep=^ken-code: task 1").trim().split("\n")[0];
const taskCommitFiles = (cwd: string) => gitOut(cwd, "show", "--name-only", "--format=", taskSha(cwd)).trim().split("\n").sort();
const happyDomInstalls = () => installs.filter((i) => isHappyDomInstall(i.argv));

describe("the server sets up a simulated page for a test that draws a screen (FR184 (3), (4), (5))", () => {
  it("setup: ready TypeScript projects", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    await createProject(configFile, { name: "preset", language: "typescript" });
    const folder = join(base, "root", "preset");
    // a real install, so the project's lock file matches its package.json and the job's frozen install works
    const added = Bun.spawnSync(interactionDepsArgv(), { cwd: folder });
    expect(added.exitCode).toBe(0);
    const dom = Bun.spawnSync(["bun", "add", "--dev", "--exact", "@testing-library/dom@10.4.0"], { cwd: folder });
    expect(dom.exitCode).toBe(0);
    writeFileSync(join(folder, "bunfig.toml"), '[test]\npreload = ["./test/happydom.ts"]\n');
    mkdirSync(join(folder, "test"), { recursive: true });
    writeFileSync(join(folder, "test/happydom.ts"), 'import { GlobalRegistrator } from "@happy-dom/global-registrator";\n\nGlobalRegistrator.register();\n');
    Bun.spawnSync(["git", "add", "-A"], { cwd: folder });
    Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "preset"], { cwd: folder });
    // FR234 (2) refuses an installed, unlisted import: this project lists Testing Library, with a lock file to match, as a starting project would
    await createProject(configFile, { name: "listed", language: "typescript" });
    const listed = join(base, "root", "listed");
    const react = Bun.spawnSync(["bun", "add", "--dev", "--exact", "@testing-library/react@16.3.0"], { cwd: listed });
    if (react.exitCode !== 0) throw new Error(`setup: bun add @testing-library/react failed: ${react.stderr.toString()}`);
    Bun.spawnSync(["git", "add", "-A"], { cwd: listed });
    Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "listed"], { cwd: listed });
  }, 240000);

  it("M63zzzn-AC3: a red test importing @testing-library/react gets happy-dom installed and the preload set before red; the task commit holds the set-up files", async () => {
    onInstall = (cwd, argv) => (isHappyDomInstall(argv) ? addsHappyDom(cwd) : { exit_status: 0, output: "", timed_out: false });
    const job = await runJob("demo", [planOf(task), writeTest(DRAWING_TEST), finish, fix, finish]);
    expect(job.state).toBe("ready_for_sign_off");
    expect(happyDomInstalls().length).toBe(1);
    expect(happyDomInstalls()[0].argv).toEqual(interactionDepsArgv());
    const set = event(job, "dom_test_preload_set");
    expect(set.detail).toContain("task 1");
    expect(set.detail).toContain("bunfig.toml");
    expect(set.detail).toContain("test/happydom.ts");
    expect(kinds(job)).not.toContain("dom_test_preload_not_set");
    expect(kinds(job)).toContain("red_passed");
    const files = taskCommitFiles(job.worktree.path);
    expect(files).toContain("bunfig.toml");
    expect(files).toContain("test/happydom.ts");
    expect(files).toContain("package.json");
    expect(files).toContain("src/greet.ts");
    expect(files).toContain(LOUD);
    expect(readFileSync(join(job.worktree.path, "bunfig.toml"), "utf-8")).toContain("./test/happydom.ts");
  }, 240000);

  it("M63zzzn-AC3: a test that does not import react-dom or Testing Library leaves everything alone", async () => {
    onInstall = addsHappyDom;
    const job = await runJob("demo", [planOf(task), writeTest(PLAIN_TEST), finish, fix, finish]);
    expect(job.state).toBe("ready_for_sign_off");
    expect(installs.length).toBe(0);
    expect(kinds(job).filter((k) => k.startsWith("dom_test_preload"))).toEqual([]);
    expect(existsSync(join(job.worktree.path, "bunfig.toml"))).toBe(false);
    expect(taskCommitFiles(job.worktree.path)).not.toContain("bunfig.toml");
  }, 240000);

  it("M63zzzn-AC3: a lone allowed react-dom install, with a test that does not import it, sets nothing up", async () => {
    onInstall = (cwd) => ({ exit_status: 0, output: "installed", timed_out: false });
    const job = await runJob("demo", [planOf(task), writeTest(PLAIN_TEST), finish, addPackage("react-dom", "18.3.1"), fix, finish], true);
    expect(job.state).toBe("ready_for_sign_off");
    expect(happyDomInstalls().length).toBe(0);
    expect(kinds(job).filter((k) => k.startsWith("dom_test_preload"))).toEqual([]);
    expect(existsSync(join(job.worktree.path, "bunfig.toml"))).toBe(false);
  }, 240000);

  it("M63zzzn-AC3: a failed happy-dom install is recorded as not set and the job carries on to its normal outcome", async () => {
    onInstall = (cwd, argv) => {
      if (!isHappyDomInstall(argv)) return { exit_status: 0, output: "", timed_out: false };
      stubTestingLibrary(cwd);
      return { exit_status: 1, output: "error: network unreachable\nmore", timed_out: false };
    };
    const job = await runJob("listed", [planOf(task), writeTest(DRAWING_TEST), finish, fix, finish]);
    const notSet = event(job, "dom_test_preload_not_set");
    expect(notSet.detail).toContain("task 1");
    expect(notSet.detail).toContain("network unreachable");
    expect(kinds(job)).not.toContain("dom_test_preload_set");
    expect(job.state).toBe("ready_for_sign_off");
    expect(existsSync(join(job.worktree.path, "bunfig.toml"))).toBe(false);
    expect(job.checks.some((c: any) => c.check === "unit")).toBe(true);
  }, 240000);

  it("M63zzzn-AC4: an allowed @testing-library/react install sets happy-dom and the preload up, and the task commit holds them", async () => {
    onInstall = (cwd, argv) => (isHappyDomInstall(argv) ? addsHappyDom(cwd) : { exit_status: 0, output: "installed", timed_out: false });
    const job = await runJob("demo", [planOf(task), writeTest(PLAIN_TEST), finish, addPackage("@testing-library/react", "16.3.0"), fix, finish], true);
    expect(job.state).toBe("ready_for_sign_off");
    expect(installs.length).toBe(2);
    expect(happyDomInstalls().length).toBe(1);
    expect(event(job, "dom_test_preload_set").detail).toContain("allowed npm @testing-library/react");
    const files = taskCommitFiles(job.worktree.path);
    expect(files).toContain("bunfig.toml");
    expect(files).toContain("test/happydom.ts");
    expect(files).toContain("package.json");
  }, 240000);

  it("M63zzzn-AC3: a project that already has happy-dom and the preload in place gets no install and no event", async () => {
    onInstall = addsHappyDom;
    const job = await runJob("preset", [planOf(task), writeTest(DRAWING_DOM_TEST), finish, fix, finish]);
    expect(job.state).toBe("ready_for_sign_off");
    expect(installs.length).toBe(0);
    expect(kinds(job).filter((k) => k.startsWith("dom_test_preload"))).toEqual([]);
    expect(kinds(job)).toContain("red_passed");
    expect(taskCommitFiles(job.worktree.path)).not.toContain("bunfig.toml");
  }, 240000);
});
