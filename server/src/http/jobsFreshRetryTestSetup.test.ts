import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { interactionDepsArgv } from "../jobs/interactionDeps";
import { JEST_DOM_VERSION } from "../jobs/domTestPreload";

/**
 * M63zzzzk-T1 (FR207 (1), AC206 (a)-(c)): after a reset (the ladder's fresh-conversation retry, or a split) the test set-up the
 * server made for the red test (the happy-dom preload and jest-dom's matcher preload) is back in the worktree before the worker's
 * first request of the attempt; an attempt with no reset records no extra set-up events.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-fresh-retry-test-setup-"));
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

const stub = (cwd: string, name: string, js: string, dts: string, extra: object = {}) => {
  const dir = join(cwd, "node_modules", name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name, version: "1.0.0", main: "index.js", types: "index.d.ts", ...extra }));
  writeFileSync(join(dir, "index.js"), js);
  writeFileSync(join(dir, "index.d.ts"), dts);
};
const MATCHERS_JS = "export function toHaveTextContent() { return { pass: true, message: () => '' }; }\n";
/** What a real install of happy-dom, Testing Library and jest-dom leaves: devDependencies, a lock file and working packages. */
const installRunner = async (cwd: string, argv: string[]) => {
  const file = join(cwd, "package.json");
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  if (argv.join(" ") === interactionDepsArgv().join(" ")) {
    pkg.devDependencies = { ...pkg.devDependencies, "happy-dom": "20.12.0", "@happy-dom/global-registrator": "20.12.0", "@testing-library/react": "16.3.0" };
    stub(cwd, "@happy-dom/global-registrator", "export const GlobalRegistrator = { register() {} };\n", "export declare const GlobalRegistrator: { register(): void };\n");
    stub(cwd, "@testing-library/react", "export function render(ui) { return ui; }\nexport function cleanup() {}\n", "export declare function render(ui: unknown): unknown;\nexport declare function cleanup(): void;\n");
  } else {
    pkg.devDependencies = { ...pkg.devDependencies, "@testing-library/jest-dom": JEST_DOM_VERSION };
    stub(cwd, "@testing-library/jest-dom", "export {};\n", "export {};\n", { exports: { ".": "./index.js", "./matchers": { default: "./matchers.js", types: "./matchers.d.ts" } } });
    writeFileSync(join(cwd, "node_modules/@testing-library/jest-dom/matchers.js"), MATCHERS_JS);
    writeFileSync(join(cwd, "node_modules/@testing-library/jest-dom/matchers.d.ts"), "export type TestingLibraryMatchers<E, R> = { toHaveTextContent(text: string): R };\n");
  }
  writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
  writeFileSync(join(cwd, "bun.lock"), "# lock\n");
  return { exit_status: 0, output: "installed", timed_out: false };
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
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await api.get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-4), job.model_calls.slice(-3)])}`);
    await Bun.sleep(50);
  }
}
const ended = (j: any) => j.state === "stuck" || j.state === "ready_for_sign_off" || (j.state === "waiting_for_you" && j.waiting_for !== "task_question" && j.waiting_for !== "package");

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

const MATCHER_TEST = "src/matcher.test.ts";
const SUB_TEST = "src/loud.test.ts";
const OTHER_TEST = "src/shout.test.ts";
const matcherTest = `import { expect, test } from "bun:test";\nimport { render } from "@testing-library/react";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect(render(null)).toHaveTextContent("x");\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n`;
const plainTest = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n`;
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
const unitCheck = JSON.stringify({ action: "check", check: "unit" });
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const greetNoop = (n: number) => `export function greet(name: string, loud = false): string {\n  void loud;\n  return \`Hello, \${name}!\`; // ${n}\n}\n`;
const kinds = (job: any) => job.events.map((e: any) => e.kind);
const setUpEvents = (job: any) => job.events.filter((e: any) => String(e.kind).startsWith("dom_test_preload_") || String(e.kind).startsWith("jest_dom_matchers_"));

function worktreeOf(api: Api): string {
  const dir = join(base, `wt-${api.name}`);
  return join(dir, readdirSync(dir)[0]);
}

/** What the test saw at the moment of the first worker request of the attempt after the reset. */
interface Mark {
  jestDomFile: boolean;
  bunfig: string;
  workerRequests: number;
}
let mark: Mark | null = null;
/** The last message of the request that answered the unit check the marking reply asked for. */
let afterCheck: string | null = null;
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const marking = (api: Api, then: string): Reply => () => {
  const wt = worktreeOf(api);
  mark = {
    jestDomFile: existsSync(join(wt, "test/jest-dom.ts")),
    bunfig: existsSync(join(wt, "bunfig.toml")) ? readFileSync(join(wt, "bunfig.toml"), "utf-8") : "",
    workerRequests: workerRequests().length,
  };
  return then;
};
const readingCheck: Reply = () => {
  const last = requests[requests.length - 1].messages;
  afterCheck = String(last[last.length - 1].content);
  return GREET_LOUD.length > 0 ? edit("src/greet.ts", GREET_LOUD) : finish;
};

async function start(api: Api, plan: string, afterPlan: Reply[]): Promise<string> {
  replies.length = 0;
  mark = null;
  afterCheck = null;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(api, job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(goodSteps, plan, ...afterPlan);
  requests.length = 0;
  expect((await api.post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
/** Waits until the check answer after the mark was seen (or the job ended), then stops the job so it cannot consume later replies. */
async function stopAfterCheck(api: Api, id: string): Promise<any> {
  const job = await waitUntil(api, id, (j) => afterCheck !== null || ended(j), "the unit check answer");
  await api.post(`/v1/jobs/${id}/stop`);
  return waitUntil(api, id, (j) => j.state !== "running" && j.state !== "queued", "the job to stop");
}

describe("the test set-up is back at the start of an attempt after a reset (FR207 (1))", () => {
  it("setup: a ready TypeScript project holding a committed test that uses a jest-dom matcher", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const dir = join(base, "root", "demo");
    writeFileSync(join(dir, SUB_TEST), `// @ts-nocheck: the project has no Testing Library yet, the server adds it for the test\n${matcherTest}`);
    expect(Bun.spawnSync(["git", "add", SUB_TEST], { cwd: dir }).exitCode).toBe(0);
    expect(Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "a test that uses a matcher"], { cwd: dir }).exitCode).toBe(0);
  }, 240000);

  it("(a) a fresh retry of a green-stage task has the matcher preload and the screen preload before its first request, and its unit check has the matchers", async () => {
    const api = serverWith("fresh", 3);
    const id = await start(api, planOf(task("shout the greeting", MATCHER_TEST)), [
      // attempt 1: red passes, green runs out of turns
      edit(MATCHER_TEST, matcherTest),
      finish,
      edit("src/greet.ts", greetNoop(1)),
      // attempt 2 (plain retry)
      edit("src/greet.ts", greetNoop(2)),
      edit("src/greet.ts", greetNoop(3)),
      edit("src/greet.ts", greetNoop(4)),
      // attempt 3: after the reset
      marking(api, unitCheck),
      readingCheck,
      finish,
    ]);
    const job = await stopAfterCheck(api, id);
    expect(kinds(job)).toContain("task_retry_fresh");
    expect(mark).not.toBeNull();
    const seen = mark as unknown as Mark;
    expect(seen.jestDomFile).toBe(true);
    expect(seen.bunfig).toContain("./test/jest-dom.ts");
    expect(seen.bunfig).toContain("./test/happydom.ts");
    expect(afterCheck).not.toBeNull();
    expect(afterCheck as unknown as string).not.toContain("toHaveTextContent is not a function");
  }, 240000);

  it("(b) after a split the sub-task's first request finds the preloads for its committed matcher test in place", async () => {
    const api = serverWith("split", 3);
    const id = await start(api, planOf(task("shout the greeting", OTHER_TEST)), [
      finish,
      finish,
      finish,
      finish,
      edit(OTHER_TEST, plainTest),
      finish,
      edit("src/greet.ts", GREET_LOUD),
      planOf(task("make greet take a loud flag", SUB_TEST), task("tidy greet", "src/tidy.test.ts", { scenarios: [] })),
      marking(api, unitCheck),
      readingCheck,
      finish,
    ]);
    const job = await stopAfterCheck(api, id);
    expect(kinds(job)).toContain("task_split");
    expect(mark).not.toBeNull();
    const seen = mark as unknown as Mark;
    expect(seen.jestDomFile).toBe(true);
    expect(seen.bunfig).toContain("./test/jest-dom.ts");
    expect(seen.bunfig).toContain("./test/happydom.ts");
    expect(afterCheck as unknown as string).not.toContain("toHaveTextContent is not a function");
  }, 240000);

  it("(c) an attempt with no reset records the set-up events once, as before", async () => {
    const api = serverWith("noreset", 6);
    const id = await start(api, planOf(task("shout the greeting", MATCHER_TEST)), [edit(MATCHER_TEST, matcherTest), finish, edit("src/greet.ts", GREET_LOUD), finish]);
    const job = await waitUntil(api, id, ended, "an end state");
    expect(kinds(job)).toContain("task_committed");
    expect(kinds(job)).not.toContain("task_retry_fresh");
    expect(setUpEvents(job).map((e: any) => e.kind)).toEqual(["dom_test_preload_set", "jest_dom_matchers_set"]);
  }, 240000);
});
