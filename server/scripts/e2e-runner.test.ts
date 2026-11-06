import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FAKE_REVIEW_MODEL, startFakeOllama, type FakeOllama } from "./fake-ollama";
import { start, stop, testServerPaths, type TestServerOptions } from "./test-server";
import { chooseAnswers, everyJobHasCheck } from "./e2e-runner";

/**
 * M63zj-T1 / FR135: the runner, started from the command line, plays the owner against the test server with a stubbed model:
 * new project, the feature's request, the question round, the plan, the proposed checks (with one FR131 rewrite) and sign-off,
 * ending as a pass when the feature is done with every planned job approved.
 */

const base = mkdtempSync(join(tmpdir(), "e2e-runner-"));
const realHome = join(base, "real-phone-models");
const testHome = join(base, "test-home");
const featureFile = join(import.meta.dir, "fixtures", "e2e", "shout-feature.json");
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

const PHONE_ROUTES: RegExp[] = [
  /^(GET|POST) \/v1\/projects$/,
  /^POST \/v1\/features$/,
  /^GET \/v1\/features\/[^/]+(\/live)?$/,
  /^POST \/v1\/features\/[^/]+\/(answers|enough|plan\/approve)$/,
  /^GET \/v1\/jobs\/[^/]+(\/sign-off)?$/,
  /^POST \/v1\/jobs\/[^/]+\/(answers|approve|sign-off\/approve)$/,
];

describe("e2e runner (FR135)", () => {
  it("M63zj-AC1/AC2/AC3: from the command line it takes a feature from a new project to done, using only the phone's routes", async () => {
    const logFile = join(base, "requests.json");
    const child = spawn(process.execPath, ["scripts/e2e-runner.ts", "--base-url", `http://127.0.0.1:${port}`, "--token-file", testServerPaths(testHome).token, "--feature", featureFile, "--poll-ms", "50", "--max-ms", "240000", "--request-log", logFile], {
      cwd: join(import.meta.dir, ".."),
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    const code: number = await new Promise((resolve) => child.on("close", (c) => resolve(c ?? -1)));
    if (code !== 0) console.error(out);
    expect(code).toBe(0);
    expect(unscripted).toEqual([]);
    expect(out.trim().split("\n").length).toBe(1);
    expect(out).toMatch(/^PASS e2e-shout/);

    const log = JSON.parse(readFileSync(logFile, "utf8")) as Array<{ method: string; path: string; status: number }>;
    const posts = log.filter((r) => r.method === "POST").map((r) => r.path.replace(/\/v1\/(features|jobs)\/[^/]+/, "/v1/$1/{id}"));
    expect(posts[0]).toBe("/v1/projects");
    expect(posts).toContain("/v1/features");
    expect(posts).toContain("/v1/features/{id}/answers");
    expect(posts).toContain("/v1/features/{id}/enough");
    expect(posts).toContain("/v1/features/{id}/plan/approve");
    expect(posts.filter((p) => p === "/v1/jobs/{id}/approve").length).toBe(2); // the first checks, then the FR131 rewrite
    expect(posts).toContain("/v1/jobs/{id}/sign-off/approve");
    for (const r of log) {
      expect(PHONE_ROUTES.some((re) => re.test(`${r.method} ${r.path}`))).toBe(true);
      expect(r.path).not.toMatch(/retry|try-again|replan|re-plan|skip|stop|cancel|carry/);
      expect(r.status).toBeLessThan(400);
    }

    // AC1: the project is made as a new TypeScript project named after the feature.
    const bodies = (method: string, path: RegExp) => log.filter((r) => r.method === method && path.test(r.path)).map((r) => r.body);
    const fixture = JSON.parse(readFileSync(featureFile, "utf8")) as { name: string; request: string };
    expect(bodies("POST", /^\/v1\/projects$/)).toEqual([{ name: fixture.name, language: "typescript" }]);
    // AC2: the feature is asked for with the fixture's fixed request.
    expect(bodies("POST", /^\/v1\/features$/).map((b: any) => b.description)).toEqual([fixture.request]);
    // AC3: the question round is answered with the first offered option.
    expect(bodies("POST", /^\/v1\/features\/[^/]+\/answers$/)).toEqual([{ answers: ["First choice"] }]);
    // AC5: the job's last approved proposal is the FR131 rewrite, proposal 2.
    const featureId = /\(feature ([^)]+)\)/.exec(out)?.[1] ?? "";
    const feature = await getJson(`/v1/features/${featureId}`);
    const job = await getJson(`/v1/jobs/${feature.jobs[0].id}`);
    const approved = (job.proposals as any[]).filter((p) => p.decision?.kind === "approved");
    const last = approved[approved.length - 1];
    expect(last?.n).toBe(2);
    expect(last?.proposal.scenarios.map((s: any) => s.name)).toEqual(["Shout loudly at Ann"]);
  }, 300000);

  // AC6: a run the server refuses (wrong token) exits non-zero with one line starting FAIL.
  it("M63zj-AC6: a refused run exits non-zero and prints one FAIL line", async () => {
    const child = spawn(process.execPath, ["scripts/e2e-runner.ts", "--base-url", `http://127.0.0.1:${port}`, "--token", "not-the-token", "--feature", featureFile, "--poll-ms", "50"], {
      cwd: join(import.meta.dir, ".."),
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    const code: number = await new Promise((resolve) => child.on("close", (c) => resolve(c ?? -1)));
    expect(code).not.toBe(0);
    const lines = out.trim().split("\n");
    expect(lines.length).toBe(1);
    expect(lines[0]).toMatch(/^FAIL /);
  }, 60000);
});

describe("e2e runner helpers (FR135)", () => {
  // AC4: the server's questions always have options, so the open-question branch is checked here, not in a round.
  it("M63zj-AC4: an option question gets its first option; an open question gets the fixed answer, else No preference", () => {
    const withOptions = { options: [{ label: "First choice" }, { label: "Second choice" }] };
    expect(chooseAnswers([withOptions], "Keep it simple")).toEqual(["First choice"]);
    expect(chooseAnswers([{ options: [] }], "Keep it simple")).toEqual(["Keep it simple"]);
    expect(chooseAnswers([{ options: [] }])).toEqual(["No preference"]);
  });

  // AC7: the plan guard, from the plan's check_jobs (the job number each check belongs to).
  it("M63zj-AC7: a plan with a job that has no check fails the guard; a plan where every job has one passes", () => {
    expect(everyJobHasCheck({ jobs: [{}, {}], check_jobs: [1] })).toBe(false);
    expect(everyJobHasCheck({ jobs: [{}, {}], check_jobs: [1, 2] })).toBe(true);
  });
});
