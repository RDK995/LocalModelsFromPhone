import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { loadRedFixtures } from "../jobs/redReplay";

/**
 * M63zzzzzzj-AC3 (FR247 (3), (4), AC246): an earlier job's locked test checks a list item's whole text exactly and fails only because a later
 * planned button's text is now in the item, and the container-text-widened known repair did not clear the block (its re-run still failed, so it
 * was rolled back). When the ladder reaches its question the server asks one fixed question of its own, with no model call: widen the earlier
 * check (the repair's own rewrite, committed, protected hash in step, the check runs again) or stop the job. Any other failure still gets the
 * model-written question.
 */
const base = mkdtempSync(join(tmpdir(), "jobs-offlimitscontainertext-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const JOB = "job-model-x";
const REVIEW = "review-model-y";
const replies: Array<string | (() => string)> = [];
const reviewReplies: string[] = [];
const questionReplies: string[] = [];
let afterScript: (() => string) | null = null;
const requests: any[] = [];
const fakeOllama = {
  tags: async () => ({ models: [{ name: JOB, size: 1, details: {} }, { name: REVIEW, size: 2, details: {} }] }),
  chat: (request: any) => {
    requests.push(request);
    const isQuestion = String(request.messages?.[0]?.content ?? "").startsWith("A task of a coding job keeps failing after retries. Ask the owner");
    let next = request.model === REVIEW ? reviewReplies.shift() : isQuestion ? questionReplies.shift() : replies.shift();
    // once the scripted replies are used up, a worker turn puts job 2's real locked test back in place and finishes (every later attempt)
    if (next === undefined && request.model === JOB && !isQuestion && afterScript) next = afterScript;
    const content = typeof next === "function" ? next() : next ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content, thinking: "hmm" }, done: true, load_duration: 11, prompt_eval_count: 22, prompt_eval_duration: 33, eval_count: 44, eval_duration: 55 };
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

const configFile = join(base, "projects.json");
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { jobModel: { ok: true, model: JOB, numCtx: 8192, reviewModel: REVIEW }, scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir: join(base, "worktrees"), taskLimits: { taskAttemptCap: 6, redGreen: true, taskTurnCap: 4 } },
});
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) => fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 90000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}; ${JSON.stringify(job.events.map((e: any) => e.kind + ": " + String(e.detail ?? "").slice(0, 200)))}`);
    await Bun.sleep(50);
  }
}

const scenarios = (button: string) =>
  JSON.stringify({
    feature: "Greeting",
    scenarios: [
      {
        name: "Shout at Ann",
        given: [{ phrase: "the name {string}", args: ["Ann"] }],
        when: [{ phrase: "I greet them", args: [] }],
        then: [{ new_step: `the page has an element "button" with the text "${button}"` }],
      },
    ],
  });
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const goodSteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content: `import { existsSync } from "node:fs";\n${HEAD}Then("the page has an element {string} with the text {string}", (_tag: string, _text: string) => {\n  assert.ok(existsSync("src/label.ts"));\n});\n`,
    },
  ],
});
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const IDLE = ["{}", "{}", "{}"];

async function approved(button: string, afterApprove: Array<string | (() => string)>, review: string[] = []): Promise<string> {
  replies.length = 0;
  reviewReplies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), scenarios(button));
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(goodSteps, ...afterApprove);
  reviewReplies.push(...review);
  requests.length = 0;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
async function stopAsked(id: string): Promise<any> {
  const asked = await waitUntil(id, (j) => j.state === "stuck" || (j.state === "waiting_for_you" && j.waiting_for === "task_question"), "the owner question");
  if (asked.state === "stuck") return asked;
  const stop = (asked.task_question.options as string[]).findIndex((o) => o.startsWith("Stop"));
  expect(stop).toBeGreaterThanOrEqual(0);
  expect((await post(`/v1/jobs/${id}/task-question`, { choice: stop })).status).toBe(200);
  return waitUntil(id, (j) => j.state === "stuck", "stuck");
}
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const blocks = (job: any) => job.events.filter((e: any) => e.kind === "off_limits_block");
const repairs = (job: any) => job.events.filter((e: any) => e.kind === "off_limits_repair");
const decisions = (job: any) => job.events.filter((e: any) => e.kind === "off_limits_decision");
const reviewRequests = () => requests.filter((r) => r.model === REVIEW);
const LADDER_STEP = (e: any) => e.kind === "task_split" || e.kind === "task_split_skipped" || e.kind === "task_question" || e.kind === "task_retry";
const hasLadderMove = (j: any) => j.events.some(LADDER_STEP) || j.state === "stuck";
const sha = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex");

// Job 2's real locked test (run 2026-11-17T02-51-15-527Z-b7jxqq, job bdd8d3df): its checks at lines 26, 42 and 43 read a list item's
// whole text exactly. Two more tests follow it here (from line 55): an exact container text check in a test that does not fail (the
// repair leaves it alone) and nothing else; so lines 1-54 are job 2's file as it was locked.
const REAL = loadRedFixtures(join(import.meta.dir, "../../fixtures/red-tests/tests")).find((f) => f.id === "2026-11-17T02-51-15-527Z-b7jxqq__bdd8d3df__t0-a1")!.text!;
const LIST = "src/ListScreen.test.tsx";
const EXTRA = '\ntest("the form shows its hint", () => {\n  const { container } = render(<ListScreen />);\n  const form = container.querySelector("form");\n  expect(form?.textContent).toBe("Add");\n});\n';
const LIST_EXACT = REAL + EXTRA;
const WIDEN_AT = [26, 42, 43];
const LIST_WIDENED = LIST_EXACT.split("\n").map((l, i) => (WIDEN_AT.includes(i + 1) ? l.replace(".textContent).toBe(", ".textContent).toContain(") : l)).join("\n");
const FORM_LINE = LIST_EXACT.split("\n").findIndex((l) => l.includes("form?.textContent")) + 1;

// This run's green check output (job 7fb9b6f9, check 4), verbatim for the two failures in job 2's test; the worktree path is the one
// the fake runner runs in. The project has no React here, so a fake runner stands in for `bun test src/ListScreen.test.tsx`: like bun, it
// reports each test's FIRST failing check, and a check fails while it is still the exact one (the item text has "Delete" in it).
const RUN_WT = "/Users/ryankenny/.phone-models-test/worktrees/7fb9b6f9-8c59-43a1-bb90-cf84d0714b81";
const FAIL_26 =
  '21 |   fireEvent.change(input, { target: { value: "Buy milk" } });\n22 |   fireEvent.click(getByText("Add"));\n23 |   const list = container.querySelector("ul");\n24 |   const items = list?.querySelectorAll("li");\n25 |   expect(items?.length).toBe(1);\n26 |   expect(items?.[0].textContent).toBe("Buy milk");\n                                      ^\nerror: expect(received).toBe(expected)\n\nExpected: "Buy milk"\nReceived: "Buy milkDelete"\n\n' +
  `      at <anonymous> (${RUN_WT}/src/ListScreen.test.tsx:26:34)\n(fail) adding an item to the list [4.50ms]\n`;
const FAIL_42 =
  '37 |   fireEvent.click(getByText("Add"));\n38 | \n39 |   const list = container.querySelector("ul");\n40 |   const items = list?.querySelectorAll("li");\n41 |   expect(items?.length).toBe(2);\n42 |   expect(items?.[0].textContent).toBe("First");\n                                      ^\nerror: expect(received).toBe(expected)\n\nExpected: "First"\nReceived: "FirstDelete"\n\n' +
  `      at <anonymous> (${RUN_WT}/src/ListScreen.test.tsx:42:34)\n(fail) adding a second item preserves the first [7.53ms]\n`;
// not in the run's output (bun never reached it): what bun prints for line 43 once line 42 passes
const FAIL_43 = FAIL_42.replace(/^37 \|[^]*?(?=\n {20,}\^)/, '42 |   expect(items?.[0].textContent).toContain("First");\n43 |   expect(items?.[1].textContent).toBe("Second");')
  .replace('Expected: "First"\nReceived: "FirstDelete"', 'Expected: "Second"\nReceived: "SecondDelete"')
  .replace(":42:34)", ":43:34)");
// After the repair widened lines 26 and 42, this run still fails: while the flag file exists, the form check (a test the repair leaves
// alone) fails too, so the repair's re-run is not clear and the repair is rolled back. The test removes the flag before it answers.
const FAIL_FORM =
  `38 |   const form = container.querySelector("form");\n39 |   expect(form?.textContent).toBe("Add");\n                                      ^\nerror: expect(received).toBe(expected)\n\nExpected: "Add"\nReceived: "AddDelete"\n\n` +
  `      at <anonymous> (${RUN_WT}/src/ListScreen.test.tsx:${FORM_LINE}:30)\n(fail) the form shows its hint [1.50ms]\n`;
const FLAG = join(base, "extra-failure.flag");
const FAKE_RUNNER = `import { existsSync, readFileSync } from "node:fs";
const lines = readFileSync(${JSON.stringify(LIST)}, "utf-8").split("\\n");
const exact = (n: number, text: string): boolean => lines[n - 1].includes(".textContent).toBe(" + JSON.stringify(text) + ")");
const failures: string[] = [];
if (exact(26, "Buy milk")) failures.push(${JSON.stringify(FAIL_26)});
else if (existsSync(${JSON.stringify(FLAG)})) failures.push(${JSON.stringify(FAIL_FORM)});
if (exact(42, "First")) failures.push(${JSON.stringify(FAIL_42)});
else if (exact(43, "Second")) failures.push(${JSON.stringify(FAIL_43)});
const out = failures.join("").split(${JSON.stringify(RUN_WT)}).join(process.cwd());
console.log("bun test v1.4.0 (1381054db)\\n\\n${LIST}:\\n" + out + "\\n " + (6 - failures.length) + " pass\\n " + failures.length + " fail\\nRan 6 tests across 1 file. [179.00ms]");
process.exit(failures.length === 0 ? 0 : 1);
`;

// Task 1 writes and locks a stand-in red test at the same path (this project has no React to run job 2's); task 2's green attempt
// then puts job 2's real locked content in place with fs (something the edit action refuses), the way the other known-repair route
// tests change a locked file, and the project typecheck (which runs the earlier task's test) fails as job 3's green check did.
const LIST_TEST = 'import { expect, test } from "bun:test";\nimport { label } from "./label.ts";\n\ntest("the item has a label", () => {\n  expect(label()).toBe("item");\n});\n';
const LOUD = "src/loud.test.ts";
const LOUD_TEST = 'import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\nconst loud = greet as (name: string, loud?: boolean) => string;\ntest("shouts", () => {\n  expect(loud("Ann", true)).toBe("HELLO, ANN!");\n});\n';
const greetLoud = edit("src/greet.ts", "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n");
const task1 = { goal: "give an item a label", files: ["src/label.ts"], test_file: LIST, unit_test_command: `bun test ${LIST}`, scenarios: ["Shout at Ann"] };
const task2 = { goal: "greet with a loud form", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const labelTs = edit("src/label.ts", 'export const label = (): string => "item";\n');
let currentJob = "";
const putBack = () => {
  writeFileSync(join(base, "worktrees", currentJob, LIST), LIST_EXACT);
  return finish;
};

const RUN = (tail: Array<string | (() => string)> = []) => [planOf(task1, task2), edit(LIST, LIST_TEST), finish, labelTs, finish, edit(LOUD, LOUD_TEST), finish, greetLoud, putBack, ...tail];
const RUN3 = (tail: Array<string | (() => string)> = []) => {
  afterScript = putBack; // the retry, the fresh retry and the third attempt each put job 2's real locked content in place again; the splits get no usable plan
  return RUN(tail);
};
const taskQuestionRequests = () => requests.filter((r) => r.model === JOB && String(r.messages?.[0]?.content ?? "").startsWith("A task of a coding job keeps failing after retries. Ask the owner"));
const taskQuestionCalls = (job: any) => job.model_calls.filter((c: any) => c.step === "task_question");
const WIDEN_OPTION = "Widen the earlier job's text check so it allows the new text";
const QUESTION = `Task 2 ("greet with a loud form") fails only because an earlier job's locked check expects the exact text "Buy milk", and the item now also shows "Delete". How should I go on?`;
const askedQuestion = (id: string) => waitUntil(id, (j) => j.state === "stuck" || (j.state === "waiting_for_you" && j.waiting_for === "task_question"), "the owner question");

describe("container-text-widened: the question when the repair could not clear it (FR247 (3), (4))", () => {
  it("setup: a ready TypeScript project whose project typecheck is a script", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    writeFileSync(join(base, "ok.sh"), "exit 0\n");
    const cfg = JSON.parse(readFileSync(configFile, "utf-8"));
    cfg.projects[0].commands.lint = `sh ${join(base, "ok.sh")}`;
    writeFileSync(join(base, "fake-list-run.ts"), FAKE_RUNNER);
    writeFileSync(
      join(base, "tc.sh"),
      `bad=0\nif grep -q "@testing-library/react" ${LIST} 2>/dev/null; then bun ${join(base, "fake-list-run.ts")} 2>&1 || bad=1; elif [ -f src/label.ts ] && [ -f ${LIST} ]; then bun test ${LIST} 2>&1 || bad=1; fi\nexit $bad\n`,
    );
    cfg.projects[0].commands.typecheck = `sh ${join(base, "tc.sh")}`;
    writeFileSync(
      join(base, "unit.sh"),
      `bad=0\nif grep -q "@testing-library/react" ${LIST} 2>/dev/null; then bun ${join(base, "fake-list-run.ts")} 2>&1 || bad=1; fi\nothers=$(find src -name '*.test.ts' | sort)\nif [ -n "$others" ]; then bun test $others 2>&1 || bad=1; fi\nexit $bad\n`,
    );
    cfg.projects[0].commands.unit = `sh ${join(base, "unit.sh")}`;
    cfg.projects[0].commands.lint_file = `sh ${join(base, "ok.sh")} {file}`;
    cfg.projects[0].commands.typecheck_file = `sh ${join(base, "ok.sh")}`;
    writeFileSync(configFile, JSON.stringify(cfg));
  }, 240000);

  let widenJob = "";
  it("(a) the repair could not clear it: the job waits on the server's own question with the widen option and Stop, and no model call is made for it", async () => {
    writeFileSync(FLAG, "1");
    const id = await approved("Delete", RUN3(), [JSON.stringify({ verdict: "keep", reason: "the code is at fault" })]);
    currentJob = id;
    widenJob = id;
    const job = await askedQuestion(id);
    expect(job.state).toBe("waiting_for_you");
    expect(job.waiting_for).toBe("task_question");
    // the repair was tried once for this task and file, did not clear it and was rolled back
    expect(repairs(job).map((e: any) => e.detail)).toEqual([`task 2: repair container-text-widened on ${LIST} (green check): not cleared`]);
    expect(readFileSync(join(job.worktree.path, LIST), "utf-8")).toBe(LIST_EXACT);
    expect(job.task_question).toMatchObject({ task: 1, question: QUESTION, options: [WIDEN_OPTION, "Stop the job"], decision: null });
    expect(taskQuestionCalls(job).length).toBe(0);
    expect(taskQuestionRequests().length).toBe(0);
    expect(kinds(job)).toContain("task_question");
  }, 240000);

  it("(b) answering widen widens lines 26, 42 and 43, commits them, keeps the protected hash in step, runs the check again and the job goes on", async () => {
    const before = (await (await get(`/v1/jobs/${widenJob}`)).json()) as any;
    rmSync(FLAG, { force: true }); // whatever else failed in the re-run is fixed by now
    afterScript = () => finish;
    replies.push(greetLoud);
    expect((await post(`/v1/jobs/${widenJob}/task-question`, { choice: 0 })).status).toBe(200);
    const job = await waitUntil(widenJob, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(job.state).toBe("ready_for_sign_off");
    const onDisk = readFileSync(join(job.worktree.path, LIST), "utf-8");
    expect(onDisk).toBe(LIST_WIDENED);
    expect(Bun.spawnSync(["git", "show", `HEAD:${LIST}`], { cwd: job.worktree.path }).stdout.toString()).toBe(LIST_WIDENED);
    expect(job.protected_tests.find((t: any) => t.path === LIST).sha256).toBe(sha(onDisk));
    expect(Bun.spawnSync(["git", "log", "--format=%s", "--", LIST], { cwd: job.worktree.path }).stdout.toString()).toContain("container-text-widened");
    expect(kinds(job)).toContain("container_text_widened_by_owner");
    expect(before.task_question.options[0]).toBe(WIDEN_OPTION);
    // the check ran again and passed
    const tcChecks = job.checks.filter((c: any) => String(c.command ?? "").includes("tc.sh"));
    expect(tcChecks[tcChecks.length - 1].exit_status).toBe(0);
    expect(taskQuestionCalls(job).length).toBe(0);
  }, 240000);

  it("(c) answering stop stops the job the existing way", async () => {
    writeFileSync(FLAG, "1");
    const id = await approved("Delete", RUN3(), [JSON.stringify({ verdict: "keep", reason: "the code is at fault" })]);
    currentJob = id;
    const asked = await askedQuestion(id);
    expect(asked.task_question.options).toEqual([WIDEN_OPTION, "Stop the job"]);
    expect((await post(`/v1/jobs/${id}/task-question`, { choice: 1 })).status).toBe(200);
    const job = await waitUntil(id, (j) => j.state === "stuck", "stuck");
    expect(job.stuck.reason).toContain('The owner chose "Stop the job"');
    expect(readFileSync(join(job.worktree.path, LIST), "utf-8")).toBe(LIST_EXACT);
    expect(kinds(job)).not.toContain("container_text_widened_by_owner");
    expect(taskQuestionCalls(job).length).toBe(0);
    rmSync(FLAG, { force: true });
  }, 240000);

  it("(d) control: a failure that does not match the pattern still gets the model-written question", async () => {
    const question = JSON.stringify({ question: "The greeting task keeps failing. How should I go on?", options: ["Rewrite greet from scratch", "Stop the job"] });
    questionReplies.push(question);
    const id = await approved("Remove", RUN3(), [JSON.stringify({ verdict: "keep", reason: "the code is at fault" })]);
    currentJob = id;
    const job = await askedQuestion(id);
    expect(job.state).toBe("waiting_for_you");
    expect(repairs(job).length).toBe(0);
    expect(job.task_question).toMatchObject({ task: 1, question: "The greeting task keeps failing. How should I go on?", options: ["Rewrite greet from scratch", "Stop the job"] });
    expect(taskQuestionCalls(job).length).toBe(1);
    expect(taskQuestionRequests().length).toBe(1);
    await stopAsked(id);
  }, 240000);
});
