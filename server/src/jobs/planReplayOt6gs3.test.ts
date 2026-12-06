import { describe, it, expect } from "bun:test";
import { join } from "path";
import { acceptPlanReply } from "./planAccept";
import type { PlanAcceptContext } from "./planAccept";
import { contextFor, loadPlanReplyFixtures } from "./planReplay";
import type { PlanReplyFixture } from "./planReplay";
import { allowedUnitTestCommands, checkCommand } from "./allowList";
import { TYPESCRIPT_COMMANDS } from "./createProject";

/**
 * M63zzzzzv-T3 (FR238 (3), AC237): run ot6gs3's three plan replies carry no saved project commands, so contextFor reports them
 * "context incomplete" and they cannot go on accepted.json. They are replayed here through acceptPlanReply with a hand-built
 * red/green context, as planAcceptKeepsWorkingOnly.test.ts does for its run.
 */

const dir = join(import.meta.dir, "../../fixtures/plan-replies/replies");
const allFixtures = loadPlanReplyFixtures(dir);
const allowed = allowedUnitTestCommands(TYPESCRIPT_COMMANDS, "typescript");

const ids = [
  "2026-11-15T15-26-35-483Z-ot6gs3__2060e02b__plan-1",
  "2026-11-15T15-26-35-483Z-ot6gs3__2060e02b__plan-2",
  "2026-11-15T15-26-35-483Z-ot6gs3__2060e02b__plan-3",
];

function fixtureById(id: string): PlanReplyFixture {
  const f = allFixtures.find((x) => x.id === id);
  if (f === undefined) throw new Error(`fixture missing: ${id}`);
  return f;
}

function contextOf(fixture: PlanReplyFixture): PlanAcceptContext {
  const set = new Set((fixture.context.files ?? []).map((p) => p.replace(/^\.\//, "")));
  return {
    mode: "plan",
    redGreen: fixture.context.task_rule === "red_green",
    runner: allowed[0] ?? "",
    approvedScenarioNames: fixture.context.approved_scenario_names,
    approvedScenarios: fixture.context.approved_scenarios as PlanAcceptContext["approvedScenarios"],
    checkUnitCommand: (argv) => checkCommand(argv, TYPESCRIPT_COMMANDS, "typescript"),
    trackedFiles: set,
    files: { root: "/plan-replay/project", exists: (p) => set.has(p.replace(/^\.\//, "")), readText: () => undefined },
  };
}

for (const id of ids) {
  const n = id.endsWith("plan-1") ? 1 : id.endsWith("plan-2") ? 2 : 3;

  describe(`ot6gs3 plan-${n}`, () => {
    it("is a fixture on disk and is documented as context incomplete (project commands)", () => {
      const fixture = fixtureById(id);
      const ctx = contextFor(fixture);
      expect("incomplete" in ctx).toBe(true);
      if (!("incomplete" in ctx)) return;
      expect(ctx.incomplete).toContain("project commands");
    });

    it("is accepted by acceptPlanReply with one task: src/App.tsx, test_file src/App.test.tsx", () => {
      const fixture = fixtureById(id);
      const r = acceptPlanReply(fixture.reply, contextOf(fixture));
      if (!r.ok) {
        throw new Error(`not accepted: ${r.reasons.join(" | ")}`);
      }
      expect(r.ok).toBe(true);
      expect(r.tasks.length).toBe(1);
      const t = r.tasks[0];
      expect(t.files).not.toContain("src/App.test.tsx");
      // The accept step also adds package.json (giveNewScenariosTheirCheckedFiles, existing behaviour); order not fixed.
      expect([...t.files].sort()).toEqual(["package.json", "src/App.tsx"]);
      expect(t.test_file).toBe("src/App.test.tsx");
      expect(t.unit_test_command).toBe("bun test src/App.test.tsx");
    });

    it("gives no reason that mentions test_file", () => {
      const fixture = fixtureById(id);
      const r = acceptPlanReply(fixture.reply, contextOf(fixture));
      const text = r.ok ? "" : r.reasons.join("\n");
      expect(text).not.toContain("test_file");
    });
  });
}
