import { afterAll, describe, expect, it } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addRunReplies, collectPlanReplies } from "./plan-replay-collect";

/** M63zzzi-T2 / FR179 (1): the collector of saved plan and split replies, tested on a fake run folder. */

const base = mkdtempSync(join(tmpdir(), "plan-replay-collect-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const JOB_ID = "abcdef12-0000-4000-8000-000000000000";
const SENTENCE = " The unit test command must start with one of these allowed commands (a test file or flags may follow): bun test, bun run test.";
const SCENARIOS = [
  { name: "adds one", label: "new", given: "g", when: "w", then: "t" },
  { name: "old works", label: "keeps_working", given: "g", when: "w", then: "t" },
];
const FILES = ["package.json", "src/a.ts", "src/a.test.ts"];

const planUser = `The owner's request:\nr\n\nThe approved scenarios (the feature file):\nF\n\nEvery approved scenario, with its label:\n- "adds one" (new)\n- "old works" (keeps working)\nEach one must be listed.\n\nThe files in the project:\n${FILES.join("\n")}\n\nYour previous plan was rejected for these reasons; plan again and fix every one:\n- x`;
const parent = { goal: "g", files: ["src/a.ts"], scenarios: ["adds one", "old works"] };
const splitUser = `The owner's request:\nr\n\nThe task that keeps failing:\n${JSON.stringify(parent, null, 2)}\n\nIts last failure: boom\nout`;
const call = (step: string, at: string, user: string, outcome = "ok") => ({
  at, step, outcome, reply: `reply@${at}`, ...(outcome === "ok" ? {} : { detail: "bad" }),
  request: { messages: [{ role: "system", content: `You do things.${SENTENCE} More.` }, { role: "user", content: user }], format: {} },
});

function makeRun(root: string, runId: string): string {
  const run = join(root, runId);
  mkdirSync(join(run, "jobs"), { recursive: true });
  const job = {
    id: JOB_ID,
    task_rule: "red_green",
    approved_scenarios: { proposal: { scenarios: SCENARIOS } },
    events: [{ at: "2026-01-01T00:00:10.000Z", kind: "task_committed" }],
    model_calls: [
      call("plan", "2026-01-01T00:00:01.000Z", planUser, "invalid"),
      call("split", "2026-01-01T00:00:05.000Z", splitUser),
      call("chat", "2026-01-01T00:00:06.000Z", "ignored"),
      call("split", "2026-01-01T00:00:20.000Z", splitUser),
    ],
  };
  writeFileSync(join(run, "jobs", `${JOB_ID}.json`), JSON.stringify(job));
  return run;
}

describe("collectPlanReplies", () => {
  const run = makeRun(base, "2026-01-01T00-00-00-000Z-abc123");
  const fixtures = collectPlanReplies(run);

  it("makes one fixture per plan or split call, ignoring other calls", () => {
    expect(fixtures.map((f) => f.id)).toEqual([
      "2026-01-01T00-00-00-000Z-abc123__abcdef12__plan-1",
      "2026-01-01T00-00-00-000Z-abc123__abcdef12__split-1",
      "2026-01-01T00-00-00-000Z-abc123__abcdef12__split-2",
    ]);
  });

  it("fills the plan fixture", () => {
    const f = fixtures[0];
    expect(f.run_id).toBe("2026-01-01T00-00-00-000Z-abc123");
    expect(f.job_id).toBe(JOB_ID);
    expect(f.step).toBe("plan");
    expect(f.outcome).toBe("invalid");
    expect(f.detail).toBe("bad");
    expect(f.reply).toBe("reply@2026-01-01T00:00:01.000Z");
    expect(f.context.task_rule).toBe("red_green");
    expect(f.context.language).toBe("typescript");
    expect(f.context.allowed_unit_commands).toEqual(["bun test", "bun run test"]);
    expect(f.context.approved_scenario_names).toEqual(["adds one", "old works"]);
    expect(f.context.files).toEqual(FILES);
    expect("parent_task" in f.context).toBe(false);
    expect(f.missing).toEqual(["tsconfig.json content"]);
  });

  it("gives a split before any commit the plan's files", () => {
    const f = fixtures[1];
    expect(f.context.parent_task).toEqual(parent);
    expect(f.context.approved_scenario_names).toEqual(parent.scenarios);
    expect(f.context.files).toEqual(FILES);
    expect(f.context.language).toBe("typescript");
    expect(f.missing).toEqual(["tsconfig.json content"]);
  });

  it("names the missing files for a split after a commit", () => {
    const f = fixtures[2];
    expect(f.context.files).toBeNull();
    expect(f.context.language).toBeNull();
    expect(f.missing).toEqual(["language", "files committed by earlier tasks", "tsconfig.json content"]);
  });
});

describe("addRunReplies", () => {
  it("is idempotent and leaves existing files byte-unchanged", () => {
    const run = makeRun(base, "2026-01-02T00-00-00-000Z-def456");
    const out = join(base, "out");
    const first = addRunReplies(run, out);
    expect(first.added.length).toBe(3);
    expect(first.existing).toEqual([]);
    const files = readdirSync(join(out, "replies")).sort();
    expect(files.length).toBe(3);
    const before = files.map((n) => readFileSync(join(out, "replies", n), "utf8"));
    expect(before[0].endsWith("}\n")).toBe(true);
    const second = addRunReplies(run, out);
    expect(second.added).toEqual([]);
    expect(second.existing.length).toBe(3);
    expect(files.map((n) => readFileSync(join(out, "replies", n), "utf8"))).toEqual(before);
  });

  it("works through the CLI", () => {
    const ev = join(base, "ev");
    mkdirSync(ev);
    makeRun(ev, "2026-01-03T00-00-00-000Z-ghi789");
    const out = join(base, "cli-out");
    const r = spawnSync("bun", ["run", join(import.meta.dir, "plan-replay-collect.ts"), "--evidence", ev, "--out", out], { encoding: "utf8" });
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("wrote 3");
    expect(readdirSync(join(out, "replies")).length).toBe(3);
  });
});
