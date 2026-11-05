import { describe, it, expect, afterAll } from "bun:test";
import { createHash } from "crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * FR84 / AC54 / M51zl: after the owner allows a library-step replacement it is KEPT in the library file in place of the old
 * definition, and is checked as new code (FR79 lint and typecheck, FR78 (B) review, FR67 Then-assertion lint). A library
 * step file may not change in any other way. The step-definition review is on here, so each passing attempt scripts a verdict.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-lsrk-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(JSON.parse(JSON.stringify(request)));
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, jobsDir, worktreesDir } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitFor(id: string, state: string, waitingFor?: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (job.state === state && (waitingFor === undefined || job.waiting_for === waitingFor)) return job;
    // A job that has stopped on its own (stuck) will never reach the wanted state: fail now instead of polling to the deadline.
    if (job.state === "stuck") throw new Error(`job stopped ${job.state}/${job.waiting_for}, wanted ${state}/${waitingFor}: ${JSON.stringify(job.events.slice(-3))}`);
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.waiting_for}, wanted ${state}/${waitingFor}`);
    await Bun.sleep(50);
  }
}

/** A frozen job goes straight on to planning (unscripted replies are "{}", so it ends stuck at the plan): wait for that. */
async function waitForFrozen(id: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    const frozen = job.events.some((e: any) => e.kind === "checks_frozen");
    if (frozen && job.state === "stuck") return job;
    if (job.state === "stuck") throw new Error(`job stuck before the checks were frozen: ${JSON.stringify(job.events)}`);
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted frozen checks`);
    await Bun.sleep(50);
  }
}

const shout = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] as string[] }],
      then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }],
    },
  ],
});
const LIB = "features/steps/greet.steps.ts";
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const THEN = `Then("the greeting shouts {string}", (expected: string) => {\n  assert.equal("nothing yet", expected);\n});\n`;
const filesReply = (content: string) => JSON.stringify({ files: [{ path: "features/steps/shout.steps.ts", content }] });
const good = filesReply(HEAD + THEN);
const redefinesToo = filesReply(`import assert from "node:assert/strict";\nimport { Then, When } from "@cucumber/cucumber";\nWhen("I greet them", () => {\n  void 0;\n});\n${THEN}`);
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
// Keeps the project's existing "I greet them" scenario (features/greet.feature) passing, as FR84 requires at the red gate.
const NEW_CODE = 'When("I greet them", () => {\n  greeting = greet(name).trim();\n});';
// Breaks that existing scenario: it expects "Hello, Ada!".
const BREAKING_CODE = 'When("I greet them", () => {\n  greeting = greet(name).toUpperCase();\n});';
const replaceWith = (code: string) =>
  JSON.stringify({ replace_library_step: { step: "When I greet them", reason: "the shouting Then cannot read what this When sets", code } });

let folder = "";
const gitIn = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd });

/** FR131: the job is recorded as already sent back once for untestable checks, so its first exhaustion of the 4 attempts makes it stuck. */
function alreadySentBackOnce(id: string): void {
  const file = join(jobsDir, `${id}.json`);
  const stored = JSON.parse(readFileSync(file, "utf-8"));
  stored.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  writeFileSync(file, JSON.stringify(stored));
}
async function approved(stepReplies: string[]): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitFor(job.id, "waiting_for_you");
  alreadySentBackOnce(job.id);
  replies.push(...stepReplies);
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
async function allowed(stepReplies: string[]): Promise<string> {
  const id = await approved(stepReplies);
  await waitFor(id, "waiting_for_you", "library_step");
  expect((await post(`/v1/jobs/${id}/library-step/allow`)).status).toBe(200);
  return id;
}
const textOf = (r: any) => r.messages.map((m: any) => m.content).join("\n");
const eventsOf = (job: any, kind: string) => job.events.filter((e: any) => e.kind === kind);
const reviewRequests = (from: number) => requests.slice(from).filter((r) => r.format?.properties?.verdict !== undefined);
const countOf = (text: string, needle: string) => text.split(needle).length - 1;

describe("M51zl allowed library-step replacement is kept", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    folder = (await createProject(configFile, { name: "demo", language: "typescript" })).folder;
    expect(gitIn(folder, "status").exitCode).toBe(0);
  }, 240000);

  it("M51zl-AC1 (kept): the library file holds the replacement and not the old code; a redefinition in the files reply is removed so one definition remains; the review sees it as new code; checks pass", async () => {
    const from = requests.length;
    const id = await allowed([replaceWith(NEW_CODE), redefinesToo, pass]);
    const job = await waitForFrozen(id);
    const lib = readFileSync(join(job.worktree.path, LIB), "utf8");
    expect(lib).toContain(NEW_CODE);
    expect(lib).not.toContain("greeting = greet(name);\n");
    expect(countOf(lib, 'When("I greet them"')).toBe(1);
    const mine = readFileSync(join(job.worktree.path, "features/steps/shout.steps.ts"), "utf8");
    expect(mine).not.toContain("I greet them");
    expect(eventsOf(job, "library_step_replaced").map((e: any) => e.detail)).toEqual([`When I greet them in ${LIB}`]);
    expect(eventsOf(job, "step_definitions_redefinitions_removed")).toHaveLength(1);
    expect(eventsOf(job, "step_file_checks").map((e: any) => e.detail.split("\n")[0])).toEqual([expect.stringContaining("attempt 1: passed")]);
    expect(eventsOf(job, "red_gate").map((e: any) => e.detail)).toEqual(["attempt 1: passed"]);
    // the allow message names the replacement
    const writerAfter = requests.slice(from).filter((r) => r.format?.properties?.files !== undefined);
    expect(textOf(writerAfter[1])).toContain("Its replacement is now in features/steps/greet.steps.ts in place of the old definition; do not define that step again in your files. Reply with your step files.");
    // the frozen checks hold the replaced library file
    const locked = job.frozen_checks.files.find((f: any) => f.path === LIB);
    expect(locked).toBeDefined();
    // M51zl-AC1 FR78 (B): the review request carries the replacement as new code
    const reviews = reviewRequests(from);
    expect(reviews).toHaveLength(1);
    const asked = textOf(reviews[0]);
    expect(asked).toContain(`The approved replacement of a library step, under review as new code (it replaces the library definition of "I greet them" in ${LIB}):\n${NEW_CODE}`);
    expect(asked).toContain("The new step definitions to review");
  }, 240000);

  it("M51zl-AC2: a replacement that breaks an existing scenario using the step fails the red gate naming that scenario", async () => {
    const id = await allowed([replaceWith(BREAKING_CODE), good, pass]);
    const job = await waitFor(id, "stuck");
    const gate = eventsOf(job, "red_gate").map((e: any) => e.detail);
    expect(gate[0]).toContain("attempt 1: failed");
    expect(gate[0]).toContain("existing_scenario_failed");
    expect(gate[0]).toContain('Existing scenario "Greeting someone by name" (features/greet.feature)');
    expect(job.stuck.steps_tried[0]).toContain("attempt 1: red gate failed");
    expect(eventsOf(job, "checks_frozen")).toHaveLength(0);
  }, 240000);

  it("M51zl-AC2: a replacement that keeps the existing scenario passing freezes, and the frozen checks hold the replaced library file with its sha256", async () => {
    const id = await allowed([replaceWith(NEW_CODE), good, pass]);
    const job = await waitForFrozen(id);
    expect(eventsOf(job, "red_gate").map((e: any) => e.detail)).toEqual(["attempt 1: passed"]);
    const onDisk = readFileSync(join(job.worktree.path, LIB));
    const locked = job.frozen_checks.files.find((f: any) => f.path === LIB);
    expect(locked?.sha256).toBe(createHash("sha256").update(onDisk).digest("hex"));
    expect(onDisk.toString()).toContain(NEW_CODE);
    expect(job.frozen_checks.files.some((f: any) => f.path === "features/greet.feature")).toBe(true);
  }, 240000);

  it("M51zl-AC1 (FR79): a replacement with a type error fails the attempt as a step-file check naming the library file", async () => {
    const bad = 'When("I greet them", () => {\n  greeting = 42;\n});';
    const id = await allowed([replaceWith(bad), good]);
    const job = await waitFor(id, "stuck");
    const checks = eventsOf(job, "step_file_checks").map((e: any) => e.detail);
    expect(checks[0]).toContain("attempt 1: failed (typecheck)");
    expect(checks[0]).toContain(LIB);
    expect(job.stuck.steps_tried[0]).toContain("attempt 1: typecheck failed");
    expect(eventsOf(job, "red_gate").some((e: any) => e.detail.startsWith("attempt 1"))).toBe(false);
    // the replacement survives the failed attempt: it is not restored between attempts
    expect(readFileSync(join(job.worktree.path, LIB), "utf8")).toContain("greeting = 42;");
  }, 240000);

  it("M51zl-AC1 (Then lint): a replacement Then step without an assertion fails the attempt as a red-gate failure naming the library file", async () => {
    const code = 'Then("the greeting is {string}", (_expected: string) => {\n  void 0;\n});';
    const withLibraryThen = JSON.stringify({
      feature: "Greeting",
      scenarios: [
        {
          name: "Shout at Ann",
          given: [{ phrase: "the name {string}", args: ["Ann"] }],
          when: [{ phrase: "I greet them", args: [] as string[] }],
          then: [{ phrase: "the greeting is {string}", args: ["Hello, Ann!"] }, { new_step: 'the greeting shouts "HELLO, ANN!"' }],
        },
      ],
    });
    replies.length = 0;
    replies.push(JSON.stringify({ questions: [] }), withLibraryThen);
    const created = (await (await post("/v1/jobs", { project: "demo", request: "greet people" })).json()) as any;
    await waitFor(created.id, "waiting_for_you");
    alreadySentBackOnce(created.id);
    replies.push(
      JSON.stringify({ replace_library_step: { step: 'Then the greeting is "Hello, Ann!"', reason: "weaken it", code } }),
      filesReply(HEAD + THEN),
      pass
    );
    expect((await post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);
    await waitFor(created.id, "waiting_for_you", "library_step");
    expect((await post(`/v1/jobs/${created.id}/library-step/allow`)).status).toBe(200);
    const job = await waitFor(created.id, "stuck");
    const gate = eventsOf(job, "red_gate").map((e: any) => e.detail);
    expect(gate[0]).toContain("attempt 1: failed");
    expect(gate[0]).toContain("has no assertion");
    expect(gate[0]).toContain(LIB);
    expect(job.stuck.steps_tried[0]).toContain("attempt 1: red gate failed");
  }, 240000);

  it("M51zl-AC3 (step-definition stage): a files reply naming an existing library step file is rejected as a frozen library step file", async () => {
    const rewrite = JSON.stringify({ files: [{ path: LIB, content: "// rewritten\n" }] });
    const id = await approved([rewrite, good, pass]);
    const job = await waitForFrozen(id);
    const rejected = eventsOf(job, "step_definitions_rejected");
    expect(rejected[0].detail).toContain("already exists");
    expect(rejected[0].detail).toContain("frozen library step file; to replace a library step, ask with replace_library_step.");
    expect(readFileSync(join(job.worktree.path, LIB), "utf8")).not.toContain("rewritten");
  }, 240000);

  it("M51zl: without any replacement request, no replacement is applied and the review request has no replacement part", async () => {
    const from = requests.length;
    const id = await approved([good, pass]);
    const job = await waitForFrozen(id);
    expect(eventsOf(job, "library_step_replaced")).toHaveLength(0);
    expect(readFileSync(join(job.worktree.path, LIB), "utf8")).toContain("greeting = greet(name);");
    expect(textOf(reviewRequests(from)[0])).not.toContain("under review as new code");
  }, 240000);
});
