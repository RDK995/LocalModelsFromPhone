import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FAKE_REVIEW_MODEL, startFakeOllama, type FakeOllama } from "./fake-ollama";
import { start, stop, testServerPaths, type TestServerOptions } from "./test-server";
import { realServerBusy } from "./e2e-runner";

/**
 * M63zk-T2 / FR136 / AC133: the runner, given the owner's real server (--real-url, --real-token-file), only ever sends it GET
 * requests, waits while it reports a running job or feature step and says so in runner.log, starts once it is idle, and says in the
 * report if it became busy during the run. The "real server" here is a fake on a free loopback port; nothing real is contacted.
 */

const base = mkdtempSync(join(tmpdir(), "e2e-runner-busy-"));
const realHome = join(base, "real-phone-models");
const testHome = join(base, "test-home");
const JOB = "job-model:test";

const checkFor = (name: string, step: string) => ({
  name,
  label: "new" as const,
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: step }],
});
const ANN_REWRITTEN = checkFor("Shout loudly at Ann", 'the shouted greeting for Ann reads "HELLO, ANN!"');
const ANN = checkFor("Shout at Ann", 'the loud greeting number 1 reads "HELLO, ANN!"');
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const REWRITTEN_STEPS = JSON.stringify({
  files: [
    {
      path: "features/steps/shouted.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the shouted greeting for Ann reads {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const LOUD = "src/loud.test.ts";
const FAILING_TEST =
  'import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n';
/** The worker's turns in order: red writes the failing test, green writes the code; any later turn (refactor) just finishes. */
const WORKER = [
  JSON.stringify({ action: "edit", path: LOUD, content: FAILING_TEST }),
  JSON.stringify({ action: "finish", summary: "done" }),
  JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD }),
];
const proposalOf = (...scenarios: unknown[]) => JSON.stringify({ feature: "Greeting", scenarios });
const question = (text: string) => ({ question: text, options: [{ label: "First choice", suggested: false }, { label: "Second choice", suggested: true }] });

/** What each kind of model call gets, told apart by the JSON shape the server asks for. */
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
  if (kind === "feature,scenarios") {
    return seen("proposal") === 1 ? proposalOf(checkFor("Plain hello", "the quiet greeting reads nothing")) : proposalOf(ANN_REWRITTEN);
  }
  if (keys[0] === "files") return seen("files-seen") <= 4 ? "{}" : REWRITTEN_STEPS;
  if (kind === "tasks") {
    return JSON.stringify({ tasks: [{ goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout loudly at Ann"] }] });
  }
  if (kind.includes("action")) {
    return WORKER[seen("worker-seen") - 1] ?? JSON.stringify({ action: "finish", summary: "done" });
  }
  unscripted.push(kind);
  return "{}";
}

const tokenOf = () => readFileSync(testServerPaths(testHome).token, "utf8").trim();
/** A GET of the test server, for the record the test checks after a run (not the runner's log). */
async function getJson(path: string): Promise<any> {
  const res = await fetch(`http://127.0.0.1:${port}${path}`, { headers: { authorization: `Bearer ${tokenOf()}` } });
  return res.json();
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
  writeFileSync(join(realHome, "job-model.json"), JSON.stringify({ model: JOB, num_ctx: 32768, review_model: FAKE_REVIEW_MODEL }));
  writeFileSync(join(realHome, "coding-models.json"), JSON.stringify({ models: [JOB], suggested: JOB }));
  fake = startFakeOllama({ installed: [JOB], chatReply: (req) => ({ message: { role: "assistant", content: reply(req) } }) });
  // The fake Ollama has no /api/version; the server reads the pinned version (FR77) from there before it starts a job.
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
  await start(opts);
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

const REAL_TOKEN = "real-secret-token";

interface Seen {
  method: string;
  path: string;
  authorization: string | null;
  /** When the fake answered (ms). */
  at: number;
  busy: boolean;
}

/** A fake of the owner's real server: GET /v1/jobs and GET /v1/features from a script; a non-GET is answered 405 and recorded. */
function startFakeReal(isBusy: (checkNo: number) => boolean) {
  const seenRequests: Seen[] = [];
  let checks = 0;
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: (req) => {
      const path = new URL(req.url).pathname;
      const entry: Seen = { method: req.method, path, authorization: req.headers.get("authorization"), at: Date.now(), busy: false };
      seenRequests.push(entry);
      if (req.method !== "GET") return new Response("no", { status: 405 });
      if (path === "/v1/jobs") {
        checks++;
        entry.busy = isBusy(checks);
        return Response.json({ jobs: entry.busy ? [{ id: "job-real-1", state: "running" }, { id: "job-real-2", state: "approved" }] : [{ id: "job-real-2", state: "approved" }] });
      }
      if (path === "/v1/features") {
        entry.busy = isBusy(checks);
        return Response.json({ features: [{ id: "feat-real-1", state: "waiting_for_you" }] });
      }
      return new Response("nope", { status: 404 });
    },
  });
  return { server, seenRequests, url: `http://127.0.0.1:${server.port}`, stop: () => server.stop(true) };
}

const tokenFile = join(base, "real-token");
function writeFeature(name: string): string {
  const file = join(base, `${name}.json`);
  writeFileSync(file, JSON.stringify({ name, language: "typescript", request: "Add a shout option to the greeting", answer: "Keep it simple" }));
  return file;
}

/** The runner from the command line, as the loop's routine will start it. */
async function runCli(name: string, realUrl: string, extra: string[] = []): Promise<{ code: number; out: string; dir: string }> {
  for (const k of Object.keys(calls)) delete calls[k]; // the stubbed model counts its calls per run
  const dir = join(base, `run-${name}`);
  const child = Bun.spawn(
    [process.execPath, "scripts/e2e-runner.ts", "--base-url", `http://127.0.0.1:${port}`, "--token-file", testServerPaths(testHome).token, "--feature", writeFeature(name), "--poll-ms", "50", "--max-ms", "240000", "--out-dir", dir, "--real-url", realUrl, "--real-token-file", tokenFile, "--real-poll-ms", "150", ...extra],
    { cwd: join(import.meta.dir, ".."), stdout: "pipe", stderr: "pipe" },
  );
  const out = (await new Response(child.stdout).text()) + (await new Response(child.stderr).text());
  const code = await child.exited;
  if (code !== 0) console.error(out);
  return { code, out, dir };
}

const lines = (file: string) => readFileSync(file, "utf8").split("\n").filter(Boolean);

describe("realServerBusy (FR136)", () => {
  it("is busy for a running or clarifying job and an asking or planning feature, idle for every other state", () => {
    expect(realServerBusy([{ id: "a", state: "running" }], [])).toBe("job a is running");
    expect(realServerBusy([{ id: "b", state: "clarifying" }], [])).toBe("job b is clarifying");
    expect(realServerBusy([], [{ id: "c", state: "asking" }])).toBe("feature c is asking");
    expect(realServerBusy([], [{ id: "d", state: "planning" }])).toBe("feature d is planning");
    const idleJobs = ["waiting_for_you", "queued", "paused", "stuck", "stopped", "approved", "ready_for_sign_off"].map((state, i) => ({ id: `j${i}`, state }));
    const idleFeatures = ["waiting_for_you", "waiting_for_plan_approval", "queued", "paused", "done", "stopped"].map((state, i) => ({ id: `f${i}`, state }));
    expect(realServerBusy(idleJobs, idleFeatures)).toBeUndefined();
    expect(realServerBusy([], [])).toBeUndefined();
  });
});

describe("e2e runner busy check on the owner's real server (FR136, AC133)", () => {
  it("M63zk-AC4: before a run it sends the fake real server GET requests only, waits while it is busy and says so, and starts once it is idle", async () => {
    writeFileSync(tokenFile, `${REAL_TOKEN}\n`);
    const mtime = statSync(tokenFile).mtimeMs;
    const fakeReal = startFakeReal((n) => n <= 3);
    try {
      const { code, out, dir } = await runCli("e2e-busy-wait", fakeReal.url);
      expect(code).toBe(0);
      expect(out).toMatch(/^PASS e2e-busy-wait/);
      expect(unscripted).toEqual([]);

      // GET only, with the token read from the file, and the file untouched.
      expect(fakeReal.seenRequests.length).toBeGreaterThan(0);
      expect(fakeReal.seenRequests.every((r) => r.method === "GET")).toBe(true);
      expect(fakeReal.seenRequests.every((r) => r.authorization === `Bearer ${REAL_TOKEN}`)).toBe(true);
      expect(readFileSync(tokenFile, "utf8")).toBe(`${REAL_TOKEN}\n`);
      expect(statSync(tokenFile).mtimeMs).toBe(mtime);

      // It waited and said so, then started.
      const log = readFileSync(join(dir, "runner.log"), "utf8");
      expect(log).toContain("waiting: the owner's real server is busy (job job-real-1 is running)");
      expect(log).toContain("the owner's real server is idle; starting the run");
      expect(log.indexOf("waiting:")).toBeLessThan(log.indexOf("starting the run"));

      // It started only once the fake had answered idle: the test server saw nothing before the last busy answer.
      const lastBusy = Math.max(...fakeReal.seenRequests.filter((r) => r.busy).map((r) => r.at));
      const walk = lines(join(dir, "requests.jsonl")).map((l) => JSON.parse(l));
      expect(walk.length).toBeGreaterThan(0);
      expect(Date.parse(walk[0].at)).toBeGreaterThan(lastBusy);
      // The real server's requests are not in the walk through the test server; they are in real-server.jsonl.
      expect(walk.some((r) => r.method === "GET" && (r.path === "/v1/jobs" || r.path === "/v1/features"))).toBe(false);
      const realLog = lines(join(dir, "real-server.jsonl")).map((l) => JSON.parse(l));
      expect(realLog.length).toBeGreaterThanOrEqual(fakeReal.seenRequests.length - 2);
      for (const r of realLog) {
        expect(r.method).toBe("GET");
        expect(r.status).toBe(200);
        expect(typeof r.at).toBe("string");
      }

      const report = readFileSync(join(dir, "report.md"), "utf8").split("\n");
      expect(report).toContain("- Result: PASS");
      expect(report).toContain("- The owner's real server: stayed idle during the run");
    } finally {
      fakeReal.stop();
    }
  }, 300000);

  it("M63zk-AC4: the report says when the real server became busy during the run, and the run still passes", async () => {
    let busyNow = false;
    const fakeReal = startFakeReal(() => busyNow);
    try {
      const running = runCli("e2e-busy-during", fakeReal.url);
      // Once the run has begun (its project is made on the test server), the real server turns busy.
      await waitFor("the run to begin", async () => {
        const res = await fetch(`http://127.0.0.1:${port}/v1/projects`, { headers: { authorization: `Bearer ${tokenOf()}` } });
        const text = JSON.stringify(await res.json());
        return text.includes("e2e-busy-during") ? true : undefined;
      });
      busyNow = true;
      const { code, out, dir } = await running;
      expect(code).toBe(0);
      expect(out).toMatch(/^PASS e2e-busy-during/);
      expect(fakeReal.seenRequests.every((r) => r.method === "GET")).toBe(true);
      const report = readFileSync(join(dir, "report.md"), "utf8").split("\n");
      expect(report).toContain("- Result: PASS");
      const line = report.find((l) => l.startsWith("- The owner's real server: became busy during the run"));
      expect(line).toMatch(/\(job job-real-1 is running, at \d{4}-\d\d-\d\dT[\d:.]+Z\)$/);
      const log = readFileSync(join(dir, "runner.log"), "utf8");
      expect(log).toContain("the owner's real server is idle; starting the run");
    } finally {
      fakeReal.stop();
    }
  }, 300000);

  it("M63zk-AC4: a real server that cannot be reached is a plain FAIL before the run starts, with a full run folder and no request to the test server", async () => {
    const dead = startFakeReal(() => false);
    const deadUrl = dead.url;
    dead.stop();
    const { code, out, dir } = await runCli("e2e-busy-dead", deadUrl);
    expect(code).toBe(1);
    expect(out).toMatch(/^FAIL e2e-busy-dead: .*real server/);
    const report = readFileSync(join(dir, "report.md"), "utf8").split("\n");
    expect(report).toContain("- Result: FAIL");
    expect(report.find((l) => l.startsWith("- The server's reason:"))).toMatch(/real server/);
    expect(report.find((l) => l.startsWith("- The owner's real server:"))).toBeTruthy();
    expect(lines(join(dir, "requests.jsonl"))).toEqual([]);
    expect(readFileSync(join(dir, "git-log.txt"), "utf8")).toContain("not made");
    expect(readFileSync(join(dir, "runner.log"), "utf8")).toMatch(/real server/);
    const res = await fetch(`http://127.0.0.1:${port}/v1/projects`, { headers: { authorization: `Bearer ${tokenOf()}` } });
    expect(JSON.stringify(await res.json())).not.toContain("e2e-busy-dead");
  }, 120000);
});

async function waitFor<T>(what: string, get: () => Promise<T | undefined>): Promise<T> {
  for (let i = 0; i < 2400; i++) {
    const got = await get();
    if (got) return got;
    await Bun.sleep(25);
  }
  throw new Error(`timed out waiting for ${what}`);
}
