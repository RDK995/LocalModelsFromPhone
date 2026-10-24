import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "../src/http/server";
import { buildAnswers, isFilePath, loadSpecs, passRate, placeholderValues, runAll, type JobSpec } from "./m51-live-jobs";

const base = mkdtempSync(join(tmpdir(), "m51-live-jobs-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

// Scripted job model: one reply per call, in order (the same approach as the server's job tests).
const replies: string[] = [];
const fakeOllama = {
  chat: () => {
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield {
        message: { role: "assistant", content, thinking: "hmm" },
        done: true,
        load_duration: 1,
        prompt_eval_count: 2,
        prompt_eval_duration: 3,
        eval_count: 4,
        eval_duration: 5,
      };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir: join(base, "worktrees") },
});
afterAll(() => server.stop(true));
const baseUrl = `http://127.0.0.1:${server.port}`;
// A second server on the same projects whose tasks get two turns per attempt, so a scripted "finish" ends an attempt at once.
const tightServer = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs-tight"), worktreesDir: join(base, "worktrees-tight"), taskLimits: { taskTurnCap: 2, taskWallMs: 600_000 } },
});
afterAll(() => tightServer.stop(true));
const tightUrl = `http://127.0.0.1:${tightServer.port}`;

const spec: JobSpec = {
  job: "t1-ts-shout",
  project: "ts",
  request: "shout at people",
  answers: [{ suggested: true }],
  expected_checks: ["Ann is shouted at"],
  expected: "ready_for_sign_off",
};
const specsDir = join(base, "specs");
mkdirSync(specsDir);
writeFileSync(join(specsDir, "t1.json"), JSON.stringify(spec));

const questions = JSON.stringify({
  questions: [{ text: "Which people?", options: [{ label: "Everyone", suggested: false }, { label: "Just Ann", suggested: true }] }],
});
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
const steps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content:
        'import { greet } from "../../src/greet.ts";\nimport assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\nconst loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n',
    },
  ],
});
const plan = JSON.stringify({
  tasks: [{ goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] }],
});
const fix = JSON.stringify({
  action: "edit",
  path: "src/greet.ts",
  content: "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n",
});
const finish = JSON.stringify({ action: "finish", summary: "done" });
const typeErr = JSON.stringify({ action: "edit", path: "src/greet.ts", content: "export function greet(name: string): string {\n  const n: number = name;\n  return `${n}`;\n}\n" });

describe("M51 live-jobs driver", () => {
  it("buildAnswers uses the spec entries in order, then the fallback text", () => {
    const qs = [
      { options: [{ suggested: false }, { suggested: true }] },
      { options: [{ suggested: true }, { suggested: false }] },
      { options: [{ suggested: false }, { suggested: false }] },
      { options: [{ suggested: false }, { suggested: false }] },
    ];
    const s: JobSpec = { ...spec, answers: [{ suggested: true }, { option: 1 }, { text: "mine" }], fallback_answer: "fb" };
    expect(buildAnswers(s, qs)).toEqual([
      { question: 0, option: 1 },
      { question: 1, option: 1 },
      { question: 2, text: "mine" },
      { question: 3, text: "fb" },
    ]);
  });

  it("loads the six prepared specs: 5 expected ready, 1 stuck, across ts and py", () => {
    const specs = loadSpecs(join(import.meta.dir, "..", "..", ".harness", "evidence", "M51", "jobs"));
    expect(specs.length).toBeGreaterThanOrEqual(6);
    expect(specs.filter((s) => s.expected === "ready_for_sign_off").length).toBe(5);
    expect(specs.filter((s) => s.expected === "stuck").length).toBe(1);
    expect(new Set(specs.map((s) => s.project))).toEqual(new Set(["ts", "py"]));
    expect(specs.every((s) => s.request && s.expected_checks.length > 0)).toBe(true);
    expect(specs.every((s) => Number.isInteger(s.task_question_choice))).toBe(true);
  });

  it("creates the project from the kit, drives a possible job to ready for sign-off and writes the results", async () => {
    replies.push(questions, shout, steps, plan, fix, finish);
    const outDir = join(base, "out");
    const lines: string[] = [];
    const results = await runAll({ baseUrl, token: "t", jobsDir: specsDir, outDir, pollMs: 50, log: (l) => lines.push(l) });
    expect(results).toHaveLength(1);
    const r = results[0]!;
    expect(r.final_state).toBe("ready_for_sign_off");
    expect(r.met_expectation).toBe(true);
    expect(r.wall_s).toBeGreaterThan(0);
    expect(r.model_calls).toBeGreaterThanOrEqual(5);
    expect(r.branch).toMatch(/\S/);
    expect(r.job_id).toMatch(/\S/);
    expect(lines.some((l) => l.includes("creating project m51-ts"))).toBe(true);

    const json = JSON.parse(readFileSync(join(outDir, "results.json"), "utf8"));
    expect(json.pass).toEqual({ possible: 1, ready: 1, rate: 1 });
    expect(json.jobs[0]).toMatchObject({ job: "t1-ts-shout", final_state: "ready_for_sign_off", branch: r.branch, model_calls: r.model_calls });
    const md = readFileSync(join(outDir, "results.md"), "utf8");
    expect(md).toContain("| t1-ts-shout | m51-ts | ready_for_sign_off | ready_for_sign_off |");
    expect(md).toContain(r.branch!);
    expect(readdirSync(join(outDir, "records"))).toEqual(["t1-ts-shout.json"]);
    const record = JSON.parse(readFileSync(join(outDir, "records", "t1-ts-shout.json"), "utf8"));
    expect(record.id).toBe(r.job_id);
    expect(record.model_calls.length).toBe(r.model_calls!);
    // the driver stopped at ready: nothing was signed off
    expect(record.state).toBe("ready_for_sign_off");
    expect(record.decisions).toEqual([]);
  }, 240000);

  it("placeholderValues flags parameter-name and bracketed quoted values, not real ones", () => {
    expect(placeholderValues(['the name is "name"', 'the greeting is "Expected"', 'a value of " <name> "', 'the text is "{text}"'])).toEqual([
      "name",
      "Expected",
      "<name>",
      "{text}",
    ]);
    expect(placeholderValues(['the name is "Ken"', 'the greeting is "Goodbye, Ken!"', 'the greeting is "Hello, Ada"', "no quotes here"])).toEqual([]);
  });

  it("placeholderValues flags quoted file paths, not greetings", () => {
    expect(
      placeholderValues(['the greeting is "src/greet.ts"', 'the file is "kit/farewell.py"', 'a step "features/steps/x.steps.ts"', 'a bare "greet.ts"', 'an absolute "/repo/src/greet.ts"'])
    ).toEqual(["src/greet.ts", "kit/farewell.py", "features/steps/x.steps.ts", "greet.ts", "/repo/src/greet.ts"]);
    expect(placeholderValues(['the greeting is "Hello, Ada!"', 'the greeting is "HELLO, ADA!"', 'the greeting is "Hi there. Bye"', 'a version "v1.2"', 'a name "Ada.Lovelace"'])).toEqual([]);
  });

  it("the six prepared job specs yield no placeholder values from their expected values", () => {
    const specs = loadSpecs(join(import.meta.dir, "..", "..", ".harness", "evidence", "M51", "jobs"));
    expect(specs).toHaveLength(6);
    for (const s of specs) {
      // A realistic proposal built from the spec's own expected values (the quoted examples in its checks, minus file paths).
      const values = s.expected_checks.flatMap((c) => [...c.matchAll(/"([^"]*)"/g)].map((m) => m[1]!)).filter((v) => !isFilePath(v));
      expect(values.length, s.job).toBeGreaterThan(0);
      const steps = values.map((v) => `the greeting says "${v}"`);
      expect(placeholderValues(steps), s.job).toEqual([]);
    }
  });

  it("rejects a proposal whose quoted values are placeholders, with a note, then approves the real one", async () => {
    const placeholder = JSON.stringify({
      feature: "Greeting",
      scenarios: [
        {
          name: "Shout at Ann",
          given: [{ phrase: "the name {string}", args: ["name"] }],
          when: [{ phrase: "I greet them", args: [] }],
          then: [{ new_step: 'the greeting shouts "expected"' }],
        },
      ],
    });
    replies.push(questions, placeholder, shout, steps, plan, fix, finish);
    const outDir = join(base, "out-placeholder");
    const lines: string[] = [];
    const results = await runAll({ baseUrl, token: "t", jobsDir: specsDir, outDir, pollMs: 50, log: (l) => lines.push(l) });
    expect(results[0]!.final_state).toBe("ready_for_sign_off");
    const record = JSON.parse(readFileSync(join(outDir, "records", "t1-ts-shout.json"), "utf8"));
    expect(record.proposals[0].decision.kind).toBe("rejected");
    expect(record.proposals[0].decision.note).toContain('"name"');
    expect(record.proposals[0].decision.note).toContain('"expected"');
    expect(record.proposals[1].decision.kind).toBe("approved");
    expect(lines.some((l) => l.includes("rejected the proposed scenarios"))).toBe(true);
  }, 240000);

  it("rejects a proposal whose quoted expected value is a file path, with a note, then approves the real one", async () => {
    const filePath = JSON.stringify({
      feature: "Greeting",
      scenarios: [
        {
          name: "Shout at Ann",
          given: [{ phrase: "the name {string}", args: ["Ann"] }],
          when: [{ phrase: "I greet them", args: [] }],
          then: [{ new_step: 'the greeting shouts "src/greet.ts"' }],
        },
      ],
    });
    replies.push(questions, filePath, shout, steps, plan, fix, finish);
    const outDir = join(base, "out-file-path");
    const lines: string[] = [];
    const results = await runAll({ baseUrl, token: "t", jobsDir: specsDir, outDir, pollMs: 50, log: (l) => lines.push(l) });
    expect(results[0]!.final_state).toBe("ready_for_sign_off");
    const record = JSON.parse(readFileSync(join(outDir, "records", "t1-ts-shout.json"), "utf8"));
    expect(record.proposals[0].decision.kind).toBe("rejected");
    expect(record.proposals[0].decision.note).toContain('"src/greet.ts"');
    expect(record.proposals[1].decision.kind).toBe("approved");
    expect(lines.some((l) => l.includes("rejected the proposed scenarios"))).toBe(true);
  }, 240000);

  it("answers every task question with the spec's choice, not just the first", async () => {
    const twoTasks = JSON.stringify({
      tasks: [
        { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] },
        { goal: "shout it again", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] },
      ],
    });
    const brk = JSON.stringify({
      action: "edit",
      path: "src/greet.ts",
      content: "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name}!` : `Hello, ${name}!`;\n}\n",
    });
    const dir = join(base, "specs-two-questions");
    mkdirSync(dir);
    writeFileSync(join(dir, "t1.json"), JSON.stringify({ ...spec, task_question_choice: 0 }));
    replies.push(questions, shout, steps, twoTasks);
    // task 1: three failed attempts (two turns each), a skipped split, a fixed-options question, then it passes
    replies.push(finish, finish, typeErr, finish, finish, finish, "{}", "{}", "{}", "{}", fix, finish);
    // task 2 (the scenario already passes, so each failing attempt breaks it first): the same again
    replies.push(brk, finish, typeErr, finish, brk, finish, "{}", "{}", "{}", "{}", fix, finish);
    const outDir = join(base, "out-two-questions");
    const lines: string[] = [];
    const results = await runAll({ baseUrl: tightUrl, token: "t", jobsDir: dir, outDir, pollMs: 50, log: (l) => lines.push(l) });
    expect(results[0]!.error).toBeNull();
    expect(results[0]!.final_state).toBe("ready_for_sign_off");
    const record = JSON.parse(readFileSync(join(outDir, "records", "t1-ts-shout.json"), "utf8"));
    expect(record.events.filter((e: { kind: string }) => e.kind === "task_question_answered")).toHaveLength(2);
    expect(lines.filter((l) => l.includes("task question answered with option 0"))).toHaveLength(2);
  }, 240000);

  it("a job waiting for a task question with no scripted answer is a driver failure at once, and the rest are not run", async () => {
    const dir = join(base, "specs-no-choice");
    mkdirSync(dir);
    writeFileSync(join(dir, "a.json"), JSON.stringify({ ...spec, job: "a-no-choice" }));
    writeFileSync(join(dir, "b.json"), JSON.stringify({ ...spec, job: "b-after", task_question_choice: 0 }));
    // three failed attempts, a skipped split, a fixed-options question; the driver has no answer for it
    replies.push(questions, shout, steps, plan, finish, finish, typeErr, finish, finish, finish, "{}", "{}", "{}", "{}");
    const outDir = join(base, "out-no-choice");
    const started = Date.now();
    const results = await runAll({ baseUrl: tightUrl, token: "t", jobsDir: dir, outDir, pollMs: 50, jobLimitMs: 10 * 60 * 1000, log: () => {} });
    expect(Date.now() - started).toBeLessThan(120_000);
    expect(results).toHaveLength(2);
    expect(results[0]!.error).toContain("driver failure");
    expect(results[0]!.error).toContain("task question");
    expect(results[0]!.error).toContain("no scripted answer");
    expect(results[0]!.timed_out).toBe(false);
    expect(results[0]!.waiting_for).toBe("task_question");
    expect(results[0]!.met_expectation).toBe(false);
    expect(results[1]!.final_state).toBe("not_run");
    expect(results[1]!.error).toContain("a-no-choice");
    expect(results[1]!.error).toContain("queue");
    expect(results[1]!.job_id).toBeNull();
    expect(results[1]!.met_expectation).toBe(false);
    const json = JSON.parse(readFileSync(join(outDir, "results.json"), "utf8"));
    expect(json.jobs).toHaveLength(2);
  }, 240000);

  // FR84: the scripted model asks to replace the library step the approved scenario uses (same reply shape as jobsLibraryStepRequest.test.ts).
  const replaceStep = JSON.stringify({
    replace_library_step: {
      step: "When I greet them",
      reason: "the shouting Then cannot read what this When sets",
      code: 'When("I greet them", () => {\n  greeting = greet(name).trim();\n});',
    },
  });

  async function runLibraryStepJob(name: string, decision: "allow" | "refuse" | undefined) {
    const dir = join(base, `specs-${name}`);
    mkdirSync(dir);
    const s: JobSpec = { ...spec, job: name, task_question_choice: 0, ...(decision ? { library_step_decision: decision } : {}) };
    writeFileSync(join(dir, "t.json"), JSON.stringify(s));
    replies.length = 0;
    replies.push(questions, shout, replaceStep, steps, plan, fix, finish);
    const outDir = join(base, `out-${name}`);
    const lines: string[] = [];
    const results = await runAll({ baseUrl, token: "t", jobsDir: dir, outDir, pollMs: 50, jobLimitMs: 120_000, log: (l) => lines.push(l) });
    const record = JSON.parse(readFileSync(join(outDir, "records", `${name}.json`), "utf8"));
    return { result: results[0]!, record, lines };
  }

  it("answers a library-step replacement request with the spec's allow, and the job is not a driver failure", async () => {
    const { result, record, lines } = await runLibraryStepJob("lib-allow", "allow");
    expect(record.library_step_requests[0].decision.kind).toBe("allow");
    expect(lines.filter((l) => l.includes("library-step request 1")).some((l) => l.endsWith(": allow"))).toBe(true);
    expect(result.error).toBeNull();
    expect(result.error ?? "").not.toContain("library_step");
  }, 240000);

  it("answers a library-step replacement request with the spec's refuse", async () => {
    const { record, lines } = await runLibraryStepJob("lib-refuse", "refuse");
    expect(record.library_step_requests[0].decision.kind).toBe("refuse");
    expect(lines.filter((l) => l.includes("library-step request 1")).some((l) => l.endsWith(": refuse"))).toBe(true);
  }, 240000);

  it("refuses a library-step replacement request when the spec states no library_step_decision", async () => {
    const { record, lines } = await runLibraryStepJob("lib-absent", undefined);
    expect(record.library_step_requests[0].decision.kind).toBe("refuse");
    expect(lines.filter((l) => l.includes("library-step request 1")).some((l) => l.endsWith(": refuse"))).toBe(true);
  }, 240000);

  it("the job 02 spec in the real jobs directory allows a library-step replacement, and loads alone with only", () => {
    const specs = loadSpecs(join(import.meta.dir, "..", "..", ".harness", "evidence", "M51", "jobs"), "02-ts-greet-title");
    expect(specs).toHaveLength(1);
    expect(specs[0]!.job).toBe("02-ts-greet-title");
    expect(specs[0]!.library_step_decision).toBe("allow");
  });

  it("only runs the named job alone through runAll", async () => {
    const dir = join(base, "specs-only");
    mkdirSync(dir);
    writeFileSync(join(dir, "a.json"), JSON.stringify({ ...spec, job: "a-only-skipped" }));
    writeFileSync(join(dir, "b.json"), JSON.stringify({ ...spec, job: "b-only-run" }));
    // a wrong token fails the one job at once, so this checks which job was attempted without a model run
    const results = await runAll({ baseUrl, token: "wrong", jobsDir: dir, outDir: join(base, "out-only"), only: "b-only-run", pollMs: 50, log: () => {} });
    expect(results.map((r) => r.job)).toEqual(["b-only-run"]);
    expect(results[0]!.error).toContain("401");
  });

  it("records a failure for a job (here a refused token) and moves on without throwing", async () => {
    const outDir = join(base, "out-bad");
    const results = await runAll({ baseUrl, token: "wrong", jobsDir: specsDir, outDir, pollMs: 50, log: () => {} });
    expect(results[0]!.final_state).toBe("error");
    expect(results[0]!.error).toContain("401");
    expect(passRate(results)).toEqual({ possible: 1, ready: 0, rate: 0 });
  });

  it("never calls the sign-off, send-back, throw-away or delete routes", () => {
    const src = readFileSync(join(import.meta.dir, "m51-live-jobs.ts"), "utf8");
    expect(src).not.toMatch(/sign-off\/approve|send-back|throw-away|"DELETE"|\/stop|\/resume|\/cancel/);
  });
});

// AC75: a job still live at the driver's limit ends the try at once (fake server, no live Mac).
import * as driverModule from "./m51-live-jobs";

describe("a job still live at the driver's limit", () => {
  const LIVE_REASON = "job still live at the driver's limit";
  function startFake() {
    const counts: Record<string, number> = {};
    const fake = Bun.serve({
      port: 0,
      fetch(req) {
        const path = new URL(req.url).pathname;
        const key = `${req.method} ${path.replace(/\/v1\/jobs\/[^/]+/, "/v1/jobs/{id}")}`;
        counts[key] = (counts[key] ?? 0) + 1;
        if (key === "GET /v1/projects") {
          return Response.json({ projects: [{ name: "m51-ts", state: "ready" }, { name: "m51-py", state: "ready" }] });
        }
        if (key === "POST /v1/jobs") return Response.json({ id: "fake-job-1", state: "working" }, { status: 201 });
        if (key === "GET /v1/jobs/{id}") return Response.json({ id: "fake-job-1", state: "working", stage: "planning", waiting_for: null, model_calls: [] });
        return new Response("nope", { status: 404 });
      },
    });
    return { fake, counts };
  }
  function makeSpecs(name: string) {
    const dir = join(base, `${name}-specs`);
    mkdirSync(dir);
    writeFileSync(join(dir, "a-first.json"), JSON.stringify({ ...spec, job: "a-first" }));
    writeFileSync(join(dir, "b-second.json"), JSON.stringify({ ...spec, job: "b-second" }));
    return dir;
  }

  it("through the real CLI: asks for no second job, records the try failed, writes results and exits 1 promptly", async () => {
    const { fake, counts } = startFake();
    try {
      const jobsDir = makeSpecs("cli");
      const outDir = join(base, "cli-out");
      const t0 = Date.now();
      const proc = Bun.spawn(
        ["bun", "run", "scripts/m51-live-jobs.ts", "--base-url", `http://127.0.0.1:${fake.port}`, "--token", "t", "--jobs-dir", jobsDir, "--out-dir", outDir, "--poll-ms", "20", "--job-limit-ms", "300"],
        { cwd: join(import.meta.dir, ".."), stdout: "pipe", stderr: "pipe" }
      );
      const code = await proc.exited;
      const elapsed = Date.now() - t0;
      expect(code).toBe(1);
      expect(counts["POST /v1/jobs"]).toBe(1);
      const results = JSON.parse(readFileSync(join(outDir, "results.json"), "utf8"));
      expect(results.try_failed).toEqual({ job: "a-first", job_id: "fake-job-1", state: "working", reason: LIVE_REASON });
      expect(results.jobs).toHaveLength(1);
      expect(results.jobs[0].timed_out).toBe(true);
      expect(results.jobs[0].error).toBe(LIVE_REASON);
      const md = readFileSync(join(outDir, "results.md"), "utf8");
      expect(md).toContain(LIVE_REASON);
      expect(md).toContain("fake-job-1");
      expect(readdirSync(join(outDir, "records"))).toContain("a-first.json");
      expect(elapsed).toBeLessThan(5000 + 300);
    } finally {
      fake.stop(true);
    }
  });

  it("in process: runAllWithOutcome reports the same, and runAll still returns the results list", async () => {
    const { fake, counts } = startFake();
    try {
      const jobsDir = makeSpecs("inproc");
      const outDir = join(base, "inproc-out");
      const out = await driverModule.runAllWithOutcome({ baseUrl: `http://127.0.0.1:${fake.port}`, token: "t", jobsDir, outDir, pollMs: 20, jobLimitMs: 300, log: () => {} });
      expect(counts["POST /v1/jobs"]).toBe(1);
      expect(out.tryFailed).toEqual({ job: "a-first", job_id: "fake-job-1", state: "working", reason: driverModule.LIVE_AT_LIMIT_REASON });
      expect(out.results).toHaveLength(1);
      const outDir2 = join(base, "inproc-out2");
      const list = await runAll({ baseUrl: `http://127.0.0.1:${fake.port}`, token: "t", jobsDir, outDir: outDir2, pollMs: 20, jobLimitMs: 300, log: () => {} });
      expect(Array.isArray(list)).toBe(true);
      expect(list).toHaveLength(1);
    } finally {
      fake.stop(true);
    }
  });
});

// M51zzx: the driver answers a flagged proposal (FR78(A) review_objection) as a careful owner would (fake server).
describe("a flagged proposal shown for approval", () => {
  const flagged = (scenario: string, reason: string) => ({
    plain_text: { steps: [{ text: 'Given a greeting for "Ada"' }] },
    review_objection: { reasons: [{ scenario, reason }] },
  });
  const plain = { plain_text: { steps: [{ text: 'Given a greeting for "Ada"' }] } };

  function startFake(proposals: any[]) {
    const rejects: any[] = [];
    const approves: any[] = [];
    const fake = Bun.serve({
      port: 0,
      async fetch(req) {
        const path = new URL(req.url).pathname;
        const key = `${req.method} ${path.replace(/\/v1\/jobs\/[^/]+/, "/v1/jobs/{id}")}`;
        if (key === "GET /v1/projects") return Response.json({ projects: [{ name: "m51-ts", state: "ready" }, { name: "m51-py", state: "ready" }] });
        if (key === "POST /v1/jobs") return Response.json({ id: "fake-job-1", state: "working" }, { status: 201 });
        if (key === "POST /v1/jobs/{id}/reject") {
          rejects.push(await req.json());
          return Response.json({ ok: true });
        }
        if (key === "POST /v1/jobs/{id}/approve") {
          approves.push(true);
          return Response.json({ ok: true });
        }
        if (key === "GET /v1/jobs/{id}") {
          if (approves.length > 0) return Response.json({ id: "fake-job-1", state: "ready_for_sign_off", waiting_for: null, model_calls: [] });
          const shown = proposals.slice(0, rejects.length + 1);
          return Response.json({ id: "fake-job-1", state: "waiting_for_you", waiting_for: "approval", proposals: shown, model_calls: [] });
        }
        return new Response("nope", { status: 404 });
      },
    });
    return { fake, rejects, approves };
  }

  async function drive(name: string, proposals: any[]) {
    const { fake, rejects, approves } = startFake(proposals);
    try {
      const jobsDir = join(base, `${name}-specs`);
      mkdirSync(jobsDir);
      writeFileSync(join(jobsDir, "a.json"), JSON.stringify({ ...spec, job: "a" }));
      const logs: string[] = [];
      const results = await runAll({ baseUrl: `http://127.0.0.1:${fake.port}`, token: "t", jobsDir, outDir: join(base, `${name}-out`), pollMs: 10, jobLimitMs: 5000, log: (l) => logs.push(l) });
      return { results, rejects, approves, logs };
    } finally {
      fake.stop(true);
    }
  }

  it("M51zzx-AC1: rejects it once with each reason and its scenario name as the note, then approves the next proposal", async () => {
    const out = await drive("flag-a", [flagged("Greets Ada", "the expected text is missing"), plain]);
    expect(out.rejects).toHaveLength(1);
    expect(out.rejects[0].note).toContain("Greets Ada");
    expect(out.rejects[0].note).toContain("the expected text is missing");
    expect(out.approves).toHaveLength(1);
    expect(out.results[0]!.final_state).toBe("ready_for_sign_off");
    expect(out.logs.some((l) => l.includes("sent back the flagged proposal"))).toBe(true);
  });

  it("M51zzx-AC2: a second flagged proposal for the same job is approved (one rejection per job)", async () => {
    const out = await drive("flag-b", [flagged("Greets Ada", "first reason"), flagged("Greets Bob", "second reason")]);
    expect(out.rejects).toHaveLength(1);
    expect(out.rejects[0].note).toContain("first reason");
    expect(out.approves).toHaveLength(1);
    expect(out.results[0]!.final_state).toBe("ready_for_sign_off");
  });

  it("M51zzx-AC2: a proposal with no review_objection is approved with no reject call", async () => {
    const out = await drive("flag-c", [plain]);
    expect(out.rejects).toHaveLength(0);
    expect(out.approves).toHaveLength(1);
    expect(out.results[0]!.final_state).toBe("ready_for_sign_off");
  });
});
