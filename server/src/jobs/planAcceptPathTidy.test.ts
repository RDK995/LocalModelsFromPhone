import { describe, it, expect } from "bun:test";
import { join } from "path";
import { acceptPlanReply, carryCheckedFilesWithMovedScenarios, type PlanAcceptContext } from "./planAccept";
import { contextFor, loadPlanReplyFixtures } from "./planReplay";
import { placeScenariosWhereTheirFilesAre } from "./taskPlanScenarioFiles";
import type { PlannedTask } from "./taskPlan";
import type { ProposedScenario } from "./scenarios";

/** M63zzzza-AC2 (plan side), AC3, AC4 (plan reply): FR196 (2), (3), (4), (7). */

const ctx = (over: Partial<PlanAcceptContext> = {}): PlanAcceptContext => ({
  mode: "plan",
  redGreen: true,
  runner: "bun test",
  approvedScenarioNames: [],
  approvedScenarios: [],
  checkUnitCommand: () => ({ ok: true as const }),
  files: { root: "/plan-tidy/project", exists: () => false, readText: () => undefined },
  ...over,
});

const reply = (tasks: object[]): string => JSON.stringify({ tasks });
const planTask = (files: string[], test_file: string): object => ({
  goal: "Do it",
  files,
  test_file,
  unit_test_command: `bun test ${test_file}`,
  scenarios: [],
});

describe("(a) accepted plans are stored canonical", () => {
  it("stores ./src/a.ts and ./src/a.test.ts as src/a.ts and src/a.test.ts with one plan_paths_tidied event", () => {
    const r = acceptPlanReply(reply([planTask(["./src/a.ts"], "./src/a.test.ts")]), ctx());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tasks[0].files).toEqual(["src/a.ts"]);
    expect(r.tasks[0].test_file).toBe("src/a.test.ts");
    const tidied = r.events.filter((e) => e.kind === "plan_paths_tidied");
    expect(tidied.length).toBe(1);
    expect(tidied[0].detail).toContain("./src/a.ts -> src/a.ts");
    expect(tidied[0].detail).toContain("./src/a.test.ts -> src/a.test.ts");
  });

  it("records no plan_paths_tidied event when every path is already canonical", () => {
    const r = acceptPlanReply(reply([planTask(["src/a.ts"], "src/a.test.ts")]), ctx());
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.events.some((e) => e.kind === "plan_paths_tidied")).toBe(false);
  });
});

describe("(b) a model-written absolute or climbing path is still turned down", () => {
  it("turns down /src/main.tsx", () => {
    const r = acceptPlanReply(reply([planTask(["/src/main.tsx"], "src/main.test.ts")]), ctx());
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reasons).toContain(
        `Task 1 names the file "/src/main.tsx", which is absolute, contains "..", or is outside the project. Use a path relative to the project folder, such as "src/name.ts", with no "..".`,
      );
    }
  });

  it("turns down ../x.ts", () => {
    const r = acceptPlanReply(reply([planTask(["../x.ts"], "src/x.test.ts")]), ctx());
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reasons).toContain(
        `Task 1 names the file "../x.ts", which is absolute, contains "..", or is outside the project. Use a path relative to the project folder, such as "src/name.ts", with no "..".`,
      );
    }
  });
});

describe("(c) run 48's plan reply", () => {
  it("is accepted and task 2 holds src/main.tsx, not /src/main.tsx", () => {
    const fixture = loadPlanReplyFixtures(join(import.meta.dir, "../../fixtures/plan-replies/replies")).find(
      (f) => f.id === "2026-11-10T10-31-13-818Z-9hursh__f88d18c6__plan-1",
    );
    if (fixture === undefined) throw new Error("fixture missing");
    const c = contextFor(fixture);
    if (!("mode" in c)) {
      // The fixture records no project commands, so build the context the way the other replay tests do.
      const { allowedUnitTestCommands, checkCommand } = require("./allowList");
      const { TYPESCRIPT_COMMANDS } = require("./createProject");
      const allowed = allowedUnitTestCommands(TYPESCRIPT_COMMANDS, "typescript") as string[];
      const set = new Set((fixture.context.files ?? []).map((p) => p.replace(/^\.\//, "")));
      const built: PlanAcceptContext = {
        mode: "plan",
        redGreen: fixture.context.task_rule === "red_green",
        runner: allowed[0] ?? "",
        approvedScenarioNames: fixture.context.approved_scenario_names,
        approvedScenarios: fixture.context.approved_scenarios as PlanAcceptContext["approvedScenarios"],
        checkUnitCommand: (argv) => checkCommand(argv, TYPESCRIPT_COMMANDS, "typescript"),
        trackedFiles: set,
        files: { root: "/plan-replay/project", exists: (p) => set.has(p.replace(/^\.\//, "")), readText: () => undefined },
      };
      const r = acceptPlanReply(fixture.reply, built);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.tasks[1].files).toContain("src/main.tsx");
      expect(r.tasks[1].files).not.toContain("/src/main.tsx");
      return;
    }
    const r = acceptPlanReply(fixture.reply, c);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tasks[1].files).toContain("src/main.tsx");
    expect(r.tasks[1].files).not.toContain("/src/main.tsx");
  });
});

const task = (scenarios: string[], files: string[]): PlannedTask => ({ goal: "g", files, unit_test_command: "bun test", scenarios });
const checks = (name: string, path: string): ProposedScenario => ({
  name,
  given: [],
  when: [],
  then: [{ phrase: 'the file {string} contains {string}', args: [path, "x"] }],
});

describe("(d) server-added scenario paths are canonical or refused", () => {
  it("adds /src/main.tsx as src/main.tsx", () => {
    const r = placeScenariosWhereTheirFilesAre([task(["S"], ["package.json"])], [checks("S", "/src/main.tsx")], "/w", () => false);
    expect(r.added).toEqual([{ task: 1, path: "src/main.tsx" }]);
    expect(r.tasks[0].files).toEqual(["package.json", "src/main.tsx"]);
    expect(r.refused).toEqual([]);
  });

  it("adds nothing for a climbing-out path and returns it in refused", () => {
    const r = placeScenariosWhereTheirFilesAre([task(["S"], ["package.json"])], [checks("S", "../outside.txt")], "/w", () => false);
    expect(r.added).toEqual([]);
    expect(r.tasks[0].files).toEqual(["package.json"]);
    expect(r.refused).toEqual([{ scenario: "S", path: "../outside.txt", kind: "climbs_out" }]);
  });

  it("acceptPlanReply records plan_path_refused for it", () => {
    const s = checks("S", "../outside.txt");
    const r = acceptPlanReply(
      reply([{ ...(planTask(["src/a.ts"], "src/a.test.ts") as object), scenarios: ["S"] }]),
      ctx({ approvedScenarioNames: ["S"], approvedScenarios: [s] }),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const ev = r.events.filter((e) => e.kind === "plan_path_refused");
    expect(ev.length).toBe(1);
    expect(ev[0].detail).toBe(`Scenario "S": "../outside.txt" not added to task 1 (climbs_out)`);
    expect(r.tasks[0].files).toEqual(["src/a.ts"]);
  });
});

describe("(e) carried files are canonical", () => {
  it("carries a ./-spelled from-task file as its canonical form", () => {
    const before = [task(["S"], ["./package.json"]), task([], ["src/b.ts"])];
    const now = [task([], ["./package.json"]), task(["S"], ["src/b.ts"])];
    const s: ProposedScenario = { name: "S", given: [], when: [], then: [{ phrase: "package.json has the script {string}", args: ["dev"] }] };
    const r = carryCheckedFilesWithMovedScenarios(before, now, [{ scenario: "S", from: 1, to: 2 }], [s]);
    expect(r.tasks[1].files).toEqual(["src/b.ts", "package.json"]);
    expect(r.added).toEqual([{ task: 2, path: "package.json" }]);
  });
});

describe("(f) split mode compares by canonical path", () => {
  it("accepts a split whose task lists ./src/a.ts when the parent lists src/a.ts", () => {
    const sub = (f: string[], tf: string): object => planTask(f, tf);
    const r = acceptPlanReply(
      reply([sub(["./src/a.ts"], "src/a.test.ts"), sub(["src/b.ts"], "src/b.test.ts")]),
      ctx({ mode: "split", parentTaskFiles: ["src/a.ts", "src/b.ts"] }),
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.tasks[0].files).toEqual(["src/a.ts"]);
  });
});
