import { describe, it, expect } from "bun:test";
import { gateSharedScenariosLate, type PlannedTask } from "./taskPlan";
import { planChecks } from "./taskChecks";

const COMMANDS = { unit: "bun test", typecheck: "bun run typecheck", lint: "bun run lint", scenarios: "bun run scenarios" };
const task = (files: string[], scenarios: string[], over: Partial<PlannedTask> = {}): PlannedTask => ({
  goal: "g",
  files,
  unit_test_command: "bun test",
  scenarios,
  ...over,
});
const namedIn = (tasks: PlannedTask[]): Set<string> => new Set(tasks.flatMap((t) => t.scenarios));

describe("gateSharedScenariosLate (FR170, AC169)", () => {
  it("AC169(a): a scenario on an earlier task with no file in common moves to the later task", () => {
    const input = [
      task(["src/setup.ts"], []),
      task(["index.html"], ["S"]),
      task(["src/main.tsx", "src/App.tsx"], ["S"]),
    ];
    const out = gateSharedScenariosLate(input);
    expect(out.tasks[0].scenarios).toEqual([]);
    expect(out.tasks[1].scenarios).toEqual([]);
    expect(out.tasks[2].scenarios).toEqual(["S"]);
    expect(out.moved).toEqual([{ scenario: "S", from: 2, to: 3 }]);
    expect([...namedIn(out.tasks)]).toEqual(["S"]);
  });

  it("AC169(a): planChecks gives the moved-from task no scenarios check and the later task a check running S", () => {
    const out = gateSharedScenariosLate([
      task(["src/setup.ts"], []),
      task(["index.html"], ["S"]),
      task(["src/main.tsx", "src/App.tsx"], ["S"]),
    ]);
    expect(planChecks(COMMANDS, out.tasks[1]).some((c) => c.check === "scenarios")).toBe(false);
    const later = planChecks(COMMANDS, out.tasks[2]).find((c) => c.check === "scenarios");
    expect(later?.argv).toEqual(["bun", "run", "scenarios", "--name", "^S$"]);
  });

  it("AC169(b): two tasks sharing a file and both naming S both keep S, nothing moved", () => {
    const input = [task(["src/a.ts"], ["S"]), task(["src/a.ts", "src/b.ts"], ["S"])];
    const out = gateSharedScenariosLate(input);
    expect(out.tasks).toEqual(input);
    expect(out.moved).toEqual([]);
    expect([...namedIn(out.tasks)]).toEqual(["S"]);
  });

  it("AC169(b): a plan with no shared scenario comes back deep-equal with nothing moved", () => {
    const input = [task(["src/a.ts"], ["S1"]), task(["src/b.ts"], ["S2"]), task(["src/c.ts"], [])];
    const out = gateSharedScenariosLate(input);
    expect(out.tasks).toEqual(input);
    expect(out.moved).toEqual([]);
    expect([...namedIn(out.tasks)].sort()).toEqual(["S1", "S2"]);
  });

  it("decision rule: a scenario moves off task i when ANY later task naming it shares no file with i", () => {
    const input = [task(["a.ts"], ["S"]), task(["a.ts"], ["S"]), task(["c.ts"], ["S"])];
    const out = gateSharedScenariosLate(input);
    expect(out.tasks.map((t) => t.scenarios)).toEqual([[], [], ["S"]]);
    expect(out.moved).toEqual([
      { scenario: "S", from: 1, to: 3 },
      { scenario: "S", from: 2, to: 3 },
    ]);
  });

  it("keeps S on task i when every later task naming S shares a file with it", () => {
    const input = [task(["a.ts"], ["S"]), task(["a.ts"], ["S"]), task(["a.ts", "b.ts"], ["S"])];
    const out = gateSharedScenariosLate(input);
    expect(out.tasks.map((t) => t.scenarios)).toEqual([["S"], ["S"], ["S"]]);
    expect(out.moved).toEqual([]);
  });

  it("does not mutate the input and copies the other fields unchanged", () => {
    const input = [
      task(["index.html"], ["S", "T"], { test_file: "x.test.ts", unit_test_command: "bun test x.test.ts" }),
      task(["src/main.tsx"], ["S"]),
    ];
    const snapshot = structuredClone(input);
    const out = gateSharedScenariosLate(input);
    expect(input).toEqual(snapshot);
    expect(out.tasks[0].test_file).toBe("x.test.ts");
    expect(out.tasks[0].unit_test_command).toBe("bun test x.test.ts");
    expect(out.tasks[0].scenarios).toEqual(["T"]);
    expect(out.tasks[1].scenarios).toEqual(["S"]);
    expect(out.moved).toEqual([{ scenario: "S", from: 1, to: 2 }]);
    expect(out.tasks[0]).not.toBe(input[0]);
  });

  it("every scenario named in the input is still named by some task in the output", () => {
    const input = [
      task(["a.ts"], ["S", "T"]),
      task(["b.ts"], ["S", "U"]),
      task(["a.ts"], ["T"]),
      task(["c.ts"], ["S", "T", "U"]),
    ];
    const out = gateSharedScenariosLate(input);
    const before = new Set(input.flatMap((t) => t.scenarios));
    const after = namedIn(out.tasks);
    for (const s of before) expect(after.has(s)).toBe(true);
  });
});
