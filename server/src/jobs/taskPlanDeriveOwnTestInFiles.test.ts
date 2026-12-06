import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import type { PlanFilesView } from "./planAccept";
import { validatePlan } from "./taskPlan";
import { derivePlanFields } from "./taskPlanDerive";
import { fillRedGreenTestFiles } from "./taskPlanFillTestFile";

// FR238 (1), (3), AC237: a red/green source task whose test file is listed in its files is moved out of files into test_file.

const tempDirs: string[] = [];
const worktree = (): string => {
  const dir = mkdtempSync(join(tmpdir(), "taskPlanDeriveOwnTest-"));
  tempDirs.push(dir);
  return dir;
};

afterAll(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
});

const fakeView = (root: string, existing: string[] = []): PlanFilesView => ({
  root,
  exists: (p) => existing.includes(p),
  readText: () => undefined,
});

/** Allows argv starting with "bun test" or "uv run pytest"; refuses everything else. */
const checkUnitCommand = (argv: string[]): { ok: true } | { ok: false; reason: string } => {
  if (argv.slice(0, 2).join(" ") === "bun test" || argv.slice(0, 3).join(" ") === "uv run pytest") return { ok: true };
  return { ok: false, reason: "Only bun test and uv run pytest are allowed." };
};

const opts = (root: string, runner: string) => ({
  redGreen: true,
  runner,
  files: fakeView(root),
  checkUnitCommand,
});

describe("derivePlanFields moves a test file listed in files into test_file (FR238 (1), (3), AC237)", () => {
  it("M63zzzzzv-AC237a: the App task's own test file is moved out of files, and validatePlan accepts the derived plan", () => {
    const wt = worktree();
    const tasks = [
      {
        goal: "Create the App component with a header and verify it renders correctly",
        files: ["src/App.tsx", "src/App.test.tsx"],
        scenarios: ["Header is displayed on the screen"],
      },
    ];
    const out = derivePlanFields(tasks, opts(wt, "bun test"));
    expect(out.tasks[0]).toEqual({
      goal: "Create the App component with a header and verify it renders correctly",
      files: ["src/App.tsx"],
      scenarios: ["Header is displayed on the screen"],
      test_file: "src/App.test.tsx",
      unit_test_command: "bun test src/App.test.tsx",
    });
    expect(out.changes).toEqual([{ index: 0, test_file: "src/App.test.tsx", unit_test_command: "bun test src/App.test.tsx" }]);
    const checked = validatePlan(
      { tasks: out.tasks },
      { approvedScenarioNames: ["Header is displayed on the screen"], worktreePath: wt, checkUnitCommand, redGreen: true }
    );
    expect(checked.ok).toBe(true);
  });

  it("M63zzzzzv-AC237b: a Python source task's tests/test_<base>.py listed in files is moved into test_file", () => {
    const tasks = [{ goal: "Add farewell", files: ["src/kit/farewell.py", "tests/test_farewell.py"], scenarios: ["S1"] }];
    const out = derivePlanFields(tasks, opts(worktree(), "uv run pytest"));
    expect(out.tasks[0]).toEqual({
      goal: "Add farewell",
      files: ["src/kit/farewell.py"],
      scenarios: ["S1"],
      test_file: "tests/test_farewell.py",
      unit_test_command: "uv run pytest tests/test_farewell.py",
    });
  });

  it("M63zzzzzv-AC237c: two test files, neither the derived name, leave the task as it is (no move)", () => {
    const tasks = [{ goal: "g", files: ["src/a.ts", "src/x.test.ts", "src/y.test.ts"], scenarios: ["S1"] }];
    const out = derivePlanFields(tasks, opts(worktree(), "bun test"));
    const task = out.tasks[0] as Record<string, unknown>;
    expect(task.files).toEqual(["src/a.ts", "src/x.test.ts", "src/y.test.ts"]);
    expect(task.test_file).not.toBe("src/x.test.ts");
    expect(task.test_file).not.toBe("src/y.test.ts");
  });

  it("M63zzzzzv-AC237d: a single non-matching test file is moved into test_file", () => {
    const tasks = [{ goal: "g", files: ["src/a.ts", "tests/other.test.ts"], scenarios: ["S1"] }];
    const out = derivePlanFields(tasks, opts(worktree(), "bun test"));
    expect(out.tasks[0]).toEqual({
      goal: "g",
      files: ["src/a.ts"],
      scenarios: ["S1"],
      test_file: "tests/other.test.ts",
      unit_test_command: "bun test tests/other.test.ts",
    });
  });

  it("M63zzzzzv-AC237e: fillRedGreenTestFiles alone still returns a task whose own test file is in files unchanged", () => {
    const task = { goal: "g", files: ["src/App.tsx", "src/App.test.tsx"], unit_test_command: "", scenarios: ["S1"] };
    const out = fillRedGreenTestFiles([task], { worktreePath: worktree(), runner: "bun test" });
    expect(out.tasks[0]).toBe(task);
    expect(out.changes).toEqual([]);
  });
});
