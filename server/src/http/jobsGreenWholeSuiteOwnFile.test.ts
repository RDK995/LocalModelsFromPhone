import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzzzzm-AC4 own-file gap: the failure of the whole-project run is in the task's OWN locked test file (it passes alone),
 * so the FR201 isolation-clash branch must not fire: the task stays at green, the test stays locked and unchanged.
 * Same harness as jobsGreenWholeSuite.test.ts. (FR250 (3), (4)): a task whose screen-drawing test passes alone but fails when all the project's tests run
 * together is sent back at green inside the same "unit" check, with the whole-suite output; after the worker's fix the task
 * passes and the job's final_unit check passes. The project holds a second test file (committed before the job), and Testing
 * Library is a small stand-in package in the worktree whose render() piles screens up in a global; the worker's fix rewrites
 * that stand-in so the screens are cleared after each test (what a cleanup does), which a real multi-file `bun test` run shows.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-green-whole-suite-own-"));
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

const installRunner = async (cwd: string, argv: string[], _timeoutMs: number) => {
  if (argv.join(" ").includes("happy-dom")) {
    const pkgFile = join(cwd, "package.json");
    const pkg = JSON.parse(await Bun.file(pkgFile).text());
    pkg.devDependencies = { ...pkg.devDependencies, "happy-dom": "20.12.0", "@happy-dom/global-registrator": "20.12.0", "@testing-library/react": "16.3.0" };
    writeFileSync(pkgFile, JSON.stringify(pkg, null, 2) + "\n");
    writeFileSync(join(cwd, "bun.lock"), "# lock\n");
    stub(cwd, "@happy-dom/global-registrator", "export const GlobalRegistrator = { register() {} };\n", "export declare const GlobalRegistrator: { register(): void };\n");
    stubTestingLibrary(cwd, PILING_RENDER);
  }
  return { exit_status: 0, output: "installed", timed_out: false };
};
const stub = (cwd: string, name: string, js: string, dts: string) => {
  const dir = join(cwd, "node_modules", name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name, version: "1.0.0", main: "index.js", types: "index.d.ts" }));
  writeFileSync(join(dir, "index.js"), js);
  writeFileSync(join(dir, "index.d.ts"), dts);
};
const SCREENS = "globalThis.__screens";
const PILING_RENDER = `export function render(ui) { ${SCREENS} = [...(${SCREENS} ?? []), ui]; return ui; }\nexport function cleanup() {}\n`;
const CLEANING_RENDER = `import { afterEach } from "bun:test";\n${PILING_RENDER}afterEach(() => {\n  ${SCREENS} = [];\n});\n`;
const stubTestingLibrary = (cwd: string, js: string) =>
  stub(cwd, "@testing-library/react", js, "export declare function render(ui: unknown): unknown;\nexport declare function cleanup(): void;\n");

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, disputeReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 3, taskTurnCap: 8, taskWallMs: 60000, redGreen: true, installRunner, installTimeoutMs: 1234 } },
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
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}`);
    await Bun.sleep(50);
  }
}

const shout = JSON.stringify({
  feature: "Greeting",
  scenarios: [{ name: "Shout at Ann", given: [{ phrase: "the name {string}", args: ["Ann"] }], when: [{ phrase: "I greet them", args: [] }], then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }] }],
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
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const LOUD = "src/loud.test.ts";
const SCREENS_TYPED = "(globalThis as unknown as { __screens: unknown[] }).__screens";
const DRAWING_TEST = `import { expect, test } from "bun:test";\nimport { render } from "@testing-library/react";\nimport { greet } from "./greet.ts";\n\nconst loud = greet as (n: string, l?: boolean) => string;\n\ntest("loud", () => {\n  render(loud("Ann", true));\n  expect(${SCREENS_TYPED}).toEqual(["HELLO, ANN!"]);\n});\n`;
// draws "a screen" by writing to the same global the stand-in render() writes to, then expects to see only its own screen
const OTHER_TEST = `import { expect, test } from "bun:test";\n\ntest("draws a screen", () => {\n  const page = globalThis as unknown as { __screens?: unknown[] };\n  page.__screens = [...(page.__screens ?? []), "other"];\n  expect(page.__screens).toEqual(["other"]);\n});\n`;
const task = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const lastUser = (r: any) => r.messages.at(-1).content as string;

describe("a whole-suite failure in the own locked test stays at green, not red (FR250 (3))", () => {
  it("setup: a ready TypeScript project that already holds a second screen-drawing test file", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = join(base, "root", "demo");
    writeFileSync(join(folder, "src/aa-other.test.ts"), OTHER_TEST);
    Bun.spawnSync(["git", "add", "-A"], { cwd: folder });
    Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "other test"], { cwd: folder });
  }, 240000);

  it("M63zzzzzzm-AC4: the test passes alone but fails in the whole run, goes back at green with the whole-suite output, and after the fix final_unit passes", async () => {
    replies.length = 0;
    replies.push(JSON.stringify({ questions: [] }), shout);
    const created = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    await waitUntil(created.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    const fixStub = () => {
      stubTestingLibrary(join(worktreesDir, created.id), CLEANING_RENDER);
      return finish;
    };
    replies.push(goodSteps, JSON.stringify({ tasks: [task] }), edit(LOUD, DRAWING_TEST), finish, edit("src/greet.ts", GREET_LOUD), finish, fixStub);
    requests.length = 0;
    expect((await post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);
    const job = await waitUntil(created.id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "an end state");
    expect(job.state).toBe("ready_for_sign_off");

    const units = job.checks.filter((c: any) => c.task === 0 && c.check === "unit");
    // first green: own tests pass, then the whole run fails; the fix: both pass
    expect(units.map((c: any) => [c.command, c.exit_status === 0])).toEqual([
      [`bun test ${LOUD}`, true],
      ["bun test", false],
      [`bun test ${LOUD}`, true],
      ["bun test", true],
    ]);
    expect(units[1].output).toContain("HELLO, ANN!");
    // own-file gap: no isolation clash, the task never went back to red, the locked test is still locked with the same content
    expect(job.events.some((e: any) => e.kind === "red_test_isolation_clash")).toBe(false);
    expect(job.events.some((e: any) => e.kind === "red_test_send_back")).toBe(false);
    const locked = (job.protected_tests ?? []).filter((t: any) => t.path === LOUD);
    expect(locked.length).toBe(1);
    expect(locked[0].sha256).toBe(new Bun.CryptoHasher("sha256").update(DRAWING_TEST).digest("hex"));
    expect(job.checks.some((c: any) => String(c.command).includes("-t"))).toBe(false); // no isolation re-run
    // no new check name: every whole-project run is recorded as "unit" (at green) or "final_unit" (at the end)
    expect(job.checks.filter((c: any) => c.command === "bun test").every((c: any) => c.check === "unit" || c.check === "final_unit")).toBe(true);
    // the worker's next message carries the whole-suite failure
    const sentBack = workerRequests().map(lastUser).find((m) => m.includes("passed on their own"));
    expect(sentBack).toBeDefined();
    expect(sentBack).toContain("The unit check failed (bun test, exit 1).");
    expect(sentBack).toContain("all the project's tests ran together");
    // the final run passes
    const finalUnit = job.checks.find((c: any) => c.check === "final_unit");
    expect(finalUnit.command).toBe("bun test");
    expect(finalUnit.exit_status).toBe(0);
  }, 240000);
});
