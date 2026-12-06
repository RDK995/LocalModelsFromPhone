import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { interactionDepsArgv } from "../jobs/interactionDeps";

/**
 * M63zzzzzy-AC1 (FR241 (1), AC240): a task whose red test imports react-dom and passes at once after an earlier task's commit is
 * committed with the server's own set-up files (bunfig.toml, test/happydom.ts, package.json, bun.lock) and recorded as already done.
 * Same mechanism as jobsDomTestPreload.test.ts: a stubbed install runner whose happy-dom install writes the manifest, lock file and stub packages.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-redalreadydone-server-"));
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
  pkg.devDependencies = { ...pkg.devDependencies, "happy-dom": "20.12.0", "@happy-dom/global-registrator": "20.12.0", "@testing-library/react": "16.3.0", "react-dom": "18.3.1" };
  writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
  writeFileSync(join(cwd, "bun.lock"), "# lock\n");
  stub(cwd, "@happy-dom/global-registrator", "export const GlobalRegistrator = { register() {} };\n", "export declare const GlobalRegistrator: { register(): void };\n");
  stubTestingLibrary(cwd);
  stub(cwd, "react-dom", "export {};\n", "export {};\n");
  writeFileSync(join(cwd, "node_modules/react-dom/client.js"), "export function createRoot(_el) { return { render() {} }; }\n");
  writeFileSync(join(cwd, "node_modules/react-dom/client.d.ts"), "export declare function createRoot(el: unknown): { render(): void };\n");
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

const scenario = (name: string, who: string) => ({
  name,
  label: "new",
  given: [{ phrase: "the name {string}", args: [who] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: `the greeting shouts at ${who}` }],
});
const proposal = JSON.stringify({ feature: "Greeting", scenarios: [scenario("Shout at Ann", "Ann"), scenario("Shout at Bob", "Bob")] });
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const steps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content:
        `${HEAD}const appPath = "../../src/App.tsx";\nconst greet = async (name: string): Promise<string> => {\n  const mod = (await import(appPath).catch(() => null)) as { App?: (n: string) => string } | null;\n  return mod?.App ? mod.App(name) : "";\n};\n` +
        `Then("the greeting shouts at Ann", async () => {\n  assert.equal(await greet("Ann"), "HELLO, ANN!");\n});\n` +
        `Then("the greeting shouts at Bob", async () => {\n  assert.equal(await greet("Bob"), "HELLO, BOB!");\n});\n`,
    },
  ],
});
const APP = "export function App(name: string): string {\n  return `HELLO, ${name.toUpperCase()}!`;\n}\n";
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const T1 = "src/app1.test.ts";
const T2 = "src/app2.test.ts";
const test1 = `import { expect, test } from "bun:test";\nimport { App } from "./App.tsx";\n\ntest("app ann", () => {\n  expect(App("Ann")).toBe("HELLO, ANN!");\n});\n`;
const test2 = `import { expect, test } from "bun:test";\nimport { createRoot } from "react-dom/client";\nimport { App } from "./App.tsx";\n\ntest("app bob", () => {\n  expect(typeof createRoot).toBe("function");\n  expect(App("Bob")).toBe("HELLO, BOB!");\n});\n`;
const task1 = { goal: "set up the app", files: ["src/App.tsx"], test_file: T1, unit_test_command: `bun test ${T1}`, scenarios: ["Shout at Ann"] };
const task2 = { goal: "draw Bob", files: ["src/App.tsx"], test_file: T2, unit_test_command: `bun test ${T2}`, scenarios: ["Shout at Bob"] };
const gitOut = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString().trim();
const only = (job: any, kind: string) => job.events.filter((e: any) => e.kind === kind);

describe("an already-done task is committed with the server's own set-up files (FR241 (1))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    const { folder } = await createProject(configFile, { name: "demo", language: "typescript" });
    // The kit tsconfig gets compilerOptions.jsx, as a project that already has React would, so the .tsx file the tasks import type-checks (TS6142).
    const tsconfigPath = join(folder, "tsconfig.json");
    const tsconfig = JSON.parse(readFileSync(tsconfigPath, "utf8"));
    tsconfig.compilerOptions.jsx = "react-jsx";
    writeFileSync(tsconfigPath, JSON.stringify(tsconfig, null, 2) + "\n");
    Bun.spawnSync(["git", "-c", "user.name=Ken Code", "-c", "user.email=ken-code@localhost", "commit", "-qam", "Set compilerOptions.jsx for .tsx files"], { cwd: folder });
  }, 240000);

  it("M63zzzzzy-AC1: a react-dom red test that passes at once is committed with bunfig.toml, test/happydom.ts and bun.lock, and recorded as already done", async () => {
    onInstall = (cwd, argv) => (isHappyDomInstall(argv) ? addsHappyDom(cwd) : { exit_status: 0, output: "", timed_out: false });
    replies.length = 0;
    installs.length = 0;
    replies.push(JSON.stringify({ questions: [] }), proposal);
    const created = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    await waitUntil(created.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    replies.push(steps, JSON.stringify({ tasks: [task1, task2] }), edit(T1, test1), finish, edit("src/App.tsx", APP), finish, edit(T2, test2), finish);
    expect((await post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);
    const job = await waitUntil(created.id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "an end state");
    expect(job.state).toBe("ready_for_sign_off");
    expect(only(job, "dom_test_preload_set").length).toBe(1);
    expect(only(job, "dom_test_preload_set")[0].detail).toContain("task 2");
    expect(only(job, "task_already_done").length).toBe(1);
    expect(only(job, "check_failed")).toEqual([]);
    const sha = gitOut(job.worktree.path, "log", "--format=%H", "--grep=^ken-code: task 2").split("\n")[0];
    const files = gitOut(job.worktree.path, "show", "--name-only", "--format=", sha).split("\n");
    expect(files).toContain("bunfig.toml");
    expect(files).toContain("test/happydom.ts");
    expect(files).toContain("bun.lock");
    expect(files).toContain(T2);
    expect(gitOut(job.worktree.path, "status", "--porcelain")).toBe("");
  }, 240000);
});
