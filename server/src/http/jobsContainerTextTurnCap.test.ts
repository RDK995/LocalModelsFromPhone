import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzzzzl-AC2 (FR249 (2), AC248): an attempt ends at the turn limit with the worker's last unit run failing only on an earlier
 * job's locked exact container text check (received "New itemDelete"), and that earlier locked test file is the same file as this
 * task's own locked red test (test_file). The container-text-widened known repair runs on that failure: only the earlier job's test
 * block is widened, the task's own appended block stays byte-for-byte, the protected hash and stored red test follow the new content,
 * the re-run passes and the task is committed; no model task question is asked.
 */
const base = mkdtempSync(join(tmpdir(), "jobs-containertext-turncap-"));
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
  jobs: { jobModel: { ok: true, model: JOB, numCtx: 8192, reviewModel: REVIEW }, scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir: join(base, "worktrees"), taskLimits: { taskAttemptCap: 6, redGreen: true, taskTurnCap: 5 } },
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

const scenarios = JSON.stringify({
  feature: "List",
  scenarios: [
    {
      name: "Delete an item",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: 'the page has an element "button" with the text "Delete"' }],
    },
  ],
});
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const goodSteps = JSON.stringify({
  files: [
    {
      path: "features/steps/list.steps.ts",
      content: `import { existsSync } from "node:fs";\n${HEAD}Then("the page has an element {string} with the text {string}", (_tag: string, _text: string) => {\n  assert.ok(existsSync("src/item.ts"));\n});\n`,
    },
  ],
});
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const unit = JSON.stringify({ action: "check", check: "unit" });
const read = (path: string) => JSON.stringify({ action: "read", path, start_line: 1, end_line: 2 });

async function approved(afterApprove: Array<string | (() => string)>): Promise<string> {
  replies.length = 0;
  reviewReplies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), scenarios);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "delete list items" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(goodSteps, ...afterApprove);
  requests.length = 0;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const repairs = (job: any) => job.events.filter((e: any) => e.kind === "off_limits_repair");
const LADDER_STEP = (e: any) => e.kind === "task_split" || e.kind === "task_split_skipped" || e.kind === "task_question" || e.kind === "task_retry";
const hasLadderMove = (j: any) => j.events.some(LADDER_STEP) || j.state === "stuck" || j.waiting_for === "task_question";
const sha = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex");
const gitIn = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args], { cwd });

const APP = "src/App.test.tsx";
// Task 1 (the earlier job's stand-in) locks a plain test at the shared path; the red stage would widen an exact container text check at
// once (FR247 (1)), so job 2's real block is put in place later, the way the other known-repair route tests change a locked file.
const EARLIER_RED = 'import { expect, test } from "bun:test";\nimport { itemText } from "./item.ts";\n\ntest("the item shows its text", () => {\n  expect(itemText()).toBe("New item");\n});\n';
// Job 2's locked file (run 2026-11-17T10-25-49-208Z-ywfcq8, job 762d27e9): a role lookup and a children chain read the item's whole
// text exactly. No React here, so a stand-in getByRole returns the list with the row's text.
const JOB2_BLOCK = 'test("adding an item shows it in the list", () => {\n  const list = getByRole("list");\n  expect(list.children[0].textContent).toBe("New item");\n});\n';
const JOB2 = `import { expect, test } from "bun:test";\nimport { itemText } from "./item.ts";\nimport { rowText } from "./row.ts";\n\nconst getByRole = (_role: string) => ({ children: [{ textContent: rowText(itemText()) }] });\n\n${JOB2_BLOCK}`;
// This task's own new test block, appended to the same file in its red stage
const OWN_BLOCK = '\nimport { deleteLabel } from "./row.ts";\n\ntest("each item has a delete button", () => {\n  expect(deleteLabel()).toBe("Delete");\n});\n';
const task1 = { goal: "show the new item", files: ["src/item.ts"], test_file: APP, unit_test_command: `bun test ${APP}`, scenarios: ["Delete an item"] };
const task2 = { goal: "add a delete button to each item", files: ["src/row.ts"], test_file: APP, unit_test_command: `bun test ${APP}`, scenarios: ["Delete an item"] };
const itemTs = edit("src/item.ts", 'export const itemText = (): string => "New item";\n');
// before the code change, put job 2's file in place: committed as the earlier job's content, with this task's own block after it
let currentJob = "";
const rowFirst = (): string => {
  const wt = join(base, "worktrees", currentJob);
  writeFileSync(join(wt, APP), JOB2);
  gitIn(wt, "add", APP);
  gitIn(wt, "commit", "-q", "-m", "job 2: the list test");
  writeFileSync(join(wt, APP), JOB2 + OWN_BLOCK);
  return edit("src/row.ts", 'export const deleteLabel = (): string => "Delete";\nexport const rowText = (text: string): string => text + deleteLabel();\n');
};
const WIDENED = JOB2.replace('.textContent).toBe("New item")', '.textContent).toContain("New item")') + OWN_BLOCK;
// FR249 (2) roll-back: job 2's block also checks the item's length, which the widened text check does not fix (the re-run still fails)
const JOB2_HEAD = JOB2.slice(0, JOB2.indexOf(JOB2_BLOCK));
const LEN_BLOCK = 'test("adding an item shows it in the list", () => {\n  const list = getByRole("list");\n  expect(list.children[0].textContent).toBe("New item");\n  expect(list.children[0].textContent.length).toBe(8);\n});\n';
const JOB2_LEN = JOB2_HEAD + LEN_BLOCK;
const ROW_TS = edit("src/row.ts", 'export const deleteLabel = (): string => "Delete";\nexport const rowText = (text: string): string => text + deleteLabel();\n');
// writes the earlier job's file (content) as committed in the worktree, then the task's own block (ownBlock) after it; then the row edit
const earlierCommitted = (content: string, ownBlock: string) => (): string => {
  const wt = join(base, "worktrees", currentJob);
  writeFileSync(join(wt, APP), content);
  gitIn(wt, "add", APP);
  gitIn(wt, "commit", "-q", "-m", "job 2: the list test");
  writeFileSync(join(wt, APP), content + ownBlock);
  return ROW_TS;
};

// Separate-file case (FR249 (2), AC3): the earlier job's locked test is its own file, not this task's test_file (which is OWN_FILE)
const EARLIER = "src/Earlier.test.ts";
const OWN_FILE = "src/Own.test.ts";
const EARLIER_TEST = 'import { expect, test } from "bun:test";\nimport { itemText } from "./item.ts";\n\ntest("the item shows its text", () => {\n  expect(itemText()).toBe("New item");\n});\n';
// the red stage adds the bun:test import line to a new test file (red_test_imports_added); the block itself is OWN_BLOCK as written
const OWN_TEST = 'import { test, expect } from "bun:test";\n' + OWN_BLOCK.slice(1);
const SEP_WIDENED = JOB2.replace('.textContent).toBe("New item")', '.textContent).toContain("New item")');
const sepTask1 = { goal: "show the new item", files: ["src/item.ts"], test_file: EARLIER, unit_test_command: `bun test ${EARLIER}`, scenarios: ["Delete an item"] };
const sepTask2 = { goal: "add a delete button to each item", files: ["src/row.ts"], test_file: OWN_FILE, unit_test_command: `bun test ${EARLIER} ${OWN_FILE}`, scenarios: ["Delete an item"] };
// writes the earlier job's file (content) as committed in the worktree, so only this task's own files are changed; then the row edit
const separateCommitted = (path: string, content: string) => (): string => {
  const wt = join(base, "worktrees", currentJob);
  writeFileSync(join(wt, path), content);
  gitIn(wt, "add", path);
  gitIn(wt, "commit", "-q", "-m", "job 2: the list test");
  return ROW_TS;
};

describe("container-text-widened at the turn limit, on the task's own test file (FR249 (2))", () => {
  it("setup: a ready TypeScript project with quick lint and typecheck", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    writeFileSync(join(base, "ok.sh"), "exit 0\n");
    const cfg = JSON.parse(readFileSync(configFile, "utf-8"));
    cfg.projects[0].commands.lint = `sh ${join(base, "ok.sh")}`;
    cfg.projects[0].commands.typecheck = `sh ${join(base, "ok.sh")}`;
    cfg.projects[0].commands.lint_file = `sh ${join(base, "ok.sh")} {file}`;
    cfg.projects[0].commands.typecheck_file = `sh ${join(base, "ok.sh")}`;
    writeFileSync(configFile, JSON.stringify(cfg));
  }, 240000);

  it("the last unit run fails only on the earlier job's block: that block is widened, the task's own block is unchanged, the re-run passes, no model question", async () => {
    const id = await approved([planOf(task1, task2), edit(APP, EARLIER_RED), finish, itemTs, finish, edit(APP, EARLIER_RED + OWN_BLOCK), finish, rowFirst, read("src/row.ts"), unit]);
    currentJob = id;
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || hasLadderMove(j), "ready_for_sign_off");
    // the worker's last unit run failed on the earlier block with the button's text in the item
    const unitRuns = job.checks.filter((c: any) => c.check === "worker_command" && c.task === 1);
    expect(unitRuns.length).toBe(1);
    expect(unitRuns[0].exit_status).not.toBe(0);
    expect(unitRuns[0].output).toContain('Received: "New itemDelete"');
    expect(repairs(job).map((e: any) => e.detail)).toEqual([`task 2: repair container-text-widened on ${APP} (green check): cleared`]);
    expect(job.state).toBe("ready_for_sign_off");
    // no model task question: none stored, no model call for one, no ladder step
    expect(job.task_question ?? null).toBeNull();
    expect(job.model_calls.filter((c: any) => c.step === "task_question").length).toBe(0);
    expect(kinds(job)).not.toContain("task_question");
    expect(kinds(job)).not.toContain("task_retry");
    // only the earlier job's block is widened; the task's own block is byte-for-byte as written in red
    const onDisk = readFileSync(join(job.worktree.path, APP), "utf-8");
    expect(onDisk).toBe(WIDENED);
    expect(onDisk.endsWith(OWN_BLOCK)).toBe(true);
    expect(onDisk).toContain('  expect(list.children[0].textContent).toContain("New item");');
    expect(onDisk).toContain('  expect(deleteLabel()).toBe("Delete");');
    // the protected hash and the stored red test follow the new content: the task's commit holds exactly that file.
    // The stored red test is in memory only (ctx.redTests) and not readable over HTTP. Its indirect check through a retry is not
    // reachable here: after a successful widen the task is done (nothing re-enters it), and a send-back starts a new run with no stored
    // red test. The repair updates ctx.redTests and protected_tests from one read of the file, so the hash below stands in for it;
    // the roll-back test checks the stored copy through the retry.
    expect(job.protected_tests.find((t: any) => t.path === APP).sha256).toBe(sha(onDisk));
    expect(gitIn(job.worktree.path, "show", `HEAD:${APP}`).stdout.toString()).toBe(WIDENED);
    expect(gitIn(job.worktree.path, "status", "--porcelain", APP).stdout.toString().trim()).toBe("");
    expect(kinds(job).filter((k) => k === "task_checked").length).toBe(2);
  }, 240000);

  it("FR249 (2) roll-back: the widened re-run still fails on a check the repair cannot fix, so the repair goes back: the file, its protected hash and HEAD are as before the repair", async () => {
    const id = await approved([planOf(task1, task2), edit(APP, EARLIER_RED), finish, itemTs, finish, edit(APP, EARLIER_RED + OWN_BLOCK), finish, earlierCommitted(JOB2_LEN, OWN_BLOCK), read("src/row.ts"), unit]);
    currentJob = id;
    // wait for the job to settle (the existing path after a failed repair runs on): a job still running would take the next test's replies
    const job = await waitUntil(id, (j) => j.state !== "running", "a settled state");
    // the repair ran once, its re-run still failed, and it was not kept
    expect(repairs(job).map((e: any) => e.detail)).toEqual([`task 2: repair container-text-widened on ${APP} (green check): not cleared`]);
    expect(job.state).not.toBe("ready_for_sign_off");
    expect(kinds(job)).toContain("task_retry");
    // the repair is gone: HEAD still holds the earlier content, and the protected hash is the one the locked red test had before the repair
    expect(gitIn(job.worktree.path, "show", `HEAD:${APP}`).stdout.toString()).toBe(JOB2_LEN);
    expect(job.protected_tests.find((t: any) => t.path === APP).sha256).toBe(sha(EARLIER_RED + OWN_BLOCK));
    // the retry puts the stored red test back on disk: the content the task locked in red, before the repair
    expect(readFileSync(join(job.worktree.path, APP), "utf-8")).toBe(EARLIER_RED + OWN_BLOCK);
    // the existing fallback after the failed repair: the server asks the owner ("Try once more" or Stop); Stop ends the job and frees the project's queue
    expect(job.waiting_for).toBe("task_question");
    expect(job.task_question.options).toEqual(["Try once more", "Stop the job"]);
    expect((await post(`/v1/jobs/${id}/task-question`, { choice: 1 })).status).toBe(200);
    expect((await waitUntil(id, (j) => j.state === "stuck", "stuck")).stuck.reason).toContain('The owner chose "Stop the job"');
  }, 240000);

  it("FR249 (2) stored red test kept in step: after the widen cleared, the commit is rejected by the file guard (a stray file), the retry attempt writes the stored red test back, and it is the WIDENED content", async () => {
    let atRetryStart: string | null = null;
    const withStray = (): string => {
      const wt = join(base, "worktrees", currentJob);
      writeFileSync(join(wt, "src/stray.ts"), "export const stray = 1;\n");
      return rowFirst();
    };
    // the first reply of the retry attempt (a fresh conversation) reads the file as the retry found it on disk
    const capture = (): string => {
      atRetryStart = readFileSync(join(base, "worktrees", currentJob, APP), "utf-8");
      return finish;
    };
    const id = await approved([planOf(task1, task2), edit(APP, EARLIER_RED), finish, itemTs, finish, edit(APP, EARLIER_RED + OWN_BLOCK), finish, withStray, read("src/row.ts"), unit, capture]);
    currentJob = id;
    const job = await waitUntil(id, (j) => j.state !== "running" || atRetryStart !== null, "the retry to start");
    expect(repairs(job).map((e: any) => e.detail)[0]).toBe(`task 2: repair container-text-widened on ${APP} (green check): cleared`);
    expect(atRetryStart).not.toBeNull();
    expect(atRetryStart!).toBe(WIDENED);
    expect(atRetryStart!).toContain('  expect(list.children[0].textContent).toContain("New item");');
    expect(atRetryStart!.endsWith(OWN_BLOCK)).toBe(true);
    // settle the job so it does not take the next test's replies
    await waitUntil(id, (j) => j.state !== "running", "a settled state");
    if ((await (await get(`/v1/jobs/${id}`)).json() as any).waiting_for === "task_question") await post(`/v1/jobs/${id}/task-question`, { choice: 1 });
    await waitUntil(id, (j) => j.state !== "running", "a settled state");
  }, 240000);

  it("separate file at the turn limit: the last unit run fails only on the earlier job's own test file (not this task's test_file): that file is widened and committed, this task's own file is unchanged, the re-run passes with no model question", async () => {
    // the earlier file is already in the project (committed there), so the plan may name it in task 2's unit command (a file that is neither
    // a job file nor an existing project file is dropped from the command)
    const projectDir = join(base, "root", "demo");
    writeFileSync(join(projectDir, EARLIER), "export {};\n");
    gitIn(projectDir, "add", EARLIER);
    gitIn(projectDir, "commit", "-q", "-m", "the earlier test file");
    const id = await approved([planOf(sepTask1, sepTask2), edit(EARLIER, EARLIER_TEST), finish, itemTs, finish, edit(OWN_FILE, OWN_TEST), finish, separateCommitted(EARLIER, JOB2), read("src/row.ts"), unit]);
    currentJob = id;
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || hasLadderMove(j), "ready_for_sign_off");
    // the worker's last unit run failed on the earlier job's block
    const unitRuns = job.checks.filter((c: any) => c.check === "worker_command" && c.task === 1);
    expect(unitRuns.length).toBe(1);
    expect(unitRuns[0].exit_status).not.toBe(0);
    expect(unitRuns[0].output).toContain('Received: "New itemDelete"');
    expect(repairs(job).map((e: any) => e.detail)).toEqual([`task 2: repair container-text-widened on ${EARLIER} (green check): cleared`]);
    expect(job.state).toBe("ready_for_sign_off");
    expect(job.task_question ?? null).toBeNull();
    expect(kinds(job)).not.toContain("task_question");
    expect(kinds(job)).not.toContain("task_retry");
    // only the earlier job's block is widened; this task's own file is as written in red
    expect(readFileSync(join(job.worktree.path, EARLIER), "utf-8")).toBe(SEP_WIDENED);
    expect(readFileSync(join(job.worktree.path, OWN_FILE), "utf-8")).toBe(OWN_TEST);
    // the protected hash and HEAD follow the widened earlier file; the repair left nothing uncommitted in it
    expect(job.protected_tests.find((t: any) => t.path === EARLIER).sha256).toBe(sha(SEP_WIDENED));
    expect(gitIn(job.worktree.path, "show", `HEAD:${EARLIER}`).stdout.toString()).toBe(SEP_WIDENED);
    expect(gitIn(job.worktree.path, "status", "--porcelain", EARLIER).stdout.toString().trim()).toBe("");
    expect(kinds(job).filter((k) => k === "task_checked").length).toBe(2);
  }, 240000);

});
