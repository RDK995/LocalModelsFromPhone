import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { interactionDepsArgv } from "../jobs/interactionDeps";
import { JEST_DOM_PACKAGE, JEST_DOM_TYPES_SOURCE, JEST_DOM_VERSION, jestDomInstallArgv } from "../jobs/domTestPreload";

/**
 * M63zzzr-AC3 (FR188 (3), (4), AC187 (d), (e)): a TypeScript task whose test file imports @testing-library/jest-dom gets
 * src/jest-dom.d.ts (the bun:test matcher types) set up before its red and green checks, and the task commit holds it.
 * A test without that import is left alone, and a tsconfig that is not plain JSON is recorded as not set.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-jest-dom-types-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<string | (() => string)> = [];
const sentMessages: string[] = [];
const fakeOllama = {
  chat: (req: any) => {
    sentMessages.push(JSON.stringify(req?.messages ?? []));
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
/** Testing Library on disk is also in the package list, as a real install or the starting project leaves it (FR234 (2) refuses an installed, unlisted import). */
const stubTestingLibrary = (cwd: string) => {
  stub(cwd, "@testing-library/react", "export function render(ui) { return ui; }\nexport function cleanup() {}\n", "export declare function render(ui: unknown): unknown;\nexport declare function cleanup(): void;\n");
  const file = join(cwd, "package.json");
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  pkg.devDependencies = { ...pkg.devDependencies, "@testing-library/react": "16.3.0" };
  writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
};
const stubJestDom = (cwd: string) => {
  stub(cwd, "@testing-library/jest-dom", 'import { expect } from "bun:test";\nexpect.extend({ toBeInTheDocument() { return { pass: true, message: () => "" }; } });\n', "export {};\n");
  const dir = join(cwd, "node_modules/@testing-library/jest-dom");
  writeFileSync(join(dir, "matchers.js"), "export {};\n");
  writeFileSync(join(dir, "matchers.d.ts"), "export type TestingLibraryMatchers<E, R> = { toBeInTheDocument(): R };\n");
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "@testing-library/jest-dom", version: "1.0.0", main: "index.js", types: "index.d.ts", exports: { ".": { default: "./index.js", types: "./index.d.ts" }, "./matchers": { default: "./matchers.js", types: "./matchers.d.ts" } } }));
};
/** What a real `bun add happy-dom @happy-dom/global-registrator` leaves: both in devDependencies, a lock file, and the packages. */
const addsHappyDom = (cwd: string): InstallResult => {
  const file = join(cwd, "package.json");
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  pkg.devDependencies = { ...pkg.devDependencies, "happy-dom": "20.12.0", "@happy-dom/global-registrator": "20.12.0" };
  writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
  writeFileSync(join(cwd, "bun.lock"), "# lock\n");
  stub(cwd, "@happy-dom/global-registrator", "export const GlobalRegistrator = { register() {} };\n", "export declare const GlobalRegistrator: { register(): void };\n");
  stubTestingLibrary(cwd);
  stubJestDom(cwd);
  return { exit_status: 0, output: "installed", timed_out: false };
};
const isHappyDomInstall = (argv: string[]) => argv.join(" ") === interactionDepsArgv().join(" ");
/** What a real jest-dom install leaves in the package list; any other install changes nothing (FR234 (2) refuses an installed, unlisted import). */
const listsJestDomInstall = (cwd: string, argv: string[]): InstallResult => {
  if (argv.join(" ") === jestDomInstallArgv().join(" ")) {
    const file = join(cwd, "package.json");
    const pkg = JSON.parse(readFileSync(file, "utf8"));
    pkg.devDependencies = { ...pkg.devDependencies, [JEST_DOM_PACKAGE]: JEST_DOM_VERSION };
    writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
  }
  return { exit_status: 0, output: "", timed_out: false };
};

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
const JEST_DOM_TEST = testWith('import "@testing-library/jest-dom";\nimport { render } from "@testing-library/react";\nexpect(render(null)).toBeInTheDocument();');
const REACT_ONLY_TEST = testWith('import { render } from "@testing-library/react";\nrender(null);');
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

describe("M63zzzr-AC3: the server sets up the jest-dom matcher types for a test that imports jest-dom (FR188 (3), (4))", () => {
  it("M63zzzr-AC3 setup: ready TypeScript projects", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    await createProject(configFile, { name: "commented", language: "typescript" });
    const folder = join(base, "root", "commented");
    const tsconfig = join(folder, "tsconfig.json");
    writeFileSync(tsconfig, "// a comment\n" + readFileSync(tsconfig, "utf8"));
    Bun.spawnSync(["git", "add", "-A"], { cwd: folder });
    Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "comment"], { cwd: folder });
  }, 240000);

  it("M63zzzr-AC3: a red test importing jest-dom gets src/jest-dom.d.ts, an event, feedback to the model and the task commit holds it", async () => {
    onInstall = (cwd, argv) => (isHappyDomInstall(argv) ? addsHappyDom(cwd) : listsJestDomInstall(cwd, argv));
    sentMessages.length = 0;
    const job = await runJob("demo", [planOf(task), writeTest(JEST_DOM_TEST), finish, fix, finish]);
    expect(job.state).toBe("ready_for_sign_off");
    const types = join(job.worktree.path, "src/jest-dom.d.ts");
    expect(existsSync(types)).toBe(true);
    expect(readFileSync(types, "utf-8")).toBe(JEST_DOM_TYPES_SOURCE);
    const sets = job.events.filter((e: any) => e.kind === "dom_test_preload_set" && e.detail.includes("src/jest-dom.d.ts"));
    expect(sets.length).toBe(1);
    expect(sets[0].detail).toContain("task 1");
    expect(sentMessages.join("\n")).toContain("jest-dom matcher types for bun:test");
    expect(kinds(job)).toContain("red_passed");
    expect(taskCommitFiles(job.worktree.path)).toContain("src/jest-dom.d.ts");
  }, 240000);

  it("M63zzzr-AC3: a red test importing only @testing-library/react writes no jest-dom types and mentions none", async () => {
    onInstall = (cwd, argv) => (isHappyDomInstall(argv) ? addsHappyDom(cwd) : { exit_status: 0, output: "", timed_out: false });
    const job = await runJob("demo", [planOf(task), writeTest(REACT_ONLY_TEST), finish, fix, finish]);
    expect(job.state).toBe("ready_for_sign_off");
    expect(existsSync(join(job.worktree.path, "src/jest-dom.d.ts"))).toBe(false);
    expect(job.events.some((e: any) => String(e.detail ?? "").includes("jest-dom"))).toBe(false);
    expect(taskCommitFiles(job.worktree.path)).not.toContain("src/jest-dom.d.ts");
  }, 240000);

  it("M63zzzr-AC3: a tsconfig that is not plain JSON is recorded as not set, nothing is written, and the checks still run", async () => {
    onInstall = (cwd, argv) => (isHappyDomInstall(argv) ? addsHappyDom(cwd) : { exit_status: 0, output: "", timed_out: false });
    const job = await runJob("commented", [planOf(task), writeTest(JEST_DOM_TEST), finish, fix, finish]);
    const notSet = job.events.find((e: any) => e.kind === "dom_test_preload_not_set" && e.detail.includes("jest-dom types"));
    expect(notSet.detail).toContain("task 1");
    expect(notSet.detail).toContain("plain JSON");
    expect(existsSync(join(job.worktree.path, "src/jest-dom.d.ts"))).toBe(false);
    expect(job.checks.some((c: any) => c.check === "red")).toBe(true);
  }, 240000);
});
