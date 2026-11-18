import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { interactionDepsArgv } from "../jobs/interactionDeps";
import { JEST_DOM_PRELOAD_SOURCE, JEST_DOM_VERSION } from "../jobs/domTestPreload";

/**
 * M63zzzzg-AC4 (FR203 (1), (4), (5)): a TypeScript task whose red test calls jest-dom matchers gets jest-dom installed (when the
 * project lacks it), registered as a bun test preload and typed, before its red check; failures are events and never stop the job.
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
const jestDomArgv = ["bun", "add", "--dev", "--exact", `@testing-library/jest-dom@${JEST_DOM_VERSION}`];
const isJestDomInstall = (argv: string[]) => argv.join(" ") === jestDomArgv.join(" ");
/** What a real jest-dom install leaves: the package listed, and matchers that really exist. */
const addsJestDom = (cwd: string): InstallResult => {
  const file = join(cwd, "package.json");
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  pkg.devDependencies = { ...pkg.devDependencies, "@testing-library/jest-dom": JEST_DOM_VERSION };
  writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
  writeFileSync(join(cwd, "node_modules/@testing-library/jest-dom/matchers.js"), "export function toBeInTheDocument() { return { pass: true, message: () => '' }; }\n");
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

const MATCHER_TEST = (importLine: string) =>
  `import { expect, test } from "bun:test";\n${importLine}\nimport { render } from "@testing-library/react";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect(render(null)).toBeInTheDocument();\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n`;
const MATCHER_NO_IMPORT = MATCHER_TEST("");
const MATCHER_WITH_IMPORT = MATCHER_TEST('import "@testing-library/jest-dom";');
const REACT_ONLY = testWith('import { render } from "@testing-library/react";\nrender(null);');
const normalInstall = (cwd: string, argv: string[]): InstallResult =>
  isHappyDomInstall(argv) ? addsHappyDom(cwd) : isJestDomInstall(argv) ? addsJestDom(cwd) : { exit_status: 0, output: "", timed_out: false };
const isJestDomEvent = (e: any) => String(e.kind).startsWith("jest_dom_matchers_");

describe("M63zzzzg-AC4: the server registers jest-dom's matchers for a red test that uses them (FR203 (1))", () => {
  it("M63zzzzg-AC4 setup: ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63zzzzg-AC4: matchers without the import: install, preload, types and one event, all before the red check", async () => {
    onInstall = normalInstall;
    const job = await runJob("demo", [planOf(task), writeTest(MATCHER_NO_IMPORT), finish, fix, finish]);
    expect(job.state).toBe("ready_for_sign_off");
    const jestInstalls = installs.filter((i) => isJestDomInstall(i.argv));
    expect(jestInstalls.length).toBeGreaterThanOrEqual(1);
    expect(jestInstalls[0].argv).toEqual(jestDomArgv);
    const installIdx = job.checks.findIndex((c: any) => c.check === "package_install" && c.command === jestDomArgv.join(" "));
    const redIdx = job.checks.findIndex((c: any) => c.check === "red");
    expect(installIdx).toBeGreaterThanOrEqual(0);
    expect(installIdx).toBeLessThan(redIdx);
    const wt = job.worktree.path;
    expect(readFileSync(join(wt, "test/jest-dom.ts"), "utf-8")).toBe(JEST_DOM_PRELOAD_SOURCE);
    const bunfig = readFileSync(join(wt, "bunfig.toml"), "utf-8");
    expect(bunfig.indexOf("./test/happydom.ts")).toBeGreaterThanOrEqual(0);
    expect(bunfig.indexOf("./test/jest-dom.ts")).toBeGreaterThan(bunfig.indexOf("./test/happydom.ts"));
    expect(existsSync(join(wt, "src/jest-dom.d.ts"))).toBe(true);
    const sets = job.events.filter((e: any) => e.kind === "jest_dom_matchers_set");
    expect(sets.length).toBe(1);
    expect(sets[0].detail).toContain("task 1");
    expect(sets[0].detail).toContain(LOUD);
    const setIdx = job.events.findIndex((e: any) => e.kind === "jest_dom_matchers_set");
    expect(setIdx).toBeLessThan(job.events.findIndex((e: any) => e.kind === "red_passed"));
    expect(taskCommitFiles(wt)).toEqual(expect.arrayContaining(["bunfig.toml", "test/jest-dom.ts", "src/jest-dom.d.ts"]));
    expect(job.events.some((e: any) => e.kind === "dom_test_preload_set" && e.detail.includes("jest-dom"))).toBe(false);
  }, 240000);

  it("M63zzzzg-AC4: a failed jest-dom install is one not-set event, nothing is written and the job carries on", async () => {
    onInstall = (cwd, argv) => (isJestDomInstall(argv) ? { exit_status: 1, output: "\nerror: registry unreachable\nmore", timed_out: false } : normalInstall(cwd, argv));
    const job = await runJob("demo", [planOf(task), writeTest(MATCHER_NO_IMPORT), finish, fix, finish]);
    const notSet = job.events.filter((e: any) => e.kind === "jest_dom_matchers_not_set");
    expect(notSet.length).toBe(1);
    expect(notSet[0].detail).toContain("task 1");
    expect(notSet[0].detail).toContain("error: registry unreachable");
    expect(existsSync(join(job.worktree.path, "test/jest-dom.ts"))).toBe(false);
    expect(job.events.some((e: any) => e.kind === "jest_dom_matchers_set")).toBe(false);
    expect(job.checks.some((c: any) => c.check === "red")).toBe(true);
    expect(["ready_for_sign_off", "stuck"]).toContain(job.state);
  }, 240000);

  it("M63zzzzg-AC4: a react-only test gets no jest-dom install, preload or event", async () => {
    onInstall = normalInstall;
    const job = await runJob("demo", [planOf(task), writeTest(REACT_ONLY), finish, fix, finish]);
    expect(job.state).toBe("ready_for_sign_off");
    expect(job.events.some(isJestDomEvent)).toBe(false);
    expect(installs.some((i) => isJestDomInstall(i.argv))).toBe(false);
    expect(existsSync(join(job.worktree.path, "test/jest-dom.ts"))).toBe(false);
  }, 240000);

  it("M63zzzzg-AC4: a test that imports jest-dom and uses matchers keeps one types event and gets one preload event", async () => {
    onInstall = normalInstall;
    const job = await runJob("demo", [planOf(task), writeTest(MATCHER_WITH_IMPORT), finish, fix, finish]);
    expect(job.state).toBe("ready_for_sign_off");
    expect(job.events.filter((e: any) => e.kind === "dom_test_preload_set" && e.detail.includes("src/jest-dom.d.ts")).length).toBe(1);
    expect(job.events.filter((e: any) => e.kind === "jest_dom_matchers_set").length).toBe(1);
    expect(existsSync(join(job.worktree.path, "test/jest-dom.ts"))).toBe(true);
  }, 240000);
});
