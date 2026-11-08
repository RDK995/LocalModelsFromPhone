import { describe, it, expect, afterAll } from "bun:test";
import { createHash } from "crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { LITERAL_SLASH_HINT, STEP_OUTLINES_INTRO } from "../jobs/stepDefinitions";

const base = mkdtempSync(join(tmpdir(), "jobs-rg-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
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
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitFor(id: string, state: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (job.state === state) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${state}`);
    await Bun.sleep(50);
  }
}

/**
 * M40a: a frozen job goes straight on to planning (unscripted replies are "{}", so it ends stuck at the plan).
 * Wait for the checks_frozen event and for that to settle, so it cannot take the next test's scripted replies.
 */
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

const library = (when: string) => ({ phrase: when, args: [] as string[] });
const shout = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [library("I greet them")],
      then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }],
    },
  ],
});
const brokenGiven = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Broken setup",
      given: [{ new_step: "the shout machine is plugged in" }],
      when: [library("I greet them")],
      then: [{ phrase: "the greeting is {string}", args: ["Hello, !"] }],
    },
  ],
});

const HEAD = 'import assert from "node:assert/strict";\nimport { Given, Then } from "@cucumber/cucumber";\n';
const reply = (path: string, content: string) => JSON.stringify({ files: [{ path, content }] });
const good = reply(
  "features/steps/shout.steps.ts",
  `${HEAD}Then("the greeting shouts {string}", (expected: string) => {\n  assert.equal("nothing yet", expected);\n});\n`
);
const leavesUndefined = reply(
  "features/steps/other.steps.ts",
  `${HEAD}Then("something unrelated", () => {\n  assert.ok(true);\n});\n`
);
// Parentheses in a pattern are not modelled by the step matching check, so it stays silent and the red gate reports "undefined".
const reachesGateUndefined = reply(
  "features/steps/other.steps.ts",
  `${HEAD}Then("something (unrelated)", () => {\n  assert.ok(true);\n});\n`
);
const reachesGateUndefinedSlash = reply(
  "features/steps/other.steps.ts",
  `${HEAD}Then("something (unrelated)", () => {\n  assert.ok(true);\n});\nThen("an a/b thing", () => {\n  assert.ok(true);\n});\n`
);
const pending = reply(
  "features/steps/shout.steps.ts",
  `${HEAD}Then("the greeting shouts {string}", (_expected: string) => {\n  assert.ok(true);\n  return "pending";\n});\n`
);
const noAssertion = reply(
  "features/steps/shout.steps.ts",
  `${HEAD}Then("the greeting shouts {string}", (_expected: string) => {});\n`
);
const wontCompile = reply(
  "features/steps/shout.steps.ts",
  `${HEAD}const broken: number = "not a number";\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(broken, expected);\n});\n`
);
const throwingGiven = reply(
  "features/steps/machine.steps.ts",
  `${HEAD}Given("the shout machine is plugged in", () => {\n  throw new Error("no power");\n});\n`
);
const outside = reply("src/greet.ts", "export const greet = () => 'hacked';\n");
const rewrite = reply("features/steps/greet.steps.ts", "// rewritten\n");

// M63zr (FR140): a new When line holding a quoted path with a slash.
const readFiles = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout after reading the files",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ new_step: 'I read the files index.html, vite.config.ts, and "src/main.tsx"' }],
      then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }],
    },
  ],
});
const HEAD_WHEN = 'import assert from "node:assert/strict";\nimport { Then, When } from "@cucumber/cucumber";\n';
const SHOUT_THEN = `Then("the greeting shouts {string}", (expected: string) => {\n  assert.equal("nothing yet", expected);\n});\n`;
const slashCopied = reply(
  "features/steps/read.steps.ts",
  `${HEAD_WHEN}When("I read the files index.html, vite.config.ts, and \\"src/main.tsx\\"", () => {});\n${SHOUT_THEN}`
);
const slashFixed = reply(
  "features/steps/read.steps.ts",
  `${HEAD_WHEN}When("I read the files index.html, vite.config.ts, and {string}", (_path: string) => {});\n${SHOUT_THEN}`
);

// M63zz (FR146): two new lines, each holding a quoted path with a slash.
const readTwoFiles = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout after reading two files",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ new_step: 'I read the file "src/a/one.ts"' }],
      then: [{ new_step: 'the file "src/b/two.ts" is shown' }],
    },
  ],
});
const twoSlashCopied = reply(
  "features/steps/read2.steps.ts",
  `${HEAD_WHEN}When("I read the file \\"src/a/one.ts\\"", () => {});\nThen("the file \\"src/b/two.ts\\" is shown", () => {\n  assert.ok(true);\n});\n`
);
const twoSlashFixed = reply(
  "features/steps/read2.steps.ts",
  `${HEAD_WHEN}When("I read the file {string}", (_path: string) => {});\nThen("the file {string} is shown", (p: string) => {\n  assert.equal("nothing yet", p);\n});\n`
);

// M63zzf (FR152): an And step that is new, defined with And( by the model.
const shoutAnd = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout loudly at Ann",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [library("I greet them")],
      then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }, { new_step: "the greeting is loud" }],
    },
  ],
});
const HEAD_AND = 'import assert from "node:assert/strict";\nimport { And, Then } from "@cucumber/cucumber";\n';
const andReply = reply(
  "features/steps/loud.steps.ts",
  `${HEAD_AND}${SHOUT_THEN}And("the greeting is loud", () => {\n  assert.equal("quiet", "loud");\n});\n`
);

// M63zzh (FR154): a new Given step; the reply has the named assert import and omits Given from the Cucumber import.
const loudGiven = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout with the speaker on",
      given: [{ new_step: "the loudspeaker is on" }],
      when: [library("I greet them")],
      then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }],
    },
  ],
});
const importsReply = reply(
  "features/steps/speaker.steps.ts",
  `import { assert } from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\nGiven("the loudspeaker is on", () => {});\n${SHOUT_THEN}`
);

// M51c: the example the step-definition request shows for the TypeScript kit, copied verbatim.
const FAREWELL_STEPS = `import assert from "node:assert/strict";
import { Before, Then, When } from "@cucumber/cucumber";

let result: unknown;

Before(() => {
  result = undefined; // every scenario starts with nothing kept
});

When("I say farewell to {string}", async (name: string) => {
  const modulePath: string = "../../src/farewell.ts";
  try {
    const mod = await import(modulePath);
    result = mod.farewell(name);
  } catch (error) {
    result = error; // only the new code's error is kept for the Then step
  }
});

Then("the farewell is {string}", (expected: string) => {
  assert.equal(result, expected);
});
`;
const farewell = JSON.stringify({
  feature: "Farewell",
  scenarios: [
    {
      name: "Say goodbye to Ann",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ new_step: 'I say farewell to "Ann"' }],
      then: [{ new_step: 'the farewell is "Goodbye, Ann!"' }],
    },
  ],
});

let folder = "";
const gitIn = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", ...args], { cwd });
  return new TextDecoder().decode(r.stdout) + new TextDecoder().decode(r.stderr);
};
const sha = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");

/** FR131: these tests are about the stuck record, so the job is recorded as already sent back once for untestable checks; its first exhaustion of the 4 step-definition attempts makes it stuck. */
function alreadySentBackOnce(id: string): void {
  const file = join(base, "jobs", `${id}.json`);
  const stored = JSON.parse(readFileSync(file, "utf-8"));
  stored.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  writeFileSync(file, JSON.stringify(stored));
}

/** Create a job, get its proposal approved, and script the step-definition replies. Returns the job id and the request index where step definitions begin. */
async function approved(proposal: string, stepReplies: string[]): Promise<{ id: string; from: number }> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposal);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitFor(job.id, "waiting_for_you");
  replies.push(...stepReplies);
  const from = requests.length;
  alreadySentBackOnce(job.id);
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return { id: job.id, from };
}
const gateEvents = (job: any): string => job.events.filter((e: any) => e.kind === "red_gate").map((e: any) => e.detail).join("\n");

describe("step definitions and the red gate", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    folder = (await createProject(configFile, { name: "demo", language: "typescript" })).folder;
  }, 240000);

  it("M39-AC2/AC4: a new Then with a false assertion passes the gate; the checks are frozen with hashes", async () => {
    const { id } = await approved(shout, [good]);
    const job = await waitForFrozen(id);
    const wt = job.worktree.path;
    expect(readFileSync(join(wt, `features/job-${id}.feature`), "utf-8")).toBe(job.approved_scenarios.feature);
    expect(job.model_calls.filter((c: any) => c.step === "step_definitions").at(-1)).toMatchObject({ outcome: "ok" });
    expect(job.events.map((e: any) => e.kind)).toContain("checks_frozen");
    expect(job.frozen_checks.files.map((f: any) => f.path)).toEqual(
      [`features/job-${id}.feature`, "features/greet.feature", "features/steps/greet.steps.ts", "features/steps/shout.steps.ts"].sort()
    );
    for (const f of job.frozen_checks.files) expect(f.sha256).toBe(sha(join(wt, f.path)));
    const onDisk = JSON.parse(readFileSync(join(jobsDir, `${id}.json`), "utf-8"));
    expect(onDisk.frozen_checks).toEqual(job.frozen_checks);
    // the only commit on top of the base commit is the frozen-checks commit (no task has passed)
    expect(gitIn(wt, "rev-parse", "HEAD").trim()).toBe(job.frozen_checks.commit);
    expect(gitIn(wt, "rev-parse", "HEAD~1").trim()).toBe(job.worktree.base_commit);
  }, 240000);

  it("a retry succeeds: the second request carries the first attempt's gate failure", async () => {
    const { id, from } = await approved(shout, [reachesGateUndefined, good]);
    const job = await waitForFrozen(id);
    expect(gateEvents(job)).toContain("undefined");
    // the frozen job moves on to planning; only the step-definition requests (answering a `files` schema) are counted here
    const stepRequests = requests.slice(from).filter((r) => r.format?.properties?.files);
    expect(stepRequests.length).toBe(2);
    // M51f-AC3: user (original request), assistant (the earlier reply, verbatim), user (the reason)
    expect(stepRequests[0].messages).toHaveLength(2);
    expect(stepRequests[1].messages).toHaveLength(4);
    expect(stepRequests[1].messages[1].content).toBe(stepRequests[0].messages[1].content);
    expect(stepRequests[1].messages[2]).toEqual({ role: "assistant", content: reachesGateUndefined });
    const second = stepRequests[1].messages[3].content as string;
    expect(stepRequests[1].messages[3].role).toBe("user");
    expect(second).toContain("Your previous attempt was rejected");
    expect(second).toContain("undefined");
    expect(second).toContain("the greeting shouts");
    expect(stepRequests[0].messages[1].content).not.toContain("Your previous attempt was rejected");
    expect(stepRequests[1].messages[1].content).not.toContain("Your previous attempt was rejected");
    // the failed attempt's file was removed
    expect(existsSync(join(job.worktree.path, "features/steps/other.steps.ts"))).toBe(false);
    expect(job.model_calls.filter((c: any) => c.step === "step_definitions").length).toBe(2);
  }, 240000);

  it("M51za-AC3: a new step no written definition matches is named to the writer before the red gate; the next attempt passes", async () => {
    const { id, from } = await approved(shout, [leavesUndefined, good]);
    const job = await waitForFrozen(id);
    expect(gateEvents(job)).not.toContain("attempt 1");
    expect(gateEvents(job)).toContain("attempt 2: passed");
    const checks = job.events.filter((e: any) => e.kind === "step_match_check");
    expect(checks.length).toBe(1);
    expect(checks[0].detail).toStartWith("attempt 1: failed");
    const stepRequests = requests.slice(from).filter((r) => r.format?.properties?.files);
    expect(stepRequests.length).toBe(2);
    const second = stepRequests[1].messages[3].content as string;
    expect(second).toContain('Then the greeting shouts "HELLO, ANN!"');
    expect(second).toContain("Then: something unrelated");
    expect(second).not.toContain("\\{");
    expect(existsSync(join(job.worktree.path, "features/steps/other.steps.ts"))).toBe(false);
    for (const f of job.frozen_checks.files) expect(readFileSync(join(job.worktree.path, f.path), "utf-8")).not.toMatch(/\\[{}]/);
  }, 240000);

  it("M51za-AC3: every reply unmatched ends stuck after exactly 4 step_definitions calls, as a red_gate failure, with no red gate run", async () => {
    const { id, from } = await approved(shout, [leavesUndefined, leavesUndefined, leavesUndefined, leavesUndefined]);
    const job = await waitFor(id, "stuck");
    expect(requests.slice(from).filter((r) => r.format?.properties?.files).length).toBe(4);
    expect(job.model_calls.filter((c: any) => c.step === "step_definitions").length).toBe(4);
    expect(job.events.filter((e: any) => e.kind === "step_match_check").length).toBe(4);
    expect(gateEvents(job)).toBe("");
    expect(job.stuck.failing_check).toBe("red_gate");
    expect(job.stuck.reason).toBe("The step definitions failed their checks 4 times; the last failure was the step matching check.");
    expect(job.stuck.steps_tried.length).toBe(4);
    expect(job.frozen_checks).toBeNull();
  }, 240000);

  it("M63zr-AC3: a definition copying the slash from the feature line is corrected to the outline on attempt 1, with repair events and no step-matching feedback", async () => {
    const { id, from } = await approved(readFiles, [slashCopied]);
    const job = await waitForFrozen(id);
    expect(job.events.filter((e: any) => e.kind === "step_match_check").length).toBe(0);
    const repairs: string[] = job.events.filter((e: any) => e.kind === "step_definitions_outline_repairs").map((e: any) => e.detail);
    const step = 'I read the files index.html, vite.config.ts, and "src/main.tsx"';
    expect(repairs.some((d) => d.includes("features/steps/read.steps.ts") && d.includes("copied_quotes") && d.includes(step))).toBe(true);
    expect(repairs.some((d) => d.includes("parameters") && d.includes(step))).toBe(true);
    expect(requests.slice(from).filter((r) => r.format?.properties?.files).length).toBe(1);
    expect(gateEvents(job)).toContain("attempt 1: passed");
  }, 240000);

  it("M63zz-AC2: two definitions that each copy a slash are both corrected to the outlines, each named in a repair event, with no step-matching feedback; the corrected Then passes its assertion so the red gate sends attempt 2", async () => {
    const { id, from } = await approved(readTwoFiles, [twoSlashCopied, twoSlashFixed]);
    const job = await waitForFrozen(id);
    expect(job.events.filter((e: any) => e.kind === "step_match_check").length).toBe(0);
    const repairs: string[] = job.events.filter((e: any) => e.kind === "step_definitions_outline_repairs").map((e: any) => e.detail);
    for (const l of ['I read the file "src/a/one.ts"', 'the file "src/b/two.ts" is shown']) {
      expect(repairs.some((d) => d.includes("features/steps/read2.steps.ts") && d.includes("copied_quotes") && d.includes(l))).toBe(true);
    }
    expect(requests.slice(from).filter((r) => r.format?.properties?.files).length).toBe(2);
    expect(gateEvents(job)).toContain("attempt 1: failed");
    expect(gateEvents(job)).toContain("attempt 2: passed");
  }, 240000);

  it("M63zz-AC3: an undefined step at the red gate is listed in the next attempt's feedback, with the slash hint when a definition holds a slash-only expression", async () => {
    const { id, from } = await approved(shout, [reachesGateUndefinedSlash, good]);
    const job = await waitForFrozen(id);
    expect(gateEvents(job)).toContain("undefined");
    const second = requests.slice(from).filter((r) => r.format?.properties?.files)[1].messages[3].content as string;
    expect(second).toContain("Unmatched feature steps");
    expect(second).toContain('the greeting shouts "HELLO, ANN!"');
    expect(second).toContain(LITERAL_SLASH_HINT);
    expect(gateEvents(job)).toContain("attempt 2: passed");
  }, 240000);

  it("M63zz-AC3: an undefined step at the red gate is listed in the next attempt's feedback without the slash hint when no definition has a slash", async () => {
    const { id, from } = await approved(shout, [reachesGateUndefined, good]);
    await waitForFrozen(id);
    const second = requests.slice(from).filter((r) => r.format?.properties?.files)[1].messages[3].content as string;
    expect(second).toContain("Unmatched feature steps");
    expect(second).toContain('the greeting shouts "HELLO, ANN!"');
    expect(second).not.toContain(LITERAL_SLASH_HINT);
  }, 240000);

  it("M63zr-AC3: a step-matching message for an unmatched step without a slash does not carry the FR140 (2) sentence", async () => {
    const { id, from } = await approved(shout, [leavesUndefined, good]);
    const job = await waitForFrozen(id);
    const checks = job.events.filter((e: any) => e.kind === "step_match_check");
    expect(checks.length).toBe(1);
    expect(checks[0].detail).not.toContain(LITERAL_SLASH_HINT);
    const second = requests.slice(from).filter((r) => r.format?.properties?.files)[1].messages[3].content as string;
    expect(second).toContain("Unmatched feature steps");
    expect(second).not.toContain(LITERAL_SLASH_HINT);
  }, 240000);

  it("M39-AC2/AC3: pending, no assertion and a compile error are each rejected; 4 failures in total make the job stuck, worktree and branch kept", async () => {
    // M51o: the compile error is caught by the typecheck before the red gate; the budget is 4 attempts in total.
    const { id } = await approved(shout, [pending, noAssertion, wontCompile, pending]);
    const job = await waitFor(id, "stuck");
    const events = gateEvents(job);
    expect(events).toContain("pending");
    expect(events).toContain("no_assertion");
    const fileChecks = job.events.filter((e: any) => e.kind === "step_file_checks").map((e: any) => e.detail).join("\n");
    expect(fileChecks).toContain("attempt 3: failed (typecheck)");
    expect(fileChecks).toContain("features/steps/shout.steps.ts");
    expect(events).not.toContain("attempt 3");
    expect(job.events.at(-1)).toMatchObject({ kind: "stuck" });
    expect(job.events.at(-1).detail).toContain("failed their checks 4 times");
    expect(job.stuck.reason).toBe("The step definitions failed their checks 4 times; the last failure was the red gate.");
    expect(job.stuck.failing_check).toBe("red_gate");
    expect(job.stuck.output).not.toBe("");
    expect(job.stuck.output).toContain("pending");
    expect(job.stuck.steps_tried.length).toBe(4);
    expect(job.stuck.steps_tried[0]).toContain("attempt 1: red gate failed - ");
    expect(job.stuck.steps_tried[2]).toContain("attempt 3: typecheck failed - ");
    expect(job.stuck.steps_tried[3]).toContain("attempt 4: red gate failed - ");
    expect(job.frozen_checks).toBeNull();
    expect(job.worktree.path).toBe(join(worktreesDir, id));
    expect(existsSync(job.worktree.path)).toBe(true);
    expect(gitIn(folder, "branch", "--list", `ken-code/${id}`)).toContain(`ken-code/${id}`);
    expect(existsSync(join(job.worktree.path, "features/steps/shout.steps.ts"))).toBe(false);
  }, 240000);

  it("M39-AC2/AC3: a throwing Given is rejected; writes outside features/steps/ or over existing step files are refused and change nothing", async () => {
    const { id } = await approved(brokenGiven, [throwingGiven, outside, rewrite, throwingGiven]);
    const job = await waitFor(id, "stuck");
    expect(gateEvents(job)).toContain("given_when_error");
    const invalid = job.model_calls.filter((c: any) => c.step === "step_definitions" && c.outcome === "invalid");
    expect(invalid.length).toBe(2);
    expect(invalid[0].detail).toContain("outside features/steps/");
    expect(invalid[1].detail).toContain("already exists");
    const wt = job.worktree.path;
    expect(readFileSync(join(wt, "src/greet.ts"), "utf-8")).toBe(readFileSync(join(folder, "src/greet.ts"), "utf-8"));
    expect(readFileSync(join(wt, "features/steps/greet.steps.ts"), "utf-8")).toBe(
      readFileSync(join(folder, "features/steps/greet.steps.ts"), "utf-8")
    );
    expect(existsSync(join(wt, "features/steps/machine.steps.ts"))).toBe(false);
    expect(existsSync(join(wt, "features/steps/greet.steps.ts"))).toBe(true);
    expect(job.worktree).not.toBeNull();
  }, 240000);

  it("M51a-AC2: a failed attempt's file never blocks the retry writing the same path; the job reaches planning", async () => {
    const failing = reply(
      "features/steps/farewell.steps.ts",
      `${HEAD}Then("the greeting shouts {string}", (_expected: string) => {});\n`
    );
    const fixed = reply(
      "features/steps/farewell.steps.ts",
      `${HEAD}Then("the greeting shouts {string}", (expected: string) => {\n  assert.equal("nothing yet", expected);\n});\n`
    );
    const { id, from } = await approved(shout, [failing, fixed]);
    const job = await waitForFrozen(id);
    expect(gateEvents(job)).toContain("attempt 1: failed");
    expect(gateEvents(job)).toContain("attempt 2: passed");
    expect(job.events.map((e: any) => e.kind)).not.toContain("step_definitions_rejected");
    expect(job.frozen_checks.files.map((f: any) => f.path)).toContain("features/steps/farewell.steps.ts");
    // the job went on to planning: this job's requests (from its approval on) are 2 step-definition requests, then a plan request
    const mine = requests.slice(from);
    const kinds = mine.map((r) => (r.format?.properties?.files ? "steps" : r.format?.properties?.tasks ? "plan" : "other"));
    expect(kinds.slice(0, 2)).toEqual(["steps", "steps"]);
    expect(kinds.slice(2)).toContain("plan");
    expect(job.model_calls.filter((c: any) => c.step === "plan").length).toBeGreaterThan(0);
    // the pre-job kit file was never removed or rewritten by the retry clean-up
    const wt = job.worktree.path;
    expect(existsSync(join(wt, "features/steps/greet.steps.ts"))).toBe(true);
    expect(readFileSync(join(wt, "features/steps/greet.steps.ts"), "utf-8")).toBe(
      readFileSync(join(folder, "features/steps/greet.steps.ts"), "utf-8")
    );
    expect(readFileSync(join(wt, "features/steps/farewell.steps.ts"), "utf-8")).toContain('assert.equal("nothing yet", expected)');
  }, 240000);

  it("M51a-AC2: a reply naming the same new path twice gets its own message, not 'already exists'", async () => {
    const twice = JSON.stringify({
      files: [
        { path: "features/steps/dup.steps.ts", content: "// one\n" },
        { path: "features/steps/dup.steps.ts", content: "// two\n" },
      ],
    });
    const { id } = await approved(shout, [twice, good]);
    const job = await waitForFrozen(id);
    const rejected = job.events.find((e: any) => e.kind === "step_definitions_rejected");
    expect(rejected.detail).toContain('names the file "features/steps/dup.steps.ts" more than once');
    expect(rejected.detail).not.toContain("already exists");
  }, 240000);

  it("M51a-AC3 (M51d-AC1): a reply that defines nothing but kit steps is rejected before the red gate; the explanation goes into the next request", async () => {
    const redefines = reply("features/steps/again.steps.ts", `${HEAD}When("I greet them", () => {});\n`);
    const { id, from } = await approved(shout, [redefines, good]);
    const job = await waitForFrozen(id);
    const rejected = job.events.filter((e: any) => e.kind === "step_definitions_rejected");
    expect(rejected.length).toBe(1);
    expect(rejected[0].detail).toContain('The step "I greet them" is already defined in features/steps/greet.steps.ts');
    expect(gateEvents(job)).not.toContain("attempt 1");
    expect(job.model_calls.filter((c: any) => c.step === "step_definitions")[0]).toMatchObject({ outcome: "invalid" });
    const stepRequests = requests.slice(from).filter((r) => r.format?.properties?.files);
    expect(stepRequests.length).toBe(2);
    // M51f-AC3: the earlier (rejected) reply goes back as an assistant message, then the reason as a user message
    expect(stepRequests[1].messages.map((m: any) => m.role)).toEqual(["system", "user", "assistant", "user"]);
    expect(stepRequests[1].messages[2].content).toBe(redefines);
    expect(stepRequests[1].messages[3].content).toContain("Your previous attempt was rejected");
    expect(stepRequests[1].messages[3].content).toContain('The step "I greet them" is already defined');
    expect(stepRequests[1].messages[1].content).not.toContain("Your previous attempt was rejected");
    expect(gateEvents(job)).toContain("attempt 2: passed");
  }, 240000);

  it("M51d-AC1: a redefinition of a kit step is removed from a reply that also defines a new step; the red gate passes on attempt 1", async () => {
    const mixed = reply(
      "features/steps/again.steps.ts",
      'import assert from "node:assert/strict";\nimport { Then, When } from "@cucumber/cucumber";\n\nWhen("I greet them", () => {\n  const x = (1 + 2);\n});\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal("nothing yet", expected);\n});\n'
    );
    const { id } = await approved(shout, [mixed]);
    const job = await waitForFrozen(id);
    expect(job.events.filter((e: any) => e.kind === "step_definitions_rejected").length).toBe(0);
    expect(gateEvents(job)).toContain("attempt 1: passed");
    const removed = job.events.filter((e: any) => e.kind === "step_definitions_redefinitions_removed");
    expect(removed.length).toBe(1);
    expect(removed[0].detail).toContain('"I greet them"');
    expect(removed[0].detail).toContain("features/steps/greet.steps.ts");
    expect(job.model_calls.filter((c: any) => c.step === "step_definitions")[0]).toMatchObject({ outcome: "ok" });
    const written = readFileSync(join(job.worktree.path, "features/steps/again.steps.ts"), "utf-8");
    expect(written).not.toContain("I greet them");
    expect(written).toContain("the greeting shouts");
    expect(written).toContain('import { Then } from "@cucumber/cucumber";');
    expect(job.frozen_checks.files.map((f: any) => f.path)).toContain("features/steps/again.steps.ts");
    expect(job.stage).toBe("planning");
  }, 240000);

  it("M51a-AC1: the step-definition request marks each step new or already defined and shows one step file as the pattern", async () => {
    const { id, from } = await approved(shout, [good]);
    await waitForFrozen(id);
    const first = requests.slice(from).filter((r) => r.format?.properties?.files)[0].messages[1].content as string;
    expect(first).toContain('- [already defined - do not define again] Given the name "Ann"');
    expect(first).toContain("- [already defined - do not define again] When I greet them");
    expect(first).toContain('- [new] Then the greeting shouts "HELLO, ANN!"');
    const heading = first.indexOf("Pattern to follow (an existing step file of this project");
    expect(heading).toBeGreaterThan(-1);
    const pattern = first.slice(heading);
    expect(pattern).toContain(readFileSync(join(folder, "features/steps/greet.steps.ts"), "utf-8").trim());
    expect(pattern).toContain('Take your import from this line, keeping only the names your file uses (the strict typecheck rejects an unused import): import { Given, Then, When } from "@cucumber/cucumber";');
    expect(first.match(/Pattern to follow/g)?.length).toBe(1);
  }, 240000);

  it("M51c-AC1: the step-definition request says the code is not written yet, tsc is strict, and shows how to reach the code so a Then assertion fails", async () => {
    const { id, from } = await approved(farewell, [reply("features/steps/farewell.steps.ts", FAREWELL_STEPS)]);
    const job = await waitForFrozen(id);
    const first = requests.slice(from).filter((r) => r.format?.properties?.files)[0].messages[1].content as string;
    expect(first).toContain("does not exist yet, or does not yet have the new behaviour");
    expect(first).toContain("tsc in strict mode");
    expect(first).toContain("await import(modulePath)");
    expect(first).toContain("try/catch");
    expect(first).toContain("fail on a Then assertion");
    expect(first).toContain("not in a Given or When step");
    expect(first).toContain(FAREWELL_STEPS);
    expect(first).not.toContain("pyright");
    // The example itself passes the real tsc and cucumber-js red gate.
    expect(gateEvents(job)).toContain("attempt 1: passed");
    expect(existsSync(join(job.worktree.path, "src/farewell.ts"))).toBe(false);
  }, 240000);

  // M51e: cucumber-js matches a phrase under any keyword, so a kit Then phrase used as a Given is still a library step.
  const thenAsGiven = JSON.stringify({
    feature: "Greeting",
    scenarios: [
      {
        name: "Shout at nobody",
        given: [{ phrase: "the greeting is {string}", args: [""] }],
        when: [library("I greet them")],
        then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }],
      },
    ],
  });

  it("M51e-AC3: a kit Then phrase used as a Given is not marked new and is listed as already defined", async () => {
    const { id, from } = await approved(thenAsGiven, [good]);
    const job = await waitForFrozen(id);
    const plain = job.proposals[0].plain_text;
    expect(plain.text).toContain('Given the greeting is ""\n');
    expect(plain.steps.find((s: any) => s.keyword === "Given")).toMatchObject({ new: false });
    const first = requests.slice(from).filter((r) => r.format?.properties?.files)[0].messages[1].content as string;
    expect(first).toContain('- [already defined - do not define again] Given the greeting is ""');
  }, 240000);

  it("M51e-AC3: a reply redefining the kit Then phrase under Given is still treated as a redefinition and removed", async () => {
    const mixed = reply(
      "features/steps/again.steps.ts",
      'import assert from "node:assert/strict";\nimport { Given, Then } from "@cucumber/cucumber";\n\nGiven("the greeting is {string}", (_value: string) => {});\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal("nothing yet", expected);\n});\n'
    );
    const { id } = await approved(thenAsGiven, [mixed]);
    const job = await waitForFrozen(id);
    const removed = job.events.filter((e: any) => e.kind === "step_definitions_redefinitions_removed");
    expect(removed.length).toBe(1);
    expect(removed[0].detail).toContain('"the greeting is {string}"');
    const written = readFileSync(join(job.worktree.path, "features/steps/again.steps.ts"), "utf-8");
    expect(written).not.toContain("the greeting is {string}");
    expect(job.stage).toBe("planning");
  }, 240000);

  it("M63zze-AC2: the first step_definitions request holds the outline of every new step and is identical on the next attempt", async () => {
    const { id, from } = await approved(shout, [reachesGateUndefined, good]);
    await waitForFrozen(id);
    const stepRequests = requests.slice(from).filter((r) => r.format?.properties?.files);
    expect(stepRequests.length).toBe(2);
    const first = stepRequests[0].messages[1].content as string;
    expect(first).toContain(STEP_OUTLINES_INTRO);
    expect(first).toContain('Then("the greeting shouts {string}", (value1: string) => {');
    expect(stepRequests[1].messages[1].content).toBe(first);
  }, 240000);

  it("M63zzf-AC3: an And( definition of a new And step is corrected to its keyword call on attempt 1, with a repair event, and the stored reply is unchanged", async () => {
    const { id, from } = await approved(shoutAnd, [andReply]);
    const job = await waitForFrozen(id);
    expect(requests.slice(from).filter((r) => r.format?.properties?.files).length).toBe(1);
    expect(job.events.filter((e: any) => e.kind === "step_file_checks" && e.detail.includes("failed")).length).toBe(0);
    expect(job.events.filter((e: any) => e.kind === "step_match_check").length).toBe(0);
    expect(gateEvents(job)).toContain("attempt 1: passed");
    const repairs = job.events.filter((e: any) => e.kind === "step_definitions_outline_repairs");
    expect(repairs.length).toBe(1);
    expect(repairs[0].detail).toContain("features/steps/loud.steps.ts");
    expect(repairs[0].detail).toContain("and_but_keyword");
    expect(repairs[0].detail).toContain("the greeting is loud");
    const onDisk = readFileSync(join(job.worktree.path, "features/steps/loud.steps.ts"), "utf-8");
    expect(onDisk).toContain('Then("the greeting is loud"');
    expect(onDisk).not.toContain("And(");
    expect(onDisk.split("\n")[1]).not.toContain("And");
    const calls = job.model_calls.filter((c: any) => c.step === "step_definitions");
    expect(JSON.parse(calls[calls.length - 1].reply).files[0].content).toContain('And("the greeting is loud"');
  }, 240000);

  it("M63zzh-AC4: wrong assert and missing Given imports in a TypeScript step file are corrected before the files are written and checked, with one event each, and the stored reply is unchanged", async () => {
    const { id, from } = await approved(loudGiven, [importsReply]);
    const job = await waitForFrozen(id);
    expect(requests.slice(from).filter((r) => r.format?.properties?.files).length).toBe(1);
    expect(job.events.filter((e: any) => e.kind === "step_file_checks" && e.detail.includes("failed")).length).toBe(0);
    const file = "features/steps/speaker.steps.ts";
    const onDisk = readFileSync(join(job.worktree.path, file), "utf-8");
    expect(onDisk).toContain('import assert from "node:assert/strict";');
    expect(onDisk).not.toContain("import { assert }");
    expect(onDisk.split("\n").find((l) => l.includes("@cucumber/cucumber"))).toContain("Given");
    const events = job.events.filter((e: any) => e.kind === "step_definitions_import_corrections");
    expect(events.length).toBe(2);
    expect(events.filter((e: any) => e.detail.includes(file) && e.detail.includes("assert_default_import")).length).toBe(1);
    expect(events.filter((e: any) => e.detail.includes(file) && e.detail.includes("cucumber_import_added")).length).toBe(1);
    const calls = job.model_calls.filter((c: any) => c.step === "step_definitions");
    expect(JSON.parse(calls[calls.length - 1].reply).files[0].content).toContain('import { assert } from "node:assert/strict"');
  }, 240000);
});
