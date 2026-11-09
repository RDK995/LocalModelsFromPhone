import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { validatePlan } from "./taskPlan";
import { fillRedGreenTestFiles, fillRedGreenReply, testFileAddedDetail } from "./taskPlanFillTestFile";

const tempDirs: string[] = [];
const worktree = (): string => {
  const dir = mkdtempSync(join(tmpdir(), "taskPlanFillTestFile-"));
  tempDirs.push(dir);
  return dir;
};

afterAll(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
});

const task = (over: Record<string, unknown>): Record<string, unknown> => ({
  goal: "g",
  files: ["src/a.ts"],
  unit_test_command: "bun test",
  scenarios: ["S1"],
  test_file: "",
  ...over,
});

describe("fillRedGreenTestFiles (FR178 (1)-(2), AC177 (a)-(c))", () => {
  it("M63zzzh-AC1: fills the eufiln attempt-1 plan so that validatePlan accepts it", () => {
    const wt = worktree();
    const tasks = [
      {
        goal: "g1",
        files: ["package.json", "src/App.tsx"],
        unit_test_command: "bun test",
        scenarios: ["S1"],
        test_file: "kit-placeholder.test.ts",
      },
      { goal: "g2", files: ["src/main.tsx"], unit_test_command: "", scenarios: ["S1"], test_file: "" },
    ];
    const out = fillRedGreenTestFiles(tasks, { worktreePath: wt, runner: "bun test" });
    expect(out.tasks[0]).toEqual({ ...tasks[0], unit_test_command: "bun test kit-placeholder.test.ts" });
    expect(out.tasks[1]).toEqual({ ...tasks[1], test_file: "src/main.test.tsx", unit_test_command: "bun test src/main.test.tsx" });
    expect(out.changes).toEqual([
      { index: 0, unit_test_command: "bun test kit-placeholder.test.ts" },
      { index: 1, test_file: "src/main.test.tsx", unit_test_command: "bun test src/main.test.tsx" },
    ]);
    const checked = validatePlan({ tasks: out.tasks }, { approvedScenarioNames: ["S1"], worktreePath: wt, redGreen: true });
    expect(checked.ok).toBe(true);
  });

  it("M63zzzh-AC1: replaces a not-a-test test_file and swaps the old name in the command", () => {
    const out = fillRedGreenTestFiles(
      [task({ files: ["src/App.tsx"], test_file: "features/steps/ken-menu.steps.ts", unit_test_command: "bun test features/steps/ken-menu.steps.ts" })],
      { worktreePath: worktree(), runner: "bun test" }
    );
    expect(out.tasks[0]).toEqual(task({ files: ["src/App.tsx"], test_file: "src/App.test.tsx", unit_test_command: "bun test src/App.test.tsx" }));
    expect(out.changes).toEqual([{ index: 0, test_file: "src/App.test.tsx", unit_test_command: "bun test src/App.test.tsx" }]);
  });

  it("M63zzzh-AC1: replaces an outside-project test_file with the derived name", () => {
    const out = fillRedGreenTestFiles(
      [task({ files: ["src/app.ts"], test_file: "../outside.test.ts", unit_test_command: "bun test ../outside.test.ts" })],
      { worktreePath: worktree(), runner: "bun test" }
    );
    expect(out.tasks[0]).toEqual(task({ files: ["src/app.ts"], test_file: "src/app.test.ts", unit_test_command: "bun test src/app.test.ts" }));
  });

  it("M63zzzh-AC1: gives a Python task with no test_file tests/test_<base>.py and leaves its command", () => {
    const tasks = [{ goal: "g", files: ["src/kit/farewell.py"], unit_test_command: "uv run pytest tests/test_farewell.py", scenarios: ["S1"] }];
    const out = fillRedGreenTestFiles(tasks, { worktreePath: worktree(), runner: "uv run pytest" });
    expect(out.tasks[0]).toEqual({ ...tasks[0], test_file: "tests/test_farewell.py" });
    expect(out.changes).toEqual([{ index: 0, test_file: "tests/test_farewell.py" }]);
  });

  it("M63zzzh-AC1: appends the test file to a command that is only a runner and flags", () => {
    const out = fillRedGreenTestFiles(
      [task({ files: ["src/a.ts"], test_file: "src/a.test.ts", unit_test_command: "bun test --bail" })],
      { worktreePath: worktree(), runner: "bun test" }
    );
    expect(out.tasks[0]).toEqual(task({ files: ["src/a.ts"], test_file: "src/a.test.ts", unit_test_command: "bun test --bail src/a.test.ts" }));
    expect(out.changes).toEqual([{ index: 0, unit_test_command: "bun test --bail src/a.test.ts" }]);
  });

  it("M63zzzh-AC1: builds an empty Python command from the runner and the derived test file", () => {
    const out = fillRedGreenTestFiles(
      [{ goal: "g", files: ["src/kit/farewell.py"], unit_test_command: "", scenarios: ["S1"], test_file: "" }],
      { worktreePath: worktree(), runner: "uv run pytest" }
    );
    expect(out.tasks[0]).toEqual({
      goal: "g",
      files: ["src/kit/farewell.py"],
      unit_test_command: "uv run pytest tests/test_farewell.py",
      scenarios: ["S1"],
      test_file: "tests/test_farewell.py",
    });
  });

  it("M63zzzh-AC1: strips a leading ./ from the first non-test file before naming", () => {
    const out = fillRedGreenTestFiles([task({ files: ["./src/main.tsx"] })], { worktreePath: worktree(), runner: "bun test" });
    expect((out.tasks[0] as any).test_file).toBe("src/main.test.tsx");
  });

  it("M63zzzh-AC1: testFileAddedDetail names each change with its 1-based task number", () => {
    expect(
      testFileAddedDetail([{ index: 1, test_file: "src/main.test.tsx", unit_test_command: "bun test src/main.test.tsx" }])
    ).toBe("task 2: test_file src/main.test.tsx, command bun test src/main.test.tsx");
    expect(testFileAddedDetail([{ index: 0, unit_test_command: "bun test kit-placeholder.test.ts" }])).toBe(
      "task 1: command bun test kit-placeholder.test.ts"
    );
    expect(testFileAddedDetail([{ index: 2, test_file: "tests/test_x.py" }])).toBe("task 3: test_file tests/test_x.py");
    expect(
      testFileAddedDetail([
        { index: 0, unit_test_command: "bun test kit-placeholder.test.ts" },
        { index: 2, test_file: "tests/test_x.py" },
      ])
    ).toBe("task 1: command bun test kit-placeholder.test.ts; task 3: test_file tests/test_x.py");
  });

  it("M63zzzh-AC1: fillRedGreenReply returns a non-JSON reply untouched with no changes", () => {
    const out = fillRedGreenReply("not json", { worktreePath: worktree(), runner: "bun test" });
    expect(out.reply).toBe("not json");
    expect(out.changes).toEqual([]);
  });

  it("M63zzzh-AC1: fillRedGreenReply fills a JSON reply's tasks", () => {
    const reply = JSON.stringify({ tasks: [{ goal: "g", files: ["src/main.tsx"], unit_test_command: "", scenarios: ["S1"], test_file: "" }] });
    const out = fillRedGreenReply(reply, { worktreePath: worktree(), runner: "bun test" });
    expect(out.reply).toEqual({
      tasks: [{ goal: "g", files: ["src/main.tsx"], unit_test_command: "bun test src/main.test.tsx", scenarios: ["S1"], test_file: "src/main.test.tsx" }],
    });
    expect(out.changes).toEqual([{ index: 0, test_file: "src/main.test.tsx", unit_test_command: "bun test src/main.test.tsx" }]);
  });
});

describe("fillRedGreenTestFiles leaves unchanged (AC177, FR178 (1)-(2))", () => {
  it("M63zzzh-AC2: an already valid task is unchanged", () => {
    const tasks = [task({ files: ["src/a.ts"], test_file: "src/a.test.ts", unit_test_command: "bun test src/a.test.ts" })];
    const out = fillRedGreenTestFiles(tasks, { worktreePath: worktree(), runner: "bun test" });
    expect(out.tasks).toEqual(tasks);
    expect(out.changes).toEqual([]);
  });

  it("M63zzzh-AC2: a config-only task is unchanged", () => {
    const tasks = [task({ files: ["package.json"], test_file: "" })];
    const out = fillRedGreenTestFiles(tasks, { worktreePath: worktree(), runner: "bun test" });
    expect(out.tasks).toEqual(tasks);
    expect(out.changes).toEqual([]);
  });

  it("M63zzzh-AC2: a task whose command names a different test file is unchanged", () => {
    const tasks = [task({ files: ["src/a.ts"], test_file: "src/a.test.ts", unit_test_command: "bun test src/other.test.ts" })];
    const out = fillRedGreenTestFiles(tasks, { worktreePath: worktree(), runner: "bun test" });
    expect(out.tasks).toEqual(tasks);
    expect(out.changes).toEqual([]);
  });

  it("M63zzzh-AC2: a task whose derived test name is one of its own files is unchanged", () => {
    const tasks = [task({ files: ["src/a.ts", "src/a.test.ts"], test_file: "" })];
    const out = fillRedGreenTestFiles(tasks, { worktreePath: worktree(), runner: "bun test" });
    expect(out.tasks).toEqual(tasks);
    expect(out.changes).toEqual([]);
  });

  it("M63zzzh-AC2: a task with only test files is unchanged", () => {
    const tasks = [task({ files: ["src/a.test.ts"], test_file: "" })];
    const out = fillRedGreenTestFiles(tasks, { worktreePath: worktree(), runner: "bun test" });
    expect(out.tasks).toEqual(tasks);
    expect(out.changes).toEqual([]);
  });

  it("M63zzzh-AC2: a malformed entry (missing goal) is left as is", () => {
    const tasks = [{ files: ["src/a.ts"], test_file: "", unit_test_command: "", scenarios: [] }];
    const out = fillRedGreenTestFiles(tasks, { worktreePath: worktree(), runner: "bun test" });
    expect(out.tasks).toEqual(tasks);
    expect(out.changes).toEqual([]);
  });

  it("M63zzzh-AC2: does not mutate its input", () => {
    const tasks = [
      task({ files: ["package.json", "src/App.tsx"], unit_test_command: "bun test", test_file: "kit-placeholder.test.ts" }),
      task({ files: ["src/main.tsx"], unit_test_command: "", test_file: "" }),
      { files: ["src/a.ts"], test_file: "", unit_test_command: "", scenarios: [] },
    ];
    const before = structuredClone(tasks);
    fillRedGreenTestFiles(tasks, { worktreePath: worktree(), runner: "bun test" });
    expect(tasks).toEqual(before);
  });
});
