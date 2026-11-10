import { describe, it, expect } from "bun:test";
import { join } from "path";
import { validatePlan } from "./taskPlan";
import { acceptPlanReply } from "./planAccept";
import type { PlanAcceptContext } from "./planAccept";
import { loadPlanReplyFixtures } from "./planReplay";
import { allowedUnitTestCommands, checkCommand } from "./allowList";
import { TYPESCRIPT_COMMANDS } from "./createProject";

/** M63zzzx-T1 (FR194 (1)-(3), AC193): in a red/green plan a task made only of test files needs no test_file. */

const names = ["A", "B"];
const base = { approvedScenarioNames: names, worktreePath: "/tmp/wt-demo", redGreen: true };
const tracked = new Set(["src/main.test.tsx", "index.test.ts", "src/old.ts"]);
const source = {
  goal: "g",
  files: ["src/greet.ts"],
  test_file: "src/greet.test.ts",
  unit_test_command: "bun test src/greet.test.ts",
  scenarios: ["A"],
};
const testOnly = (over: object = {}) => ({
  goal: "g2",
  files: ["src/main.test.tsx", "index.test.ts"],
  unit_test_command: "bun test src/main.test.tsx index.test.ts",
  scenarios: ["B"],
  ...over,
});
const run = (tasks: object[], extra: object = {}) => validatePlan({ tasks }, { ...base, trackedFiles: tracked, ...extra });
const reasonText = (r: ReturnType<typeof validatePlan>): string => (r.ok ? "" : r.reasons.join("\n"));

describe("red/green: a task of only existing test files", () => {
  it("(a) is accepted with no test_file", () => {
    expect(run([source, testOnly()]).ok).toBe(true);
  });

  it("(a) is accepted with test_file empty", () => {
    expect(run([source, testOnly({ test_file: "" })]).ok).toBe(true);
  });

  it("(b) a source task with no test_file is still rejected", () => {
    const { test_file: _t, ...noTf } = source;
    const r = run([noTf, testOnly()]);
    expect(r.ok).toBe(false);
    expect(reasonText(r)).toContain("has no test_file");
  });

  it("(c) a new test-only task after a source task is still rejected, without naming test_file", () => {
    const r = run([source, testOnly({ files: ["src/new.test.ts"], unit_test_command: "bun test src/new.test.ts" })]);
    expect(r.ok).toBe(false);
    expect(reasonText(r)).toContain("a test added after its code cannot fail first");
    expect(reasonText(r)).not.toContain("test_file");
  });

  it("(d) a config-only task with no test_file is accepted", () => {
    const cfg = { goal: "c", files: ["package.json"], unit_test_command: "", scenarios: ["B"] };
    expect(run([source, cfg]).ok).toBe(true);
  });
});

describe("(e) replay of the three 3eoj75 plan replies", () => {
  const fixtures = loadPlanReplyFixtures(join(import.meta.dir, "../../fixtures/plan-replies/replies")).filter((f) =>
    f.id.startsWith("2026-11-10T09-15-42-004Z-3eoj75__253197be__plan-")
  );
  const allowed = allowedUnitTestCommands(TYPESCRIPT_COMMANDS, "typescript");
  const ctxFor = (f: (typeof fixtures)[number]): PlanAcceptContext => {
    const set = new Set((f.context.files ?? []).map((p) => p.replace(/^\.\//, "")));
    return {
      mode: "plan",
      redGreen: true,
      runner: allowed[0] ?? "",
      approvedScenarioNames: f.context.approved_scenario_names,
      approvedScenarios: f.context.approved_scenarios as PlanAcceptContext["approvedScenarios"],
      checkUnitCommand: (argv) => checkCommand(argv, TYPESCRIPT_COMMANDS, "typescript"),
      trackedFiles: set,
      files: { root: "/plan-replay/project", exists: (p) => set.has(p.replace(/^\.\//, "")), readText: () => undefined },
    };
  };

  it("loads all three fixtures", () => {
    expect(fixtures.length).toBe(3);
  });

  for (const n of [1, 2, 3]) {
    it(`plan-${n}: no reason names test_file, and it is accepted`, () => {
      const f = fixtures.find((x) => x.id.endsWith(`plan-${n}`));
      if (!f) throw new Error("fixture missing");
      const r = acceptPlanReply(f.reply, ctxFor(f));
      const text = r.ok ? "" : JSON.stringify(r);
      expect(text).not.toContain("test_file");
      expect(r.ok).toBe(true);
    });
  }
});
