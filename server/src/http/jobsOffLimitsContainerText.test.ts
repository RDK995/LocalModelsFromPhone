import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { loadRedFixtures } from "../jobs/redReplay";

/**
 * M63zzzzzzj-AC2 (FR247 (2), (4), AC246): a later task's planned button lands inside a list item and an earlier task's locked test, which
 * checks the item's whole text exactly, fails only because the item text now also has the button's text. The container-text-widened
 * known repair widens those checks, commits them, keeps the protected hash in step and re-runs; the review model is never asked.
 * When the job's scenarios do not require that button text the repair does not apply and the block goes on as today.
 */
const base = mkdtempSync(join(tmpdir(), "jobs-offlimitscontainertext-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const JOB = "job-model-x";
const REVIEW = "review-model-y";
const replies: Array<string | (() => string)> = [];
const reviewReplies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  tags: async () => ({ models: [{ name: JOB, size: 1, details: {} }, { name: REVIEW, size: 2, details: {} }] }),
  chat: (request: any) => {
    requests.push(request);
    const next = request.model === REVIEW ? reviewReplies.shift() : replies.shift();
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
const FAKE_RUNNER = `import { readFileSync } from "node:fs";
const lines = readFileSync(${JSON.stringify(LIST)}, "utf-8").split("\\n");
const exact = (n: number, text: string): boolean => lines[n - 1].includes(".textContent).toBe(" + JSON.stringify(text) + ")");
const failures: string[] = [];
if (exact(26, "Buy milk")) failures.push(${JSON.stringify(FAIL_26)});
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

describe("container-text-widened: a later job's button inside a list item (FR247 (2))", () => {
  it("setup: a ready TypeScript project whose project typecheck is a script", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    writeFileSync(join(base, "ok.sh"), "exit 0\n");
    const cfg = JSON.parse(readFileSync(configFile, "utf-8"));
    cfg.projects[0].commands.lint = `sh ${join(base, "ok.sh")}`;
    // the project's typecheck script also runs the earlier task's test once it has its code, so a failure of that test reaches the task's checks
    writeFileSync(join(base, "fake-list-run.ts"), FAKE_RUNNER);
    writeFileSync(
      join(base, "tc.sh"),
      `bad=0\nif grep -q "@testing-library/react" ${LIST} 2>/dev/null; then bun ${join(base, "fake-list-run.ts")} 2>&1 || bad=1; elif [ -f src/label.ts ] && [ -f ${LIST} ]; then bun test ${LIST} 2>&1 || bad=1; fi\nexit $bad\n`,
    );
    cfg.projects[0].commands.typecheck = `sh ${join(base, "tc.sh")}`;
    // the job's final unit run: the project's own bun tests, with the fake runner standing in for job 2's React test
    writeFileSync(
      join(base, "unit.sh"),
      `bad=0\nif grep -q "@testing-library/react" ${LIST} 2>/dev/null; then bun ${join(base, "fake-list-run.ts")} 2>&1 || bad=1; fi\nothers=$(find src -name '*.test.ts' | sort)\nif [ -n "$others" ]; then bun test $others 2>&1 || bad=1; fi\nexit $bad\n`,
    );
    cfg.projects[0].commands.unit = `sh ${join(base, "unit.sh")}`;
    cfg.projects[0].commands.lint_file = `sh ${join(base, "ok.sh")} {file}`;
    cfg.projects[0].commands.typecheck_file = `sh ${join(base, "ok.sh")}`;
    writeFileSync(configFile, JSON.stringify(cfg));
  }, 240000);

  it("the scenarios require the Delete button: the earlier locked test is widened, committed, its hash kept in step, the check passes, the review model is never asked", async () => {
    const id = await approved("Delete", RUN());
    currentJob = id;
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || hasLadderMove(j), "ready_for_sign_off");
    expect(job.state).toBe("ready_for_sign_off");
    expect(blocks(job).length).toBe(1);
    expect(blocks(job)[0].detail).toContain(LIST);
    expect(repairs(job).map((e: any) => e.detail)).toEqual([`task 2: repair container-text-widened on ${LIST} (green check): cleared`]);
    // the green check failed with this run's two failures (lines 26 and 42), then passed after the repair
    const tcChecks = job.checks.filter((c: any) => String(c.command ?? "").includes("tc.sh"));
    const failed = tcChecks.filter((c: any) => c.exit_status !== 0);
    expect(failed.length).toBe(1);
    expect(failed[0].output).toContain('Received: "Buy milkDelete"');
    expect(failed[0].output).toContain('Received: "FirstDelete"');
    expect(failed[0].output).not.toContain("SecondDelete");
    expect(tcChecks[tcChecks.length - 1].exit_status).toBe(0);
    // lines 26, 42 and 43 are widened (43 never failed: bun stops a test at its first failing check); the form check, whose test did not fail, is not
    const onDisk = readFileSync(join(job.worktree.path, LIST), "utf-8");
    expect(onDisk).toBe(LIST_WIDENED);
    const lines = onDisk.split("\n");
    expect(lines[25]).toBe('  expect(items?.[0].textContent).toContain("Buy milk");');
    expect(lines[41]).toBe('  expect(items?.[0].textContent).toContain("First");');
    expect(lines[42]).toBe('  expect(items?.[1].textContent).toContain("Second");');
    expect(lines[FORM_LINE - 1]).toBe('  expect(form?.textContent).toBe("Add");');
    expect(Bun.spawnSync(["git", "show", `HEAD:${LIST}`], { cwd: job.worktree.path }).stdout.toString()).toBe(LIST_WIDENED);
    expect(job.protected_tests.find((t: any) => t.path === LIST).sha256).toBe(sha(onDisk));
    // committed the way the server commits its own repairs
    const status = Bun.spawnSync(["git", "status", "--porcelain", LIST], { cwd: job.worktree.path }).stdout.toString().trim();
    expect(status).toBe("");
    const log = Bun.spawnSync(["git", "log", "--format=%s", "--", LIST], { cwd: job.worktree.path }).stdout.toString();
    expect(log).toContain("known repair container-text-widened");
    // the code decided it: no review-model request, no decision event, no decision model call
    expect(reviewRequests().length).toBe(0);
    expect(decisions(job).length).toBe(0);
    expect(job.model_calls.filter((c: any) => c.step === "off_limits_decision").length).toBe(0);
    expect(kinds(job)).not.toContain("task_retry");
  }, 240000);

  it("the scenarios do not require the Delete button: the repair does not apply and the block goes on as today", async () => {
    const id = await approved("Remove", RUN([...IDLE, ...IDLE, ...IDLE, ...IDLE]), [JSON.stringify({ verdict: "keep", reason: "the code is at fault" })]);
    currentJob = id;
    const job = await waitUntil(id, hasLadderMove, "a ladder step");
    expect(blocks(job).length).toBe(1);
    expect(blocks(job)[0].detail).toContain(LIST);
    expect(repairs(job).length).toBe(0);
    expect(reviewRequests().length).toBe(1);
    expect(decisions(job).length).toBe(1);
    expect(Bun.spawnSync(["git", "log", "--format=%s"], { cwd: job.worktree.path }).stdout.toString()).not.toContain("known repair");
    await stopAsked(id);
  }, 240000);
});
