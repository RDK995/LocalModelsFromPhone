import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import type { PlannedTask } from "./taskPlan";
import type { ProposedScenario } from "./scenarios";
import { placeScenariosWhereTheirFilesAre, scenarioMovedDetail, filesAddedDetail } from "./taskPlanScenarioFiles";

const task = (files: string[], scenarios: string[]): PlannedTask => ({
  goal: "g",
  files,
  unit_test_command: "bun test",
  scenarios,
});

const scen = (name: string, steps: { given?: string[]; when?: string[]; then?: string[] } = {}): Pick<ProposedScenario, "name" | "given" | "when" | "then"> => ({
  name,
  given: (steps.given ?? []).map((t) => ({ new_step: t })),
  when: (steps.when ?? []).map((t) => ({ new_step: t })),
  then: (steps.then ?? []).map((t) => ({ new_step: t })),
});

const tempDirs: string[] = [];
const emptyWorktree = (): string => {
  const dir = mkdtempSync(join(tmpdir(), "taskPlanScenarioFiles-"));
  tempDirs.push(dir);
  return dir;
};
afterAll(() => {
  for (const d of tempDirs) rmSync(d, { recursive: true, force: true });
});

const APP = "App renders a page header with a title";
const ENTRY = "Entry point and App component files exist";
const appFileThen = ['the file "src/App.tsx" exists'];
const el70kTasks = (): PlannedTask[] => [
  task(["index.html", "src/main.tsx", "tsconfig.json"], [APP, ENTRY]),
  task(["src/App.tsx", "tsconfig.json"], []),
];
const el70kScenarios = () => [scen(APP, { then: appFileThen }), scen(ENTRY, { then: appFileThen })];

describe("M63zzzg-AC2 placeScenariosWhereTheirFilesAre (el70k7 plan)", () => {
  it("M63zzzg-AC2 / FR224: keeps both scenarios naming src/App.tsx (task 2's file, so the job's) on task 1", () => {
    const tasks = el70kTasks();
    const scenarios = el70kScenarios();
    const before = structuredClone(tasks);
    const got = placeScenariosWhereTheirFilesAre(tasks, scenarios, emptyWorktree());
    expect(got.tasks[0].scenarios).toEqual([APP, ENTRY]);
    expect(got.tasks[1].scenarios).toEqual([]);
    expect(got.moved).toEqual([]);
    expect(got.added).toEqual([]);
    expect(tasks).toEqual(before);
  });
  it("M63zzzg-AC2 reports the moves in the exact detail wording (FR224: given the moves, since placement makes none)", () => {
    const moved = [
      { scenario: APP, from: 1, to: 2, path: "src/App.tsx" },
      { scenario: ENTRY, from: 1, to: 2, path: "src/App.tsx" },
    ];
    expect(scenarioMovedDetail(placeScenariosWhereTheirFilesAre(el70kTasks(), el70kScenarios(), emptyWorktree()).moved)).toBe("");
    expect(scenarioMovedDetail(moved)).toBe(
      `Scenario "${APP}" moved from task 1 to task 2 (it needs src/App.tsx); Scenario "${ENTRY}" moved from task 1 to task 2 (it needs src/App.tsx)`,
    );
  });
  it("M63zzzg-AC2 leaves a scenario whose name has no matching scenario where it is", () => {
    const got = placeScenariosWhereTheirFilesAre(el70kTasks(), [scen(APP, { then: appFileThen })], emptyWorktree());
    expect(got.tasks[0].scenarios).toEqual([APP, ENTRY]);
    expect(got.tasks[1].scenarios).toEqual([]);
  });
  it("M63zzzg-AC2 matches a path written with a leading ./ against the files list", () => {
    const tasks = [task(["src/App.tsx"], ["s"]), task([], [])];
    const got = placeScenariosWhereTheirFilesAre(tasks, [scen("s", { then: ['the file "./src/App.tsx" exists'] })], emptyWorktree());
    expect(got.moved).toEqual([]);
    expect(got.tasks).toEqual(tasks);
  });
});

describe("M63zzzg-AC2 placeScenariosWhereTheirFilesAre (unlisted path)", () => {
  const tasks = (): PlannedTask[] => [task(["src/a.ts"], ["S"])];
  const scenarios = () => [scen("S", { then: ['the file "src/extra.ts" exists'] })];

  it("M63zzzg-AC2 adds a path no task lists and the worktree lacks to the scenario's task", () => {
    const input = tasks();
    const before = structuredClone(input);
    const got = placeScenariosWhereTheirFilesAre(input, scenarios(), emptyWorktree());
    expect(got.tasks[0].files).toEqual(["src/a.ts", "src/extra.ts"]);
    expect(got.tasks[0].scenarios).toEqual(["S"]);
    expect(got.moved).toEqual([]);
    expect(got.added).toEqual([{ task: 1, path: "src/extra.ts" }]);
    expect(filesAddedDetail(got.added)).toBe("src/extra.ts added to task 1");
    expect(input).toEqual(before);
  });
});

describe("M63zzzg-AC2 placeScenariosWhereTheirFilesAre (all paths reachable)", () => {
  it("M63zzzg-AC2 returns the plan unchanged when the path is in the scenario's own task", () => {
    const tasks = [task(["src/App.tsx"], ["S"])];
    const got = placeScenariosWhereTheirFilesAre(tasks, [scen("S", { then: appFileThen })], emptyWorktree());
    expect(got.tasks).toEqual(tasks);
    expect(got.moved).toEqual([]);
    expect(got.added).toEqual([]);
  });
  it("M63zzzg-AC2 returns the plan unchanged when the path is in an earlier task", () => {
    const tasks = [task(["src/App.tsx"], []), task([], ["S"])];
    const got = placeScenariosWhereTheirFilesAre(tasks, [scen("S", { then: appFileThen })], emptyWorktree());
    expect(got.tasks).toEqual(tasks);
    expect(got.moved).toEqual([]);
    expect(got.added).toEqual([]);
  });
  it("M63zzzg-AC2 returns the plan unchanged when the file already exists in the worktree", () => {
    const worktree = emptyWorktree();
    writeFileSync(join(worktree, "App.txt"), "x");
    const tasks = [task([], ["S"])];
    const got = placeScenariosWhereTheirFilesAre(tasks, [scen("S", { then: ['the file "App.txt" exists'] })], worktree);
    expect(got.tasks).toEqual(tasks);
    expect(got.moved).toEqual([]);
    expect(got.added).toEqual([]);
  });
});
