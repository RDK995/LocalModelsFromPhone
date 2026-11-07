import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { REVIEW_NUM_PREDICT, REVIEW_REASK_REMINDER, REVIEW_REASK_SEEDS, REVIEW_SAMPLING } from "../jobs/jobs";

/** M51q / FR78 (B): the new step definitions are reviewed by a fresh-context job-model call after lint/typecheck and before the red gate. */

const base = mkdtempSync(join(tmpdir(), "jobs-sdr-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const replies: string[] = [];
const requests: any[] = [];
/** Replies in this set end with done_reason "length", as Ollama reports a reply that hit its output limit. */
const cutOffReplies = new Set<string>();
const fakeOllama = {
  chat: (request: any) => {
    requests.push(JSON.parse(JSON.stringify(request)));
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield {
        message: { role: "assistant", content },
        done: true,
        done_reason: cutOffReplies.has(content) ? "length" : "stop",
        load_duration: 11,
        prompt_eval_count: 22,
        prompt_eval_duration: 33,
        eval_count: 44,
        eval_duration: 55,
      };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
setValidToken("t");
// stepDefinitionReview is not set: the default (on) is what production runs. Only this review is under test.
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, jobsDir, worktreesDir: join(base, "worktrees") } });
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
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${state}`);
    await Bun.sleep(50);
  }
}

/** A frozen job goes straight on to planning (unscripted replies are "{}", so it ends stuck at the plan): wait for that, so it cannot take the next test's replies. */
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

const askQ = JSON.stringify({
  questions: [{ text: "How loud is the greeting?", options: [{ label: "Very loud", suggested: true }, { label: "Quiet", suggested: false }] }],
});
const proposal = JSON.stringify({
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
const reply = (path: string, content: string) => JSON.stringify({ files: [{ path, content }] });
const THEN_LINE = "// distinctive step-definition marker: STEPFILE-LINE-7731";
const good = reply(
  "features/steps/shout.steps.ts",
  `${HEAD}import { shoutHelper } from "../../src/shoutHelper";\n\n${THEN_LINE}\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(shoutHelper("nothing yet"), expected);\n});\n`
);
const typeError = reply("features/steps/shout.steps.ts", `${HEAD}const n: number = "a";\nassert.ok(n);\nThen("the greeting shouts {string}", () => {\n  assert.ok(true);\n});\n`);

const pass = JSON.stringify({ verdict: "pass", reasons: [] });
/** A complete, valid pass written out differently, so a test can mark just this reply as stopped at the length limit. */
const cutPass = JSON.stringify({ verdict: "pass", reasons: [] }, null, 1);
const failing = (reason: string) => JSON.stringify({ verdict: "fail", reasons: [{ step: "the greeting shouts", reason }] });

const isReview = (r: any) => r.format?.properties?.verdict !== undefined;
const isWriter = (r: any) => r.format?.properties?.files !== undefined;
const kindOf = (r: any) => (isReview(r) ? "review" : isWriter(r) ? "writer" : "other");
const textOf = (r: any) => r.messages.map((m: any) => m.content).join("\n");
const WRITER_PROMPT = "You write step definitions for a behaviour-driven coding job";
const eventsOf = (job: any, kind: string): string[] => job.events.filter((e: any) => e.kind === kind).map((e: any) => e.detail);

let folder = "";
const gitIn = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", ...args], { cwd });
  return new TextDecoder().decode(r.stdout) + new TextDecoder().decode(r.stderr);
};

/** FR131: these tests are about the stuck record, so the job is recorded as already sent back once for untestable checks; its first exhaustion of the 4 step-definition attempts makes it stuck. */
function alreadySentBackOnce(id: string): void {
  const file = join(base, "jobs", `${id}.json`);
  const stored = JSON.parse(readFileSync(file, "utf-8"));
  stored.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  writeFileSync(file, JSON.stringify(stored));
}

/** Create a job with one question, get its proposal approved, script the step-definition replies, and return the job id and the request index where they begin. */
async function approved(stepReplies: string[]): Promise<{ id: string; from: number }> {
  replies.length = 0;
  replies.push(askQ, proposal);
  const res = await post("/v1/jobs", { project: "demo", request: "shout at people" });
  const id = ((await res.json()) as any).id as string;
  await waitFor(id, "waiting_for_you", "answers");
  expect((await post(`/v1/jobs/${id}/answers`, { answers: [{ question: 0, option: 0 }] })).status).toBe(200);
  await waitFor(id, "waiting_for_you", "approval");
  alreadySentBackOnce(id);
  replies.push(...stepReplies);
  const from = requests.length;
  expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
  return { id, from };
}

describe("M51q step-definition review", () => {
  it("setup: a ready TypeScript project with a helper module", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    folder = (await createProject(configFile, { name: "demo", language: "typescript" })).folder;
    writeFileSync(join(folder, "src/shoutHelper.ts"), 'export const shoutHelper = (name: string): string => `HELPER-ONLY-LINE-4417 ${name}`;\n');
    writeFileSync(join(folder, "features/steps/zz_library.steps.ts"), `// EXISTING-LIBRARY-MARKER-5502\nexport const libraryMarker = 1;\n`);
    gitIn(folder, "add", "-A");
    gitIn(folder, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "helper");
  }, 240000);

  it("M51q-AC1: after lint and typecheck the step definitions are reviewed by a fresh call carrying request, answers, feature, step file and the imported file; a pass reaches the red gate", async () => {
    const { id, from } = await approved([good, pass]);
    const job = await waitForFrozen(id);
    const sent = requests.slice(from).filter((r) => kindOf(r) !== "other" && !(r.format?.properties?.tasks));
    expect(sent.map(kindOf)).toEqual(["writer", "review"]);
    const review = sent[1];
    expect(review.messages.map((m: any) => m.role)).toEqual(["system", "user"]);
    const text = textOf(review);
    expect(text).toContain("shout at people");
    expect(text).toContain("How loud is the greeting?");
    expect(text).toContain("Very loud");
    expect(text).toContain("Feature: Greeting");
    expect(text).toContain("STEPFILE-LINE-7731");
    expect(text).toContain("features/steps/shout.steps.ts");
    expect(text).toContain("HELPER-ONLY-LINE-4417");
    expect(text).toContain("src/shoutHelper.ts");
    // M51t-AC2: the review is told that calling code the approved change will write is expected, and keeps every fail ground
    const system = review.messages[0].content as string;
    expect(system).toContain("Calling code the approved change will write");
    expect(system).toContain("is not a reason to fail");
    expect(system).toContain("does not do what its step's words say");
    expect(system).toContain("does not assert the result its words state");
    expect(system).toContain("depends on something the approved change will not provide");
    // M51v-AC2: the red gate is explained, and worked examples (each a pass) show a call to new code and an assertion that fails until the change
    expect(system).toContain("red gate requires each new scenario to fail before the change is made");
    expect(system).toContain("fails until the change is made is expected and is not a reason to fail");
    expect(system.match(/expected verdict: pass/g)?.length).toBe(2);
    expect(system).toContain("mod.greet(guest, title)");
    expect(system).toContain("assert.equal(result, expected)");
    expect(system).toContain("(1) a step definition does not do what");
    expect(system).toContain("(3) the code depends on something");
    // M51t-AC3: the review is sampled like the scenario review; every other job call carries no temperature or seed
    expect(review.options).toMatchObject(REVIEW_SAMPLING);
    expect(review.options.num_predict).toBe(REVIEW_NUM_PREDICT);
    expect(review.options.temperature).toBe(0);
    expect(review.options.seed).toBe(78);
    for (const r of requests.slice(from).filter((r) => !isReview(r))) {
      expect(r.options).not.toHaveProperty("temperature");
      expect(r.options).not.toHaveProperty("seed");
    }
    expect(text).not.toContain(WRITER_PROMPT);
    expect(text).not.toContain("Pattern to follow");
    expect(eventsOf(job, "step_definition_review")).toEqual(["attempt 1: review: passed"]);
    expect(eventsOf(job, "red_gate")).toEqual(["attempt 1: passed"]);
    expect(job.frozen_checks).not.toBeNull();
    // the imported project file is read-only for the review
    expect(job.frozen_checks.files.map((f: any) => f.path)).not.toContain("src/shoutHelper.ts");
  }, 240000);

  it("M51q-AC1: no review call is made for an attempt that fails typecheck; the review comes after the lint/typecheck pass", async () => {
    const { id, from } = await approved([typeError, good, pass]);
    const job = await waitForFrozen(id);
    const sent = requests.slice(from).filter((r) => isReview(r) || isWriter(r));
    expect(sent.map(kindOf)).toEqual(["writer", "writer", "review"]);
    expect(eventsOf(job, "step_file_checks")[0]).toContain("attempt 1: failed (typecheck)");
    expect(eventsOf(job, "step_definition_review")).toEqual(["attempt 2: review: passed"]);
  }, 240000);

  it("M51q-AC2: a fail verdict goes back to the writer with its reasons, the red gate does not run for that attempt, and a pass on the next attempt reaches the red gate", async () => {
    const reason = "Then step 'the total is 5' does not assert the total";
    const { id, from } = await approved([good, failing(reason), good, pass]);
    const job = await waitForFrozen(id);
    const sent = requests.slice(from).filter((r) => isReview(r) || isWriter(r));
    expect(sent.map(kindOf)).toEqual(["writer", "review", "writer", "review"]);
    const retry = sent[2].messages.at(-1).content as string;
    expect(retry).toContain(reason);
    expect(retry).toContain("the greeting shouts");
    expect(eventsOf(job, "step_definition_review")[0]).toContain("attempt 1: review: failed");
    expect(eventsOf(job, "step_definition_review")[0]).toContain(reason);
    expect(eventsOf(job, "red_gate")).toEqual(["attempt 2: passed"]);
    expect(job.model_calls.filter((c: any) => c.step === "step_definitions")).toHaveLength(2);
  }, 240000);

  it("M51q-AC2: a fail on all 4 attempts makes the job stuck on the shared budget, naming the review, with the reasons in the output", async () => {
    const reason = "Then step 'the total is 5' does not assert the total";
    const { id, from } = await approved([good, failing(reason), good, failing(reason), good, failing(reason), good, failing(reason)]);
    const job = await waitFor(id, "stuck");
    const sent = requests.slice(from).filter((r) => isReview(r) || isWriter(r));
    expect(sent.map(kindOf)).toEqual(["writer", "review", "writer", "review", "writer", "review", "writer", "review"]);
    expect(job.model_calls.filter((c: any) => c.step === "step_definitions")).toHaveLength(4);
    expect(job.stuck.reason).toBe("The step definitions failed their checks 4 times; the last failure was the step-definition review.");
    expect(job.stuck.failing_check).toBe("step_definition_review");
    expect(job.stuck.output).toContain(reason);
    expect(job.stuck.steps_tried).toHaveLength(4);
    expect(eventsOf(job, "red_gate")).toEqual([]);
    expect(job.frozen_checks).toBeNull();
  }, 240000);

  it("M51q-AC3: an empty verdict, then invalid JSON, then a pass: three review calls, the red gate runs, and every call is in the record with FR41's fields", async () => {
    const lines: any[] = [];
    const realLog = console.log;
    console.log = (...args: unknown[]) => {
      try {
        lines.push(JSON.parse(String(args[0])));
      } catch {
        // not a FR41 line
      }
    };
    let job: any;
    let from: number;
    try {
      const started = await approved([good, "", "not json", pass]);
      from = started.from;
      job = await waitForFrozen(started.id);
    } finally {
      console.log = realLog;
    }
    const reviews = requests.slice(from).filter(isReview);
    expect(reviews).toHaveLength(3);
    // FR78 amended 2026-10-21: a re-ask carries the reply-only reminder and a different seed; the first call is unchanged
    for (const r of reviews) expect(r.options.temperature).toBe(0);
    expect(reviews.map((r) => r.options.seed)).toEqual([78, ...REVIEW_REASK_SEEDS]);
    expect(textOf(reviews[2])).toBe(`${textOf(reviews[0])}\n${REVIEW_REASK_REMINDER}`);
    expect(eventsOf(job, "red_gate")).toEqual(["attempt 1: passed"]);
    const calls = job.model_calls.filter((c: any) => c.step === "step_definition_review");
    expect(calls.map((c: any) => c.outcome)).toEqual(["invalid", "invalid", "ok"]);
    calls.forEach((c: any, i: number) => {
      expect(typeof c.model).toBe("string");
      expect(typeof c.duration_ms).toBe("number");
      expect(c.attempt).toBe(i + 1);
      expect(c.think).toBe(false);
      expect(c.load_duration).toBe(11);
      expect(c.prompt_eval_count).toBe(22);
      expect(c.prompt_eval_duration).toBe(33);
      expect(c.eval_count).toBe(44);
      expect(c.eval_duration).toBe(55);
      expect(typeof c.thinking_chars).toBe("number");
    });
    expect(calls[1].reply).toBe("not json");
    const logged = lines.filter((l) => l.event === "job_model_call" && l.step === "step_definition_review");
    expect(logged.map((l) => l.attempt)).toEqual([1, 2, 3]);
    for (const l of logged) {
      for (const f of ["wall_ms", "load_duration", "prompt_eval_count", "prompt_eval_duration", "eval_count", "eval_duration", "thinking_chars", "think"]) expect(f in l).toBe(true);
    }
  }, 240000);

  it("M51q-AC3: three invalid verdicts count as a failed review and the writer is told there was no valid verdict", async () => {
    const { id, from } = await approved([good, "", "nope", "{}", good, pass]);
    const job = await waitForFrozen(id);
    const sent = requests.slice(from).filter((r) => isReview(r) || isWriter(r));
    expect(sent.map(kindOf)).toEqual(["writer", "review", "review", "review", "writer", "review"]);
    expect(sent[4].messages.at(-1).content).toContain("did not return a valid verdict after 3 tries");
    expect(eventsOf(job, "step_definition_review")).toEqual(["attempt 1: review: no valid verdict", "attempt 2: review: passed"]);
    expect(job.model_calls.filter((c: any) => c.step === "step_definition_review").map((c: any) => c.outcome)).toEqual(["invalid", "invalid", "invalid", "ok"]);
    expect(eventsOf(job, "red_gate")).toEqual(["attempt 2: passed"]);
  }, 240000);

  it("M51v-AC3: a review reply of well over 4,000 characters is read in full and kept in full in the job record", async () => {
    const long = JSON.stringify({ verdict: "fail", reasons: [{ step: "the greeting shouts", reason: `${"The assertion never reads the greeting. ".repeat(250)}END-OF-LONG-REASON` }] });
    expect(long.length).toBeGreaterThan(8000);
    const { id, from } = await approved([good, long, good, pass]);
    const job = await waitForFrozen(id);
    const calls = job.model_calls.filter((c: any) => c.step === "step_definition_review");
    expect(calls.map((c: any) => c.outcome)).toEqual(["ok", "ok"]);
    expect(calls[0].reply).toBe(long);
    expect(calls[0].reply_chars).toBe(long.length);
    expect(calls[0].reply_clipped).toBe(false);
    const writers = requests.slice(from).filter(isWriter);
    expect(textOf(writers[1])).toContain("END-OF-LONG-REASON");
  }, 240000);

  it("M51v-AC3: a review reply that stops at the length limit is recorded as cut off and re-asked, even when the cut text parses as a verdict", async () => {
    cutOffReplies.add(cutPass);
    try {
      const { id, from } = await approved([good, cutPass, pass]);
      const job = await waitForFrozen(id);
      const calls = job.model_calls.filter((c: any) => c.step === "step_definition_review");
      expect(calls.map((c: any) => c.outcome)).toEqual(["invalid", "ok"]);
      expect(calls[0].cut_off).toBe(true);
      expect(calls[0].detail).toContain("cut off at the length limit");
      expect(calls[1].cut_off).toBeUndefined();
      const reviews = requests.slice(from).filter(isReview);
      expect(reviews).toHaveLength(2);
      // FR78 amended 2026-10-21: the re-ask carries the reply-only reminder and a different seed
      expect(textOf(reviews[1])).toBe(`${textOf(reviews[0])}\n${REVIEW_REASK_REMINDER}`);
      expect(reviews.map((r) => r.options.seed)).toEqual([78, REVIEW_REASK_SEEDS[0]]);
      for (const r of reviews) {
        expect(r.options.temperature).toBe(0);
        expect(r.options.num_predict).toBe(REVIEW_NUM_PREDICT);
      }
      expect(eventsOf(job, "red_gate")).toEqual(["attempt 1: passed"]);
    } finally {
      cutOffReplies.clear();
    }
  }, 240000);

  it("M51x-AC1: the request carries the project's existing step-definition files, marked as already in the project and not under review, apart from the new files under review", async () => {
    const { id, from } = await approved([good, pass]);
    await waitForFrozen(id);
    const review = requests.slice(from).filter(isReview)[0];
    const user = review.messages[1].content as string;
    const existingAt = user.indexOf("The project's existing step-definition files");
    const reviewAt = user.indexOf("The new step definitions to review");
    expect(existingAt).toBeGreaterThan(-1);
    expect(reviewAt).toBeGreaterThan(existingAt);
    const existingSection = user.slice(existingAt, reviewAt);
    const reviewSection = user.slice(reviewAt);
    expect(existingSection).toContain("already in the project");
    expect(existingSection).toContain("not under review");
    expect(existingSection).toContain("features/steps/zz_library.steps.ts");
    expect(existingSection).toContain("EXISTING-LIBRARY-MARKER-5502");
    // the file the job adds appears only among the files under review
    expect(existingSection).not.toContain("features/steps/shout.steps.ts");
    expect(existingSection).not.toContain("STEPFILE-LINE-7731");
    expect(reviewSection).toContain("features/steps/shout.steps.ts");
    expect(reviewSection).toContain("STEPFILE-LINE-7731");
    expect(reviewSection).not.toContain("EXISTING-LIBRARY-MARKER-5502");
  }, 240000);

  it("M51x-AC2: the instructions say the existing files are the step library's code and not under review, and that defining a step again is a reason to fail; the other grounds, examples, red-gate sentence and sampling remain", async () => {
    const { id, from } = await approved([good, pass]);
    await waitForFrozen(id);
    const review = requests.slice(from).filter(isReview)[0];
    const system = review.messages[0].content as string;
    expect(system).toContain("step library's code");
    expect(system).toContain("already in the project and are not under review");
    expect(system).toContain("defines again a step that the existing step-definition files already define");
    expect(system).toContain("(4) a new step definition defines again");
    expect(system).toContain("(1) a step definition does not do what");
    expect(system).toContain("(2) a Then step does not assert");
    expect(system).toContain("(3) the code depends on something");
    expect(system).toContain("red gate requires each new scenario to fail before the change is made");
    expect(system.match(/expected verdict: pass/g)?.length).toBe(2);
    expect(review.options.temperature).toBe(0);
    expect(review.options.seed).toBe(78);
  }, 240000);

  it("M51x-AC3: a project with no existing step-definition files still gets its review, and the request says there are none", async () => {
    const bare = (await createProject(configFile, { name: "bare", language: "typescript" })).folder;
    writeFileSync(join(bare, "src/shoutHelper.ts"), 'export const shoutHelper = (name: string): string => `HELPER-ONLY-LINE-4417 ${name}`;\n');
    Bun.spawnSync(["git", "rm", "-r", "-q", "-f", "--ignore-unmatch", "features/steps"], { cwd: bare });
    gitIn(bare, "add", "-A");
    gitIn(bare, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "no step files");
    // no step library, so every step in the scenario is new and the reply defines all three
    const bareProposal = JSON.stringify({
      feature: "Greeting",
      scenarios: [{ name: "Shout at Ann", given: [{ new_step: 'the name is "Ann"' }], when: [{ new_step: "I greet them" }], then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }] }],
    });
    const bareSteps = reply(
      "features/steps/shout.steps.ts",
      `import assert from "node:assert/strict";\nimport { Before, Given, Then, When } from "@cucumber/cucumber";\nimport { shoutHelper } from "../../src/shoutHelper";\n\n${THEN_LINE}\nlet greeting = "";\nBefore(() => {\n  greeting = "";\n});\n` +
        `Given("the name is {string}", (name: string) => {\n  greeting = name;\n});\nWhen("I greet them", () => {\n  greeting = shoutHelper(greeting);\n});\n` +
        `Then("the greeting shouts {string}", (expected: string) => {\n  assert.equal(greeting, expected);\n});\n`
    );
    replies.length = 0;
    replies.push(askQ, bareProposal);
    const id = ((await (await post("/v1/jobs", { project: "bare", request: "shout at people" })).json()) as any).id as string;
    await waitFor(id, "waiting_for_you", "answers");
    expect((await post(`/v1/jobs/${id}/answers`, { answers: [{ question: 0, option: 0 }] })).status).toBe(200);
    await waitFor(id, "waiting_for_you", "approval");
    replies.push(bareSteps, pass);
    const from = requests.length;
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await waitForFrozen(id);
    const review = requests.slice(from).filter(isReview);
    expect(review).toHaveLength(1);
    const user = review[0].messages[1].content as string;
    expect(user).toContain("The project has no existing step-definition files.");
    expect(user).not.toContain("The project's existing step-definition files");
    expect(user).toContain("STEPFILE-LINE-7731");
    expect(eventsOf(job, "step_definition_review")).toEqual(["attempt 1: review: passed"]);
  }, 240000);

  it("M63zzb-AC1: the writer instructions say a Then step that checks markup accepts any attribute order and both label forms, and never demands an unnamed layout", async () => {
    const { id, from } = await approved([good, pass]);
    await waitForFrozen(id);
    const writer = requests.slice(from).filter(isWriter)[0];
    const system = writer.messages[0].content as string;
    expect(system).toContain(WRITER_PROMPT);
    expect(system).toContain("any attribute order");
    expect(system).toContain("a label wrapping the input");
    expect(system).toContain("a label whose for matches the input's id");
    expect(system).toContain("never demand a layout the step's words do not name");
  }, 240000);

  it("M63zzb-AC2: the review instructions add reason (5) for a Then step that rejects a correct result, and the worked example that fails for it, while keeping reasons (1)-(4) and the pass examples", async () => {
    const { id, from } = await approved([good, pass]);
    await waitForFrozen(id);
    const review = requests.slice(from).filter(isReview)[0];
    const system = review.messages[0].content as string;
    expect(system).toContain("(5) a Then step rejects a correct result its words allow");
    expect(system).toContain("depends on attribute order");
    expect(system.match(/\(expected verdict: fail\)/g)?.length).toBe(1);
    expect(system).toContain("(1) a step definition does not do what");
    expect(system).toContain("(2) a Then step does not assert");
    expect(system).toContain("(3) the code depends on something");
    expect(system).toContain("(4) a new step definition defines again");
    expect(system.match(/expected verdict: pass/g)?.length).toBe(2);
  }, 240000);
});
