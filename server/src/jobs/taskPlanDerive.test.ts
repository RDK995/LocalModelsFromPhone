import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import type { PlanFilesView } from "./planAccept";
import { PLAN_FORM_SCHEMA, PLAN_SCHEMA, RED_GREEN_PLAN_SCHEMA, validatePlan } from "./taskPlan";
import { derivePlanFields, derivePlanReply, derivedFieldsDetail } from "./taskPlanDerive";

const tempDirs: string[] = [];
const worktree = (): string => {
  const dir = mkdtempSync(join(tmpdir(), "taskPlanDerive-"));
  tempDirs.push(dir);
  return dir;
};

afterAll(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
});

/** A fake view: `existing` are the paths on disk. */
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

const opts = (root: string, over: Partial<Parameters<typeof derivePlanFields>[1]> = {}) => ({
  redGreen: false,
  runner: "bun test",
  files: fakeView(root),
  checkUnitCommand,
  ...over,
});

describe("PLAN_FORM_SCHEMA (FR180 (1), AC179 (a))", () => {
  it("M63zzzj-AC179a: has the outer shape of PLAN_SCHEMA with a task of goal, files and scenarios only", () => {
    expect(PLAN_FORM_SCHEMA.type).toBe("object");
    expect(PLAN_FORM_SCHEMA.required).toEqual(["tasks"]);
    expect(PLAN_FORM_SCHEMA.additionalProperties).toBe(false);
    const tasks = (PLAN_FORM_SCHEMA.properties as any).tasks;
    expect(tasks.type).toBe("array");
    expect(tasks.minItems).toBe(1);
    const item = tasks.items;
    expect(item.type).toBe("object");
    expect(item.additionalProperties).toBe(false);
    expect(item.required).toEqual(["goal", "files", "scenarios"]);
    expect(Object.keys(item.properties).sort()).toEqual(["files", "goal", "scenarios"]);
    expect(item.properties.goal).toEqual({ type: "string" });
    expect(item.properties.files).toEqual({ type: "array", items: { type: "string" }, minItems: 1, maxItems: 2 });
    expect(item.properties.scenarios).toEqual({ type: "array", items: { type: "string" } });
  });

  it("M63zzzj-AC179a: PLAN_SCHEMA and RED_GREEN_PLAN_SCHEMA still require unit_test_command (and test_file)", () => {
    const planItem = (PLAN_SCHEMA.properties as any).tasks.items;
    expect(planItem.required).toEqual(["goal", "files", "unit_test_command", "scenarios"]);
    expect(planItem.properties.unit_test_command).toEqual({ type: "string" });
    const rgItem = (RED_GREEN_PLAN_SCHEMA.properties as any).tasks.items;
    expect(rgItem.required).toEqual(["goal", "files", "unit_test_command", "scenarios", "test_file"]);
  });
});

describe("derivePlanFields red/green source task (FR180 (3) d, AC179 (b))", () => {
  it("M63zzzj-AC179b: a goal/files/scenarios-only task gets src/greet.test.ts and its command, and validatePlan accepts it", () => {
    const wt = worktree();
    const tasks = [{ goal: "Add greet", files: ["src/greet.ts"], scenarios: ["S1"] }];
    const out = derivePlanFields(tasks, opts(wt, { redGreen: true }));
    expect(out.tasks[0]).toEqual({
      goal: "Add greet",
      files: ["src/greet.ts"],
      scenarios: ["S1"],
      test_file: "src/greet.test.ts",
      unit_test_command: "bun test src/greet.test.ts",
    });
    expect(out.changes).toEqual([{ index: 0, test_file: "src/greet.test.ts", unit_test_command: "bun test src/greet.test.ts" }]);
    const checked = validatePlan(
      { tasks: out.tasks },
      { approvedScenarioNames: ["S1"], worktreePath: wt, checkUnitCommand, redGreen: true }
    );
    expect(checked.ok).toBe(true);
  });

  it("M63zzzj-AC179b: a usable supplied test_file and command are kept with no change", () => {
    const tasks = [
      { goal: "g", files: ["src/greet.ts"], scenarios: ["S1"], test_file: "src/greet.test.ts", unit_test_command: "bun test src/greet.test.ts" },
    ];
    const out = derivePlanFields(tasks, opts(worktree(), { redGreen: true }));
    expect(out.tasks[0]).toBe(tasks[0]);
    expect(out.changes).toEqual([]);
  });

  it("M63zzzj-AC179b: a refused command is replaced with the runner and the test file", () => {
    const tasks = [
      { goal: "g", files: ["src/greet.ts"], scenarios: ["S1"], test_file: "src/greet.test.ts", unit_test_command: "npx jest src/greet.test.ts" },
    ];
    const out = derivePlanFields(tasks, opts(worktree(), { redGreen: true }));
    expect((out.tasks[0] as any).unit_test_command).toBe("bun test src/greet.test.ts");
    expect((out.tasks[0] as any).test_file).toBe("src/greet.test.ts");
    expect(out.changes).toEqual([{ index: 0, unit_test_command: "bun test src/greet.test.ts" }]);
  });

  it("M63zzzj-AC179b: a command naming a different test file is replaced with the runner and the task's test file", () => {
    const tasks = [
      { goal: "g", files: ["src/greet.ts"], scenarios: ["S1"], test_file: "src/greet.test.ts", unit_test_command: "bun test src/other.test.ts" },
    ];
    const out = derivePlanFields(tasks, opts(worktree(), { redGreen: true }));
    expect((out.tasks[0] as any).unit_test_command).toBe("bun test src/greet.test.ts");
    expect(out.changes).toEqual([{ index: 0, unit_test_command: "bun test src/greet.test.ts" }]);
  });

  it("M63zzzj-AC179b: a Python file gets tests/test_greet.py and a command that runs it, and validatePlan accepts it", () => {
    const wt = worktree();
    const tasks = [{ goal: "g", files: ["greet.py"], scenarios: ["S1"] }];
    const out = derivePlanFields(tasks, opts(wt, { redGreen: true, runner: "uv run pytest" }));
    expect(out.tasks[0]).toEqual({
      goal: "g",
      files: ["greet.py"],
      scenarios: ["S1"],
      test_file: "tests/test_greet.py",
      unit_test_command: "uv run pytest tests/test_greet.py",
    });
    expect(out.changes).toEqual([{ index: 0, test_file: "tests/test_greet.py", unit_test_command: "uv run pytest tests/test_greet.py" }]);
    const checked = validatePlan(
      { tasks: out.tasks },
      { approvedScenarioNames: ["S1"], worktreePath: wt, checkUnitCommand, redGreen: true }
    );
    expect(checked.ok).toBe(true);
  });

  it("M63zzzj-AC179b: a task whose files are all test files gets no test_file and is returned unchanged", () => {
    const tasks = [{ goal: "g", files: ["src/greet.test.ts"], unit_test_command: "bun test src/greet.test.ts", scenarios: ["S1"] }];
    const out = derivePlanFields(tasks, opts(worktree(), { redGreen: true }));
    expect(out.tasks[0]).toBe(tasks[0]);
    expect(out.changes).toEqual([]);
  });

  it("M63zzzj-AC179b: with no test file derivable, a missing or non-string command still becomes \"\" and is recorded", () => {
    const tasks = [
      { goal: "g", files: ["src/greet.test.ts"], scenarios: ["S1"] },
      { goal: "g", files: ["src/other.test.ts"], unit_test_command: 7, scenarios: ["S1"] },
    ];
    const out = derivePlanFields(tasks, opts(worktree(), { redGreen: true }));
    expect((out.tasks[0] as any).unit_test_command).toBe("");
    expect((out.tasks[1] as any).unit_test_command).toBe("");
    expect(out.changes).toEqual([{ index: 0, unit_test_command: "" }, { index: 1, unit_test_command: "" }]);
  });
});

describe("derivePlanFields config-only task in a red/green job (FR180 (3) e)", () => {
  it("M63zzzj-AC179b: a non-empty test_file becomes \"\" and a refused command becomes \"\"", () => {
    const tasks = [{ goal: "g", files: ["tsconfig.json"], scenarios: ["S1"], test_file: "src/x.test.ts", unit_test_command: "npx tsc" }];
    const out = derivePlanFields(tasks, opts(worktree(), { redGreen: true }));
    expect(out.tasks[0]).toEqual({ goal: "g", files: ["tsconfig.json"], scenarios: ["S1"], test_file: "", unit_test_command: "" });
    expect(out.changes).toEqual([{ index: 0, test_file: "", unit_test_command: "" }]);
  });

  it("M63zzzj-AC179b: an absent test_file stays absent, and a usable command is kept", () => {
    const tasks = [{ goal: "g", files: ["tsconfig.json"], scenarios: ["S1"], unit_test_command: "bun test" }];
    const out = derivePlanFields(tasks, opts(worktree(), { redGreen: true }));
    expect(out.tasks[0]).toBe(tasks[0]);
    expect("test_file" in (out.tasks[0] as object)).toBe(false);
    expect(out.changes).toEqual([]);
  });
});

describe("derivePlanFields job without the red/green rule (FR180 (3) f, g)", () => {
  it("M63zzzj-AC179c: a missing command becomes \"\" and is recorded; no test_file is added", () => {
    const tasks = [{ goal: "g", files: ["src/greet.ts"], scenarios: ["S1"] }];
    const out = derivePlanFields(tasks, opts(worktree()));
    expect(out.tasks[0]).toEqual({ goal: "g", files: ["src/greet.ts"], scenarios: ["S1"], unit_test_command: "" });
    expect("test_file" in (out.tasks[0] as object)).toBe(false);
    expect(out.changes).toEqual([{ index: 0, unit_test_command: "" }]);
  });

  it("M63zzzj-AC179c: a refused command becomes \"\"", () => {
    const tasks = [{ goal: "g", files: ["src/greet.ts"], scenarios: ["S1"], unit_test_command: "npx jest" }];
    const out = derivePlanFields(tasks, opts(worktree()));
    expect((out.tasks[0] as any).unit_test_command).toBe("");
    expect(out.changes).toEqual([{ index: 0, unit_test_command: "" }]);
  });

  it("M63zzzj-AC179c: a usable command is kept with no change", () => {
    const tasks = [{ goal: "g", files: ["src/greet.ts"], scenarios: ["S1"], unit_test_command: "bun test" }];
    const out = derivePlanFields(tasks, opts(worktree()));
    expect(out.tasks[0]).toBe(tasks[0]);
    expect(out.changes).toEqual([]);
  });

  it("M63zzzj-AC179c: a command naming an absent test file that is not the task's own becomes \"\"", () => {
    const tasks = [{ goal: "g", files: ["src/greet.ts"], scenarios: ["S1"], unit_test_command: "bun test src/missing.test.ts" }];
    const out = derivePlanFields(tasks, opts(worktree()));
    expect((out.tasks[0] as any).unit_test_command).toBe("");
    expect(out.changes).toEqual([{ index: 0, unit_test_command: "" }]);
  });

  it("M63zzzj-AC179c: a command naming a test file that exists on disk is kept", () => {
    const tasks = [{ goal: "g", files: ["src/greet.ts"], scenarios: ["S1"], unit_test_command: "bun test src/known.test.ts" }];
    const out = derivePlanFields(tasks, { ...opts(worktree()), files: fakeView("/w", ["src/known.test.ts"]) });
    expect(out.tasks[0]).toBe(tasks[0]);
    expect(out.changes).toEqual([]);
  });

  it("M63zzzj-AC179c: trackedFiles decides existence instead of the disk", () => {
    const wt = worktree();
    const everyFileOnDisk = fakeView(wt, ["src/known.test.ts", "src/unknown.test.ts"]);
    const tracked = new Set(["src/known.test.ts"]);
    const tasks = [
      { goal: "g", files: ["src/greet.ts"], scenarios: ["S1"], unit_test_command: "bun test ./src/known.test.ts" },
      { goal: "g2", files: ["src/greet.ts"], scenarios: ["S2"], unit_test_command: "bun test src/unknown.test.ts" },
    ];
    const out = derivePlanFields(tasks, { ...opts(wt), files: everyFileOnDisk, trackedFiles: tracked });
    expect(out.tasks[0]).toBe(tasks[0]);
    expect((out.tasks[1] as any).unit_test_command).toBe("");
    expect(out.changes).toEqual([{ index: 1, unit_test_command: "" }]);
  });
});

describe("derivePlanFields input and passthrough (FR180 (2), AC179 (d))", () => {
  it("M63zzzj-AC179d: never mutates its input", () => {
    const tasks: unknown[] = [
      { goal: "a", files: ["src/a.ts"], scenarios: ["S1"] },
      { goal: "b", files: ["tsconfig.json"], scenarios: ["S1"], test_file: "src/b.test.ts", unit_test_command: "npx tsc" },
      { goal: "c", files: ["src/c.ts"], scenarios: ["S1"], test_file: "src/c.test.ts", unit_test_command: "npx jest" },
    ];
    const before = structuredClone(tasks);
    derivePlanFields(tasks, opts(worktree(), { redGreen: true }));
    expect(tasks).toEqual(before);
  });

  it("M63zzzj-AC179d: returns tasks that are not well formed unchanged", () => {
    const bad = { goal: "  ", files: ["src/a.ts"], scenarios: [] };
    const notObject = "a string";
    const out = derivePlanFields([bad, notObject], opts(worktree(), { redGreen: true }));
    expect(out.tasks[0]).toBe(bad);
    expect(out.tasks[1]).toBe(notObject);
    expect(out.changes).toEqual([]);
  });
});

describe("derivePlanReply (FR180 (2))", () => {
  it("M63zzzj-AC179d: a reply that is not JSON comes back as the string with no changes", () => {
    const reply = "Here is the plan: not JSON";
    expect(derivePlanReply(reply, opts(worktree(), { redGreen: true }))).toEqual({ reply, changes: [] });
  });

  it("M63zzzj-AC179d: a reply without a tasks array comes back as the string with no changes", () => {
    const reply = JSON.stringify({ plan: [] });
    expect(derivePlanReply(reply, opts(worktree(), { redGreen: true }))).toEqual({ reply, changes: [] });
  });

  it("M63zzzj-AC179d: a JSON reply comes back with its tasks derived and the other keys kept", () => {
    const wt = worktree();
    const reply = JSON.stringify({ tasks: [{ goal: "g", files: ["src/greet.ts"], scenarios: ["S1"] }] });
    const out = derivePlanReply(reply, opts(wt, { redGreen: true }));
    expect(out.reply).toEqual({
      tasks: [
        { goal: "g", files: ["src/greet.ts"], scenarios: ["S1"], test_file: "src/greet.test.ts", unit_test_command: "bun test src/greet.test.ts" },
      ],
    });
    expect(out.changes).toEqual([{ index: 0, test_file: "src/greet.test.ts", unit_test_command: "bun test src/greet.test.ts" }]);
  });
});

describe("derivedFieldsDetail (FR180 (2))", () => {
  it("M63zzzj-AC179d: formats each change with its 1-based task number, as testFileAddedDetail does", () => {
    expect(derivedFieldsDetail([{ index: 1, test_file: "src/main.test.tsx", unit_test_command: "bun test src/main.test.tsx" }])).toBe(
      "task 2: test_file src/main.test.tsx, command bun test src/main.test.tsx"
    );
    expect(derivedFieldsDetail([{ index: 2, test_file: "tests/test_x.py" }])).toBe("task 3: test_file tests/test_x.py");
  });

  it("M63zzzj-AC179d: writes an empty command as the project's own unit tests", () => {
    expect(derivedFieldsDetail([{ index: 0, unit_test_command: "" }])).toBe("task 1: command (the project's own unit tests)");
  });

  it("M63zzzj-AC179d: writes a test_file change to \"\" as `test_file \"\"` with no trailing space", () => {
    expect(derivedFieldsDetail([{ index: 0, test_file: "" }])).toBe('task 1: test_file ""');
    expect(derivedFieldsDetail([{ index: 0, test_file: "", unit_test_command: "" }])).toBe(
      'task 1: test_file "", command (the project\'s own unit tests)'
    );
  });

  it("M63zzzj-AC179d: joins several changes with \"; \"", () => {
    expect(
      derivedFieldsDetail([
        { index: 0, unit_test_command: "" },
        { index: 2, test_file: "tests/test_x.py", unit_test_command: "uv run pytest tests/test_x.py" },
      ])
    ).toBe("task 1: command (the project's own unit tests); task 3: test_file tests/test_x.py, command uv run pytest tests/test_x.py");
  });
});

describe("derivePlanFields: another task's file path in a goal (FR182 (3), AC181 (d); withdrawn by FR224: kept as written)", () => {
  const task = (goal: string, files: string[]) => ({ goal, files, scenarios: ["s"], unit_test_command: "" });
  const run = (tasks: unknown[]) => derivePlanFields(tasks, opts(worktree()));

  it("M63zzzl-AC3 / FR224: keeps other tasks' files of the same job in a goal and records no goal change (the tbjuyo plan)", () => {
    const tasks = [
      task("Add React dependencies to package.json and create the entry point files (index.html, vite.config.ts, src/main.tsx) to wire up the React app.", ["package.json", "index.html"]),
      task("Configure vite.", ["vite.config.ts"]),
      task("Mount the app.", ["src/main.tsx", "tsconfig.json"]),
    ];
    const before = JSON.parse(JSON.stringify(tasks));
    const r = run(tasks);
    expect(tasks).toEqual(before);
    const t0 = r.tasks[0] as any;
    expect(t0.goal).toBe("Add React dependencies to package.json and create the entry point files (index.html, vite.config.ts, src/main.tsx) to wire up the React app.");
    expect(r.tasks.map((t: any) => t.files)).toEqual(before.map((t: any) => t.files));
    expect(r.changes.find((c) => c.index === 0)?.goal).toBeUndefined();
    expect(r.changes.find((c) => c.index === 0)?.goal_paths_removed).toBeUndefined();
  });

  it("M63zzzl-AC3: a goal naming only its own files is unchanged and the same object", () => {
    const only = [task("Edit a.ts.", ["a.ts"]), task("Other.", ["b.ts"])];
    const r2 = run(only);
    expect(r2.tasks[0]).toBe(only[0]);
    expect(r2.changes.some((c) => c.index === 0)).toBe(false);
  });

  it("M63zzzl-AC3: a path that is both own and another's is kept", () => {
    const tasks = [task("Edit a.ts and b.ts.", ["a.ts", "b.ts"]), task("Edit b.ts.", ["b.ts"])];
    const r = run(tasks);
    expect(r.tasks[0]).toBe(tasks[0]);
  });

  it("M63zzzl-AC3 / FR224: keeps a ./-prefixed path of another task", () => {
    const r = run([task("Set up ./vite.config.ts now", ["a.ts"]), task("x", ["vite.config.ts"])]);
    expect((r.tasks[0] as any).goal).toBe("Set up ./vite.config.ts now");
  });

  it("M63zzzl-AC3: does not remove a longer file name that starts with the path", () => {
    const tasks = [task("Edit vite.config.tsx here", ["a.ts"]), task("x", ["vite.config.ts"])];
    const r = run(tasks);
    expect(r.tasks[0]).toBe(tasks[0]);
  });

  it("M63zzzl-AC3 / FR224: keeps another task's path at a sentence end", () => {
    const r = run([task("Edit a.ts and vite.config.ts.", ["a.ts"]), task("x", ["vite.config.ts"])]);
    expect((r.tasks[0] as any).goal).toBe("Edit a.ts and vite.config.ts.");
  });

  it("M63zzzl-AC3 / FR224: keeps another task's path in brackets", () => {
    const r = run([task("Create files (vite.config.ts) for the app", ["a.ts"]), task("x", ["vite.config.ts"])]);
    expect((r.tasks[0] as any).goal).toBe("Create files (vite.config.ts) for the app");
  });

  it("M63zzzl-AC3: a goal that would become empty is left unchanged", () => {
    const tasks = [task("vite.config.ts", ["a.ts"]), task("x", ["vite.config.ts"])];
    const r = run(tasks);
    expect(r.tasks[0]).toBe(tasks[0]);
    expect(r.changes.some((c) => c.index === 0)).toBe(false);
  });

  it("M63zzzl-AC3: does not mutate the input and keeps every task's files", () => {
    const tasks = [task("Do x.ts y.ts", ["a.ts"]), task("x", ["x.ts"])];
    const before = JSON.stringify(tasks);
    run(tasks);
    expect(JSON.stringify(tasks)).toBe(before);
  });
});

describe("derivedFieldsDetail: goal_paths_removed (FR182 (5), AC181 (e))", () => {
  it("M63zzzl-AC4: names the removed paths alone", () => {
    expect(derivedFieldsDetail([{ index: 0, goal: "g", goal_paths_removed: ["vite.config.ts", "src/main.tsx"] }])).toBe(
      "task 1: goal no longer names vite.config.ts, src/main.tsx"
    );
  });

  it("M63zzzl-AC4: follows the test_file clause when both are present", () => {
    expect(derivedFieldsDetail([{ index: 1, test_file: "a.test.ts", goal: "g", goal_paths_removed: ["x.ts"] }])).toBe(
      "task 2: test_file a.test.ts, goal no longer names x.ts"
    );
  });
});
