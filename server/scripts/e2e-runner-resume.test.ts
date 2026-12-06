import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FAKE_REVIEW_MODEL, startFakeOllama, type FakeOllama } from "./fake-ollama";
import { moveAside, start, stop, testServerPaths, type TestServerOptions } from "./test-server";
import { runFeature, resumeRun, type FeatureDefinition } from "./e2e-runner";
import { buildRunTable } from "./e2e-run-table";

/**
 * M63zzzz-AC3 / FR198: `--resume-from` restores a saved run's checkpoint, rewinds its stuck job, starts a real test server on the
 * current code and drives the rest of the run; a checkpoint that cannot be resumed gives one plain line and a fresh run. The model is
 * the fake Ollama (same scripting as e2e-runner.test.ts); the test server is real, in a temp home.
 */

const base = mkdtempSync(join(tmpdir(), "e2e-runner-resume-"));
const realHome = join(base, "real-phone-models");
const testHome = join(base, "test-home");
const evidenceRoot = join(base, "evidence");
const featureFile = join(import.meta.dir, "fixtures", "e2e", "shout-feature.json");
const feature = JSON.parse(readFileSync(featureFile, "utf8")) as FeatureDefinition;
const JOB = "job-model:test";
const RUN = "2026-11-10T10-00-00-000Z-stuck1";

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

const reportOf = (dir: string) => readFileSync(join(dir, "report.md"), "utf8");
const posts = (requests: Array<{ method: string; path: string }>) => requests.filter((r) => r.method === "POST").map((r) => r.path);
const runner = (outDir: string) => ({ feature, pollMs: 50, maxMs: 240000, outDir });
const resumeOpts = (runId: string, outDir: string) => ({ runId, home: testHome, port, evidenceRoot, realHome, ollamaUrl: opts.ollamaUrl, runner: runner(outDir) });

/** The checkpoint of the first run: a run that really got stuck (job 1 working at its first task), moved aside with run.json. */
let checkpoint = "";
let stuckJobId = "";

describe("e2e runner resume (FR198)", () => {
  it("M63zzzz-AC3 (a): a run stuck at a task is restored, rewound and resumed on the current code, ending as the fake model scripts it", async () => {
    // 1. a real run that gets stuck, written as an evidence run of the checkpoint's run id
    workerMode = "stuck";
    await start(opts);
    const token = readFileSync(testServerPaths(testHome).token, "utf8").trim();
    const first = await runFeature({ ...runner(join(evidenceRoot, RUN)), baseUrl: `http://127.0.0.1:${port}`, token });
    expect(first.pass).toBe(false);
    await stop(opts);
    const moved = moveAside({ ...opts, project: feature.name, runId: RUN });
    expect(moved.status).toBe("moved");
    if (moved.status !== "moved") return;
    checkpoint = moved.folder;
    const jobFile = readdirSync(join(checkpoint, "jobs"))[0];
    stuckJobId = jobFile.replace(/\.json$/, "");
    const stuck = JSON.parse(readFileSync(join(checkpoint, "jobs", jobFile), "utf8"));
    expect(stuck.stage).toBe("working");
    const taskNumber = (stuck.current_task as number) + 1;
    expect(taskNumber).toBe(2); // task 1 committed, task 2 stuck

    // 2. resume it with a worker that works
    workerMode = "works";
    unscripted.length = 0; // the stuck phase asked a task question the fake does not script; only the resumed run is checked
    const outDir = join(base, "resumed-run");
    const result = await resumeRun(resumeOpts(RUN, outDir));
    if (!result.pass) console.error(result.reason);
    expect(unscripted).toEqual([]);
    expect(result.resumed).toBe(true);
    expect(result.pass).toBe(true);

    const log = result.requests.map((r) => `${r.method} ${r.path}`);
    expect(log).toContain(`POST /v1/jobs/${stuckJobId}/resume`);
    expect(posts(result.requests)).not.toContain("/v1/projects");
    expect(posts(result.requests)).not.toContain("/v1/features");
    expect(posts(result.requests).some((p) => /\/answers$|\/plan\/approve$/.test(p) && p.startsWith("/v1/features/"))).toBe(false);
    expect(posts(result.requests)).toContain(`/v1/jobs/${stuckJobId}/sign-off/approve`);

    const lines = reportOf(outDir).split("\n");
    const resumedLines = lines.filter((l) => l.startsWith("- Resumed from:"));
    expect(resumedLines).toEqual([`- Resumed from: ${RUN} at job 1 task ${taskNumber}`]);
    expect(lines.indexOf(resumedLines[0])).toBe(lines.findIndex((l) => l.startsWith("- Code commit:")) + 1);
    expect(lines).toContain("- Result: PASS");
    expect(readFileSync(join(outDir, "runner.log"), "utf8")).toContain("kept: ");
    expect(readFileSync(join(outDir, "git-log.txt"), "utf8")).toContain("ken-code");
    // the snapshot is only read
    expect(existsSync(join(checkpoint, "run.json"))).toBe(true);
  }, 600000);

  it("M63zzzz-AC3 (b): a checkpoint stuck before job 1's tasks gives one plain line and a fresh run with no resume line", async () => {
    expect(checkpoint).not.toBe("");
    const second = join(testHome, "moved-aside", "copy-of-checkpoint");
    cpSync(checkpoint, second, { recursive: true });
    const RUN_B = "2026-11-10T10-30-00-000Z-early2";
    writeFileSync(join(second, "run.json"), JSON.stringify({ run_id: RUN_B, feature_ids: [], job_ids: [], moved_at: new Date().toISOString() }));
    const jobPath = join(second, "jobs", `${stuckJobId}.json`);
    const job = JSON.parse(readFileSync(jobPath, "utf8"));
    job.stage = "planning";
    job.current_task = null;
    writeFileSync(jobPath, JSON.stringify(job, null, 2));

    const printed: string[] = [];
    const realLog = console.log;
    console.log = (...args: unknown[]) => void printed.push(args.join(" "));
    let result;
    const outDir = join(base, "fresh-early");
    try {
        result = await resumeRun(resumeOpts(RUN_B, outDir));
    } finally {
      console.log = realLog;
    }
    if (!result.pass) console.error(result.reason);
    expect(result.resumed).toBe(false);
    expect(result.pass).toBe(true);
    expect(printed.length).toBe(1);
    expect(printed[0]).toMatch(/^fresh run: .*stuck before job 1's tasks/);
    expect(result.freshLine).toBeDefined();
    expect(posts(result.requests)).toContain("/v1/projects");
    expect(posts(result.requests)).toContain("/v1/features");
    expect(reportOf(outDir)).not.toContain("Resumed from");
    expect(readFileSync(join(outDir, "runner.log"), "utf8")).not.toContain("kept: ");
  }, 600000);

  it("M63zzzz-AC3 (b): a run id with no checkpoint gives one plain line and a fresh run with no resume line", async () => {
    const printed: string[] = [];
    const realLog = console.log;
    console.log = (...args: unknown[]) => void printed.push(args.join(" "));
    let result;
    const outDir = join(base, "fresh-none");
    try {
        result = await resumeRun(resumeOpts("2026-11-10T09-00-00-000Z-nockpt", outDir));
    } finally {
      console.log = realLog;
    }
    if (!result.pass) console.error(result.reason);
    expect(result.resumed).toBe(false);
    expect(result.pass).toBe(true);
    expect(printed.length).toBe(1);
    expect(printed[0]).toMatch(/^fresh run: No saved checkpoint for run 2026-11-10T09-00-00-000Z-nockpt/);
    expect(posts(result.requests)).toContain("/v1/projects");
    expect(reportOf(outDir)).not.toContain("Resumed from");
  }, 600000);
});

describe("run table job tries after a rewind (FR198 (4))", () => {
  const RUN_ID = "2026-11-10T12-00-00-000Z-table1";
  const call = (at: string, step: string) => ({ at, step, model: "m", duration_ms: 1, outcome: "ok" });
  const ev = (at: string, kind: string) => ({ at, kind });
  const tableOf = (job: unknown): string => {
    const dir = mkdtempSync(join(tmpdir(), "e2e-run-table-resume-"));
    try {
      mkdirSync(join(dir, RUN_ID, "jobs"), { recursive: true });
      writeFileSync(join(dir, RUN_ID, "report.md"), "# End-to-end run: x\n\n- Result: PASS\n");
      writeFileSync(join(dir, RUN_ID, "jobs", "abcdef12-0000.json"), JSON.stringify(job));
      return buildRunTable(dir, join(dir, "round-log.md"));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  const before = { model_calls: [call("2026-11-10T10:00:00.000Z", "step_definitions"), call("2026-11-10T10:01:00.000Z", "step_definitions")], events: [ev("2026-11-10T10:00:30.000Z", "step_file_checks"), ev("2026-11-10T10:00:40.000Z", "red_gate"), ev("2026-11-10T10:00:50.000Z", "step_match_check")] };

  it("counts every event when the job was never rewound", () => {
    expect(tableOf(before)).toContain("abcdef12 sd2 fc1 mc1 rg1");
  });

  it("counts only the events and model calls after the last rewound_for_resume event", () => {
    const job = {
      model_calls: [...before.model_calls, call("2026-11-10T11:00:00.000Z", "step_definitions"), call("2026-11-10T11:05:00.000Z", "other")],
      events: [
        ...before.events,
        ev("2026-11-10T10:30:00.000Z", "rewound_for_resume"),
        ev("2026-11-10T10:40:00.000Z", "step_file_checks"),
        ev("2026-11-10T10:50:00.000Z", "rewound_for_resume"),
        ev("2026-11-10T11:01:00.000Z", "step_file_checks"),
        ev("2026-11-10T11:02:00.000Z", "step_file_checks"),
        ev("2026-11-10T11:03:00.000Z", "red_gate"),
      ],
    };
    expect(tableOf(job)).toContain("abcdef12 sd1 fc2 mc0 rg1");
  });
});
