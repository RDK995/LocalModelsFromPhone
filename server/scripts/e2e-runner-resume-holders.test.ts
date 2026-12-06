import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FAKE_REVIEW_MODEL, startFakeOllama, type FakeOllama } from "./fake-ollama";
import { moveAside, start, stop, testServerPaths, type TestServerOptions } from "./test-server";
import { queueHoldersIn, resumeRun, runFeature, type FeatureDefinition } from "./e2e-runner";

/**
 * M63zzzzzo-AC1 / FR231 (1): queueHoldersIn is the one scan of a jobs folder for other projects' jobs that hold the queue; when
 * resumeRun falls back to a fresh run it moves those projects aside (server stopped, job files read) before the server starts, so the
 * fresh run's queue check passes. A run that really resumes moves nothing. The model is the fake Ollama (same scripting as
 * e2e-runner-resume.test.ts); the test server is real, in a temp home on a free port (never 7799 or 7789).
 */

const base = mkdtempSync(join(tmpdir(), "e2e-runner-resume-holders-"));
const realHome = join(base, "real-phone-models");
const testHome = join(base, "test-home");
const evidenceRoot = join(base, "evidence");
const featureFile = join(import.meta.dir, "fixtures", "e2e", "shout-feature.json");
const feature = JSON.parse(readFileSync(featureFile, "utf8")) as FeatureDefinition;
const JOB = "job-model:test";
const RUN = "2026-11-10T10-00-00-000Z-hold01";
const LINE = /^moved aside leftover queue holder: /;

const checkFor = (name: string, contains: string) => ({
  name,
  label: "new" as const,
  given: [{ phrase: "the project folder has a package.json", args: [] }],
  when: [{ phrase: "I look at the project files", args: [] }],
  then: [{ phrase: "the file {string} contains {string}", args: ["src/greet.ts", contains] }],
});
const ANN = checkFor("Shout loudly at Ann", "toUpperCase");
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const LOUD = "src/loud.test.ts";
const FAILING_TEST =
  'import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n';
const ONE_TEST = 'import { expect, test } from "bun:test";\nimport { one } from "./one.ts";\n\ntest("one", () => {\n  expect(one()).toBe(1);\n});\n';
const ONE_CODE = "export function one(): number {\n  return 1;\n}\n";
/** The test each task's red stage writes, and the code its green stage writes. Task 1 is a helper; task 2 is the shout, where the run gets stuck. */
const TESTS: Record<string, string> = { "src/one.test.ts": ONE_TEST, [LOUD]: FAILING_TEST };
const CODE: Record<string, [string, string]> = { "src/one.test.ts": ["src/one.ts", ONE_CODE], [LOUD]: ["src/greet.ts", GREET_LOUD] };
const proposalOf = (...scenarios: unknown[]) => JSON.stringify({ feature: "Greeting", scenarios });
const question = (text: string) => ({ question: text, options: [{ label: "First choice", suggested: false }, { label: "Second choice", suggested: true }] });

/** "stuck": the worker never writes a test, so the first task cannot get past its red step and the job gets stuck. "works": the scripted worker. */
let workerMode: "stuck" | "works" = "works";
const unscripted: string[] = [];
const calls: Record<string, number> = {};
const seen = (kind: string) => (calls[kind] = (calls[kind] ?? 0) + 1);
function reply(req: any): string {
  const keys = Object.keys(req.format?.properties ?? {});
  const kind = keys.join(",");
  if (keys.includes("verdict")) return JSON.stringify({ verdict: "pass", reasons: [] });
  const n = seen(kind);
  if (kind === "enough,questions") return JSON.stringify({ enough: false, questions: [question(n === 1 ? "Which style?" : "Anything else?")] });
  if (kind.includes("too_big")) {
    return JSON.stringify({ too_big: false, title: "Shout option", jobs: [{ title: "Job 1", request: "Do the change number 1", builds_on: [] }], checks: { feature: "Shout option", scenarios: [ANN] } });
  }
  if (kind === "feature,scenarios" && req.format.properties.scenarios?.items?.properties?.job) {
    return JSON.stringify({ feature: "Shout option", scenarios: [{ ...ANN, job: 1 }] });
  }
  if (kind === "request") return JSON.stringify({ request: "Make greet() able to shout" });
  if (kind === "questions") return JSON.stringify({ questions: [] });
  if (kind === "feature,scenarios,not_checked") return proposalOf(ANN);
  if (kind === "tasks") {
    return JSON.stringify({
      tasks: [
        { goal: "add a helper", files: ["src/one.ts"], test_file: "src/one.test.ts", unit_test_command: "bun test src/one.test.ts", scenarios: [] },
        { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout loudly at Ann"] },
      ],
    });
  }
  if (kind.includes("action")) {
    // Told apart by the stage the last message names: the red stage writes its test, the green stage its code, any other turn finishes.
    const text: string = String(req.messages?.slice(-1)[0]?.content ?? "");
    const finish = JSON.stringify({ action: "finish", summary: "done" });
    const red = /This is the red stage[\s\S]*Unit tests: bun test (\S+)/.exec(text) ?? /Unit tests: bun test (\S+)[\s\S]*This is the red stage/.exec(text);
    if (red) return workerMode === "stuck" && red[1] === LOUD ? finish : JSON.stringify({ action: "edit", path: red[1], content: TESTS[red[1]] });
    const green = /This is the green stage[\s\S]*The test file (\S+)/.exec(text);
    if (green && CODE[green[1]]) return JSON.stringify({ action: "edit", path: CODE[green[1]][0], content: CODE[green[1]][1] });
    return finish;
  }
  unscripted.push(kind);
  return "{}";
}

let fake: FakeOllama;
let front: ReturnType<typeof Bun.serve>;
let opts: TestServerOptions;
let port = 0;

async function freePort(): Promise<number> {
  const probe = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response("x") });
  const p = probe.port;
  probe.stop(true);
  return p;
}

beforeAll(async () => {
  mkdirSync(realHome, { recursive: true });
  mkdirSync(evidenceRoot, { recursive: true });
  writeFileSync(join(realHome, "job-model.json"), JSON.stringify({ model: JOB, num_ctx: 32768, review_model: FAKE_REVIEW_MODEL }));
  writeFileSync(join(realHome, "coding-models.json"), JSON.stringify({ models: [JOB], suggested: JOB }));
  fake = startFakeOllama({ installed: [JOB], chatReply: (req) => ({ message: { role: "assistant", content: reply(req) } }) });
  front = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: (req) => {
      const url = new URL(req.url);
      if (url.pathname === "/api/version") return Response.json({ version: "0.32.14" });
      return fetch(fake.url + url.pathname, { method: req.method, headers: req.headers, body: req.method === "POST" ? req.body : undefined });
    },
  });
  port = await freePort();
  opts = { home: testHome, port, realHome, ollamaUrl: `http://127.0.0.1:${front.port}` };
}, 60000);

afterAll(async () => {
  try {
    await stop(opts);
  } catch {
    // nothing to stop
  }
  front?.stop(true);
  fake?.stop();
  rmSync(base, { recursive: true, force: true });
}, 60000);

const runner = (outDir: string) => ({ feature, pollMs: 50, maxMs: 240000, outDir });
const resumeOpts = (runId: string, outDir: string) => ({ runId, home: testHome, port, evidenceRoot, realHome, ollamaUrl: opts.ollamaUrl, runner: runner(outDir) });
const jobsOf = () => testServerPaths(testHome).jobs;
const putJob = (dir: string, id: string, project: string, state: string, waiting_for: string | null = null) => {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${id}.json`), JSON.stringify({ id, project, state, waiting_for }));
};
const movedAsideFolders = () => (existsSync(join(testHome, "moved-aside")) ? readdirSync(join(testHome, "moved-aside")) : []);

/** Runs resumeRun capturing what it prints, and what the files of the jobs folder were when the server was started (via the first request). */
async function resumeCapturing(runId: string, outDir: string) {
  const printed: string[] = [];
  const realLog = console.log;
  console.log = (...args: unknown[]) => void printed.push(args.join(" "));
  try {
    const result = await resumeRun(resumeOpts(runId, outDir));
    return { result, printed };
  } finally {
    console.log = realLog;
  }
}

describe("queueHoldersIn (FR231 (1))", () => {
  const dir = mkdtempSync(join(tmpdir(), "queue-holders-in-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("lists other projects' holding jobs, sorted by project, the first holding job of each, skipping the own project, non-holders and unreadable files", () => {
    putJob(dir, "j1", "zeta", "running");
    putJob(dir, "j2", "alpha", "done");
    putJob(dir, "j3", "alpha", "waiting_for_you", "package");
    putJob(dir, "j4", "alpha", "interrupted");
    putJob(dir, "j5", "own", "interrupted");
    putJob(dir, "j6", "mid", "waiting_for_you", "something_else");
    writeFileSync(join(dir, "j7.json"), "{not json");
    writeFileSync(join(dir, "j8.json"), JSON.stringify({ id: "j8", state: "running" })); // no project
    writeFileSync(join(dir, "notes.txt"), "ignored");
    writeFileSync(join(dir, "j9.json"), JSON.stringify({ project: "nid", state: "stopped" })); // id falls back to the file name
    expect(queueHoldersIn(dir, "own")).toEqual([
      { project: "alpha", id: "j3", state: "waiting_for_you" },
      { project: "nid", id: "j9", state: "stopped" },
      { project: "zeta", id: "j1", state: "running" },
    ]);
  });

  it("gives nothing for a folder that cannot be read", () => {
    expect(queueHoldersIn(join(dir, "missing"), "own")).toEqual([]);
  });
});

describe("resumeRun moves other projects' queue holders aside (FR231 (1))", () => {
  it("a fresh fallback moves a project with an interrupted job aside before the server starts, says so, and the queue check passes", async () => {
    putJob(jobsOf(), "other-run-1", "other-proj", "interrupted");
    putJob(jobsOf(), "done-run-1", "done-proj", "done");
    putJob(jobsOf(), "own-run-1", feature.name, "interrupted");
    const { result, printed } = await resumeCapturing("2026-11-10T09-00-00-000Z-nockpt", join(base, "fallback"));
    if (!result.pass) console.error(result.reason);
    expect(result.resumed).toBe(false);
    expect(result.reason ?? "").not.toContain("not cleared");
    expect(result.pass).toBe(true);
    expect(printed.filter((l) => LINE.test(l))).toEqual(["moved aside leftover queue holder: other-proj (job other-run-1, interrupted)"]);
    // the interrupted job was moved out of the jobs folder; the done job stayed
    expect(existsSync(join(jobsOf(), "other-run-1.json"))).toBe(false);
    expect(existsSync(join(jobsOf(), "done-run-1.json"))).toBe(true);
    expect(movedAsideFolders().some((f) => f.endsWith("-other-proj"))).toBe(true);
    expect(movedAsideFolders().some((f) => f.endsWith("-done-proj"))).toBe(false);
    // the line was printed after the "fresh run" line and before the run's first request would have been possible
    expect(printed[0]).toMatch(/^fresh run: /);
    expect(printed.findIndex((l) => LINE.test(l))).toBe(1);
    await stop(opts);
  }, 600000);

  it("a really resumed run moves nothing aside, even with another project's interrupted job present", async () => {
    // 1. a run that really gets stuck (job 1 working at its first task), saved as a checkpoint of RUN
    workerMode = "stuck";
    await stop(opts);
    rmSync(testHome, { recursive: true, force: true });
    await start(opts);
    const token = readFileSync(testServerPaths(testHome).token, "utf8").trim();
    const first = await runFeature({ ...runner(join(evidenceRoot, RUN)), baseUrl: `http://127.0.0.1:${port}`, token });
    expect(first.pass).toBe(false);
    await stop(opts);
    const moved = moveAside({ ...opts, project: feature.name, runId: RUN });
    expect(moved.status).toBe("moved");
    // 2. another project's interrupted job is in the home, then the run is resumed with a worker that works
    putJob(jobsOf(), "other-run-2", "other-proj-2", "interrupted");
    workerMode = "works";
    unscripted.length = 0;
    const before = movedAsideFolders();
    const { result, printed } = await resumeCapturing(RUN, join(base, "resumed"));
    expect(result.resumed).toBe(true);
    expect(printed.filter((l) => LINE.test(l))).toEqual([]);
    expect(movedAsideFolders().some((f) => f.endsWith("-other-proj-2"))).toBe(false);
    expect(movedAsideFolders().length).toBe(before.length);
    expect(existsSync(join(jobsOf(), "other-run-2.json"))).toBe(true);
    await stop(opts);
  }, 600000);
});
