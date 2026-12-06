import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addRedTests, collectRedTests } from "./red-test-collect";

/** M63zzzp-T2 / FR186 (1), (2): the collector of saved red-stage tests, tested on a fake run folder. */

const base = mkdtempSync(join(tmpdir(), "red-test-collect-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const JOB_ID = "abcdef12-0000-4000-8000-000000000000";
const RUN_ID = "2026-01-01T00-00-00-000Z-abc123";
const t = (sec: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, 0) + sec * 1000).toISOString();

const SYSTEM = "You change code in a project, one action per turn.";
const redPrompt = (n: number, testFile: string, before: string | null, codeFile: string, trailer = "") =>
  `This is the red stage. Goal: Task ${n} goal.\nUnit tests: bun test ${testFile}\nScenarios: s${n}\n` +
  `Write or extend only the task's test file ${testFile}. You may not change any other file in this stage. The test must fail.\n` +
  `Edit form: ${testFile}: send the whole file as {"action":"edit","path","content"}\n\n` +
  `The test file:\n--- ${testFile}\n${before ?? "(new file, does not exist yet)"}\n\n` +
  `The task's files (read-only now, you change them in the green stage):\n--- ${codeFile}\n(new file, does not exist yet)${trailer}`;

interface Step {
  reply: unknown;
  outcome?: string;
}
/** One conversation: each step is one worker call; the request carries every earlier turn. */
function conversation(start: number, firstUser: string, steps: Step[]) {
  const calls: any[] = [];
  const messages: { role: string; content: string }[] = [
    { role: "system", content: SYSTEM },
    { role: "user", content: firstUser },
  ];
  steps.forEach((s, i) => {
    const reply = typeof s.reply === "string" ? s.reply : JSON.stringify(s.reply);
    calls.push({ at: t(start + i * 2), step: "worker", outcome: s.outcome ?? "ok", reply, request: { messages: [...messages] } });
    messages.push({ role: "assistant", content: reply }, { role: "user", content: "ok" });
  });
  return calls;
}
const edit = (path: string, content: string) => ({ action: "edit", path, content });
const patch = (path: string, search: string, replace: string) => ({ action: "edit", path, search, replace });
const finish = { action: "finish", summary: "done" };

const planCall = {
  at: t(0),
  step: "plan",
  outcome: "ok",
  reply: "{}",
  request: { messages: [{ role: "system", content: "plan" }, { role: "user", content: "Project: p\nLanguage: typescript\n\nThe files in the project:\npackage.json\nkit.test.ts\ntsconfig.json" }] },
};

function makeRun(root: string): string {
  const run = join(root, RUN_ID);
  mkdirSync(join(run, "jobs"), { recursive: true });
  const calls = [
    planCall,
    // task 1 conversation: turned down, then accepted (search/replace applied), then a green finish
    ...conversation(10, redPrompt(1, "src/a.test.ts", null, "src/a.ts"), [
      { reply: edit("src/a.test.ts", "v1 line\nsecond line\n") }, // 10
      { reply: finish }, // 11 -> turned down (12)
      { reply: patch("src/a.test.ts", "v1 line", "v2 line") }, // 12... wait for verdict ordering
      { reply: finish }, // 13 -> red_passed
      { reply: edit("src/a.ts", "export const a = 1;\n") }, // 14 green
      { reply: finish }, // 15 green finish -> check_failed unit
    ]),
    // task 2 conversation, after task 1 was committed: one accepted finish, no later commit; then two finishes in one attempt
    ...conversation(30, redPrompt(2, "src/b.test.ts", null, "src/b.ts", "\n\nThe previous attempt failed: x"), [
      { reply: edit("src/b.test.ts", "b one\n") }, // 30
      { reply: finish }, // 31 -> red_passed (32)
      { reply: patch("src/b.test.ts", "NOT THERE", "x") }, // 33 cannot be applied
      { reply: finish }, // 34 -> check_failed Red stage
    ]),
    // an old green-only conversation that does not start with the red stage is never a fixture
    ...conversation(50, "Goal: green only", [{ reply: finish }]),
  ];
  const events = [
    { at: t(12.1), kind: "check_failed", detail: "task 1: Red stage: the test only checks fixed values." },
    { at: t(16.1), kind: "red_passed", detail: "task 1: src/a.test.ts fails as expected" },
    { at: t(20.1), kind: "check_failed", detail: "task 1: The unit check failed (bun test src/a.test.ts, exit 1)." },
    { at: t(24), kind: "task_committed", detail: "task 1: 089ec1a" },
    { at: t(32.1), kind: "red_passed", detail: "task 2: src/b.test.ts fails as expected" },
    { at: t(36.1), kind: "check_failed", detail: "task 2: Red stage: the test reads files it may not create." },
    { at: t(50.1), kind: "check_failed", detail: "task 2: The unit check failed (bun test, exit 1)." },
  ];
  // finish calls are at 12, 16, 20 (conv 1), 32, 36 (conv 2); each verdict follows its finish, before the next call
  const job = {
    id: JOB_ID,
    task_rule: "red_green",
    plan: {
      at: t(1),
      tasks: [
        { goal: "Task 1 goal.", files: ["src/a.ts"], scenarios: ["s1"], unit_test_command: "bun test src/a.test.ts", test_file: "src/a.test.ts" },
        { goal: "Task 2 goal.", files: ["src/b.ts", "src/a.ts"], scenarios: ["s2"], unit_test_command: "bun test src/b.test.ts", test_file: "src/b.test.ts" },
      ],
    },
    earlier_plans: [],
    task_splits: [],
    task_stages: [
      { at: t(12.1), task: 0, attempt: 1, stage: "red", result: "failed", detail: "Red stage: x" },
      { at: t(16.1), task: 0, attempt: 2, stage: "red", result: "passed", detail: "ok" },
      { at: t(32.1), task: 1, attempt: 1, stage: "red", result: "passed", detail: "ok" },
      { at: t(36.1), task: 1, attempt: 1, stage: "red", result: "failed", detail: "Red stage: y" },
    ],
    events,
    model_calls: calls,
  };
  writeFileSync(join(run, "jobs", `${JOB_ID}.json`), JSON.stringify(job));
  return run;
}

describe("collectRedTests", () => {
  const run = makeRun(base);
  const fixtures = collectRedTests(run);
  const byId = (id: string) => fixtures.find((f) => f.id === id)!;

  it("makes one fixture per red finish and none for green finishes, with 0-based task numbers like task_stages", () => {
    expect(fixtures.map((f) => f.id)).toEqual([
      `${RUN_ID}__abcdef12__t0-a1`,
      `${RUN_ID}__abcdef12__t0-a2`,
      `${RUN_ID}__abcdef12__t1-a1`,
      `${RUN_ID}__abcdef12__t1-a1-2`,
    ]);
  });

  it("tells accepted from turned down, with the saved reason", () => {
    const down = byId(`${RUN_ID}__abcdef12__t0-a1`);
    expect(down.verdict).toBe("turned down");
    expect(down.reason).toBe("Red stage: the test only checks fixed values.");
    const ok = byId(`${RUN_ID}__abcdef12__t0-a2`);
    expect(ok.verdict).toBe("accepted");
    expect(ok.reason).toBeNull();
  });

  it("rebuilds the text at each finish, applying a search/replace edit once", () => {
    expect(byId(`${RUN_ID}__abcdef12__t0-a1`).text).toBe("v1 line\nsecond line\n");
    expect(byId(`${RUN_ID}__abcdef12__t0-a2`).text).toBe("v2 line\nsecond line\n");
  });

  it("marks an edit that cannot be applied as not recoverable", () => {
    const f = byId(`${RUN_ID}__abcdef12__t1-a1-2`);
    expect(f.text).toBeNull();
    expect(f.missing).toContain("test text not recoverable");
    expect(byId(`${RUN_ID}__abcdef12__t1-a1`).text).toBe("b one\n");
  });

  it("fills task, context and plan-based fields", () => {
    const f = byId(`${RUN_ID}__abcdef12__t0-a2`);
    expect(f).toMatchObject({
      run_id: RUN_ID,
      job_id: JOB_ID,
      task: 0,
      attempt: 2,
      at: t(16),
      test_file: "src/a.test.ts",
      task_files: ["src/a.ts"],
      task_rule: "red_green",
      language: "typescript",
      runner: "bun test",
      file_owners: { "src/b.ts": 2 },
    });
    expect(f.files).toEqual(["kit.test.ts", "package.json", "tsconfig.json"]);
    expect(f.missing).toEqual([]);
  });

  it("names files committed by earlier tasks once a task_committed precedes the finish", () => {
    expect(byId(`${RUN_ID}__abcdef12__t0-a2`).missing).not.toContain("files committed by earlier tasks");
    expect(byId(`${RUN_ID}__abcdef12__t1-a1`).missing).toContain("files committed by earlier tasks");
    expect(byId(`${RUN_ID}__abcdef12__t1-a1`).task_files).toEqual(["src/b.ts"]);
  });

  it("gives auto_label good only when accepted and the task was later committed", () => {
    expect(byId(`${RUN_ID}__abcdef12__t0-a1`).auto_label).toBe("none"); // turned down
    expect(byId(`${RUN_ID}__abcdef12__t0-a2`).auto_label).toBe("good"); // accepted, task 1 committed after
    expect(byId(`${RUN_ID}__abcdef12__t1-a1`).auto_label).toBe("none"); // accepted, task 2 never committed
  });

  it("returns nothing for a folder without job records", () => {
    const empty = join(base, "empty-run");
    mkdirSync(empty, { recursive: true });
    expect(collectRedTests(empty)).toEqual([]);
  });
});

describe("addRedTests", () => {
  it("writes one file per fixture under tests/, is idempotent and never writes label files", () => {
    const evidence = join(base, "evidence");
    mkdirSync(evidence, { recursive: true });
    makeRun(evidence);
    const out = join(base, "out");
    const first = addRedTests(evidence, out);
    expect(first.added).toHaveLength(4);
    expect(first.skipped).toEqual([]);
    expect(readdirSync(join(out, "tests")).sort()).toEqual(first.added.map((id) => `${id}.json`).sort());
    const written = JSON.parse(readFileSync(join(out, "tests", `${first.added[0]}.json`), "utf8"));
    expect(written.id).toBe(first.added[0]);
    expect(readdirSync(out)).toEqual(["tests"]);

    writeFileSync(join(out, "tests", `${first.added[0]}.json`), "{\"id\":\"kept\"}\n");
    const second = addRedTests(evidence, out);
    expect(second.added).toEqual([]);
    expect(second.skipped.sort()).toEqual([...first.added].sort());
    expect(readFileSync(join(out, "tests", `${first.added[0]}.json`), "utf8")).toBe("{\"id\":\"kept\"}\n");
  });

  it("accepts a single run folder as well", () => {
    const run = makeRun(join(base, "single-parent"));
    const r = addRedTests(run, join(base, "out-single"));
    expect(r.added).toHaveLength(4);
  });
});
