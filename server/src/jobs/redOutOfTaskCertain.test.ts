import { describe, it, expect } from "bun:test";
import { outOfTaskPaths } from "./redTestShape";
import { outOfTaskReason, outOfTaskVerdict } from "./redRules";
import { redContentCheck } from "./redRules";

// FR197 (1), (2), (5): the certain-only out-of-task rule.
const TEST = "src/lib/x.test.ts";
const TASK = ["src/lib/x.ts", TEST];
const none = () => false;

describe("outOfTaskVerdict (FR197, AC196(a)-(c))", () => {
  it("turns the test down for a path that climbs out of the project", () => {
    const v = outOfTaskVerdict(TEST, ["../../../../secret.ts"], TASK);
    expect(v.reason).toBe(outOfTaskReason(TEST, ["../../../../secret.ts"], TASK));
    expect(v.warned).toEqual([]);
  });

  it("turns the test down for a path owned by another task and names the task", () => {
    const owners = new Map([["src/other.ts", 2]]);
    const v = outOfTaskVerdict(TEST, ["src/other.ts"], TASK, owners);
    expect(v.reason).toBe(outOfTaskReason(TEST, ["src/other.ts"], TASK, owners));
    expect(v.reason).toContain(" (they belong to task 2)");
  });

  it("turns the test down for a later job's path and names the job", () => {
    const later = new Map([["src/later.ts", 3]]);
    const v = outOfTaskVerdict(TEST, ["src/later.ts"], TASK, undefined, later);
    expect(v.reason).toBe(
      outOfTaskReason(TEST, ["src/later.ts"], TASK).replace(". Test only", " (they belong to job 3). Test only"),
    );
  });

  it("puts the job bracket after the task bracket", () => {
    const owners = new Map([["src/a.ts", 2]]);
    const later = new Map([["src/b.ts", 4], ["src/c.ts", 5]]);
    const v = outOfTaskVerdict(TEST, ["src/a.ts", "src/b.ts", "src/c.ts"], TASK, owners, later);
    expect(v.reason).toContain("may not create (they belong to task 2) (they belong to job 4, job 5). Test only this task's files: ");
  });

  it("never turns the test down for this task's own file under any spelling, even when listed elsewhere", () => {
    const owners = new Map([["src/lib/x.ts", 2], ["x.ts", 2]]);
    const later = new Map([["src/lib/x.ts", 3], ["x.ts", 3]]);
    for (const p of ["./src/lib/x.ts", "/src/lib/x.ts", "src/lib/x.ts", "./x.ts", "x.ts", "../lib/x.ts"]) {
      const v = outOfTaskVerdict(TEST, [p], TASK, owners, later);
      expect(v.reason).toBeNull();
      // Packet clarification (attempt 4): every flagged path that is not certain is a warning, task files included.
      expect(v.warned).toEqual([p]);
    }
  });

  it("turns the test down for paths that climb out from the test's folder or are machine paths", () => {
    for (const p of ["../../../secret.ts", "/Users/me/secret.ts", "~/secret.ts"]) {
      const v = outOfTaskVerdict(TEST, [p], TASK);
      expect(v.reason).toBe(outOfTaskReason(TEST, [p], TASK));
      expect(v.warned).toEqual([]);
    }
  });

  it("keeps certain paths out of warned and warns for the rest in input order", () => {
    const owners = new Map([["src/other.ts", 2]]);
    const v = outOfTaskVerdict(TEST, ["src/missing.ts", "src/other.ts", "x.ts", "src/missing.ts"], TASK, owners);
    expect(v.reason).toBe(outOfTaskReason(TEST, ["src/other.ts"], TASK, owners));
    expect(v.warned).toEqual(["src/missing.ts", "x.ts"]);
  });

  it("does not turn down a bare base name of a task file in another folder, and warns for it", () => {
    const test = "src/__tests__/App.test.tsx";
    const later = new Map([["App.css", 2]]);
    const v = outOfTaskVerdict(test, ["App.css"], ["src/App.css", test], undefined, later);
    expect(v.reason).toBeNull();
    expect(v.warned).toEqual(["App.css"]);
  });

  it("warns for an unowned missing path and a literal that may not be a path", () => {
    const v = outOfTaskVerdict(TEST, ["src/missing.ts", "Node.js", "src/missing.ts"], TASK);
    expect(v.reason).toBeNull();
    expect(v.warned).toEqual(["src/missing.ts", "Node.js"]);
  });

  it("warns, not rejects, for names that resolve to a task file from the root, the test folder or next to the test", () => {
    const owners = new Map([["lib/x.ts", 2], ["x.ts", 2], ["../lib/x.ts", 2]]);
    const later = new Map([["lib/x.ts", 3], ["x.ts", 3], ["../lib/x.ts", 3]]);
    // From the root ("lib/x.ts" is a task file), from the test's folder ("../lib/x.ts") and bare next to the test ("x.ts").
    const v = outOfTaskVerdict(TEST, ["lib/x.ts", "../lib/x.ts", "x.ts"], ["src/lib/x.ts", TEST, "lib/x.ts"], owners, later);
    expect(v.reason).toBeNull();
    expect(v.warned).toEqual(["lib/x.ts", "../lib/x.ts", "x.ts"]);
    const w = outOfTaskVerdict(TEST, ["x.ts"], TASK);
    expect(w.reason).toBeNull();
    expect(w.warned).toEqual(["x.ts"]);
  });

  it("reports task files as dropped like outOfTaskDecision", () => {
    expect(outOfTaskVerdict(TEST, ["src/lib/x.ts"], TASK).dropped).toEqual(["src/lib/x.ts"]);
  });
});

describe("redContentCheck with outOfTask certain_only (FR197)", () => {
  const run = (source: string, extra: Record<string, unknown> = {}) =>
    redContentCheck({ testFile: TEST, source, taskFiles: TASK, exists: none, ...extra });
  const body = (literal: string) =>
    `import { f } from "./x";\nimport { readFileSync } from "fs";\nit("a", () => { expect(f(readFileSync("${literal}", "utf8"))).toBe(1); });\n`;

  it("flags the literals the checks are about (sanity)", () => {
    expect(outOfTaskPaths(TEST, body("src/missing.ts"), TASK, none)).toContain("src/missing.ts");
    expect(outOfTaskPaths(TEST, body("Node.js"), TASK, none)).toContain("Node.js");
  });

  it("warns for an unowned missing path and a non-path literal; reason null", () => {
    for (const lit of ["src/missing.ts", "Node.js"]) {
      const r = run(body(lit), { outOfTask: "certain_only" });
      expect(r.reason).toBeNull();
      expect(r.outOfTaskWarnings).toEqual([lit]);
    }
  });

  it("turns down a path owned by another task", () => {
    const owners = new Map([["src/other.ts", 2]]);
    const r = run(body("src/other.ts"), { outOfTask: "certain_only", fileOwners: owners });
    expect(r.reason).toBe(outOfTaskReason(TEST, ["src/other.ts"], TASK, owners));
    expect(r.reason).toContain("(they belong to task 2)");
    expect(r.outOfTaskWarnings).toBeUndefined();
  });

  it("turns down a path in a later job and names the job", () => {
    const later = new Map([["src/later.ts", 3]]);
    const r = run(body("src/later.ts"), { outOfTask: "certain_only", laterJobFiles: later });
    expect(r.reason).toContain("(they belong to job 3). Test only this task's files: ");
  });

  it("turns down a path that climbs out of the project", () => {
    // outOfTaskPaths never flags a climbing literal (it is not a project path), so through redContentCheck the climbing
    // path is caught first by correctClimbingPaths (FR189), which turns the test down before the out-of-task verdict runs.
    const source = `import { f } from "./x";\nimport { join } from "path";\nimport { readFileSync } from "fs";\nit("a", () => { expect(f(readFileSync(join(import.meta.dir, "../../../../secret.ts"), "utf8"))).toBe(1); });\n`;
    const r = run(source, { outOfTask: "certain_only" });
    expect(r.reason).not.toBeNull();
    expect(r.reason).toContain("points outside the project");
    expect(r.outOfTaskWarnings).toBeUndefined();
  });

  it("warns for a task file the check flags from the root that is a task file from the test's folder, even when a later job lists it", () => {
    const tasks = [...TASK, "src/lib/fixtures/a.json"];
    const later = new Map([["fixtures/a.json", 3], ["src/lib/fixtures/a.json", 3]]);
    // "fixtures/a.json" is flagged (read from the root it is missing) but read from the test's folder it is a task file.
    const source = body("fixtures/a.json");
    expect(outOfTaskPaths(TEST, source, tasks, none)).toEqual(["fixtures/a.json"]);
    const r = redContentCheck({ testFile: TEST, source, taskFiles: tasks, exists: none, outOfTask: "certain_only", laterJobFiles: later });
    expect(r.reason).toBeNull();
    expect(r.outOfTaskCheckerFault).toEqual(["fixtures/a.json"]);
    expect(r.outOfTaskWarnings).toEqual(["fixtures/a.json"]);
  });

  it("does not turn down this task's own file even when a later job lists it", () => {
    const later = new Map([["src/lib/x.ts", 3], ["x.ts", 3]]);
    for (const lit of ["./x.ts", "x.ts", "/src/lib/x.ts"]) {
      const r = run(body(lit), { outOfTask: "certain_only", laterJobFiles: later });
      expect(r.reason).toBeNull();
    }
  });

  it("without the option the unowned missing path is turned down and there are no warnings", () => {
    const r = run(body("src/missing.ts"));
    expect(r.reason).toBe(outOfTaskReason(TEST, ["src/missing.ts"], TASK));
    expect(r.outOfTaskWarnings).toBeUndefined();
  });
});

// M63zzzzb T2 (FR197 (1), (2), (5)): later jobs' files, and the warnings carried by checkRedStage.
import { laterJobFileOwners } from "./redTestShape";
import { checkRedStage } from "./taskRedGreen";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

describe("laterJobFileOwners (FR197 (5))", () => {
  it("maps every whole path token of each later request to its job number, the first job winning", () => {
    const m = laterJobFileOwners(
      ["Add `server/index.ts`, then edit src/api/users.ts.", "Style App.css (and src/api/users.ts again)", "Use (\"src/b/c.tsx\")!"],
      3,
    );
    expect(m.get("server/index.ts")).toBe(3);
    expect(m.get("src/api/users.ts")).toBe(3);
    expect(m.get("App.css")).toBe(4);
    expect(m.get("src/b/c.tsx")).toBe(5);
  });

  it("ignores words that are not paths and gives an empty map for no requests", () => {
    expect(laterJobFileOwners([], 2).size).toBe(0);
    const m = laterJobFileOwners(["Make it work, e.g. for v1.2 and the 3.5 case. Fast!"], 2);
    expect(m.size).toBe(0);
  });

  it("makes keys canonical", () => {
    expect(laterJobFileOwners(["edit ./src/a.ts now"], 2).get("src/a.ts")).toBe(2);
  });
});

describe("checkRedStage carries outOfTaskWarnings (FR197 (2))", () => {
  const base = mkdtempSync(join(tmpdir(), "red-oot-warn-"));
  const wt = join(base, "wt");
  mkdirSync(join(wt, "src", "lib"), { recursive: true });
  const git = (...a: string[]) => Bun.spawnSync(["git", ...a], { cwd: wt });
  git("init", "-q");
  git("config", "user.email", "t@t");
  git("config", "user.name", "t");
  writeFileSync(join(wt, "src/lib/x.ts"), "export const x = 1;\n");
  git("add", "-A");
  git("commit", "-q", "-m", "base");
  writeFileSync(
    join(wt, TEST),
    `import { expect, test } from "bun:test";\nimport { readFileSync } from "fs";\nimport { x } from "./x.ts";\n\ntest("reads", () => {\n  expect(x + readFileSync("config/unowned.json", "utf-8").length).toBe(5);\n});\n`,
  );
  const input = { worktree: wt, testFile: TEST, unitTestCommand: `bun test ${TEST}`, commands: { unit_test: "bun test" } as never, language: "typescript" as const, lintFile: "", taskFiles: TASK };

  it("lets the test through with the warning when certain_only is on", async () => {
    const r = await checkRedStage({ ...input, outOfTask: "certain_only" });
    expect(r.ok).toBe(true);
    expect(r.outOfTaskWarnings).toEqual(["config/unowned.json"]);
  }, 120000);

  it("turns it down naming the later job, and carries the warnings of the rest", async () => {
    const r = await checkRedStage({ ...input, outOfTask: "certain_only", laterJobFiles: new Map([["config/unowned.json", 4]]) });
    expect(r.ok).toBe(false);
    expect(r.reason).toContain(" (they belong to job 4)");
  }, 120000);

  it("without the new inputs behaves as before: turned down, no warnings", async () => {
    const r = await checkRedStage(input);
    expect(r.ok).toBe(false);
    expect(r.outOfTaskWarnings).toBeUndefined();
    rmSync(base, { recursive: true, force: true });
  }, 120000);
});
