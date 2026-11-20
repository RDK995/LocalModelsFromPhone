import { describe, it, expect } from "bun:test";
import { join } from "path";
import { acceptPlanReply } from "./planAccept";
import { loadPlanReplyFixtures } from "./planReplay";
import type { PlanAcceptContext } from "./planAccept";
import { allowedUnitTestCommands, checkCommand } from "./allowList";
import { TYPESCRIPT_COMMANDS } from "./createProject";
import { checkedFilePaths, scenarioFilePaths } from "./settledCommandScenarios";

/** FR258 (2)(3), M63zzzzzzv-AC3: a menu step's text argument (for example "window.alert") is not a file; its path argument is. */

const FILE_CONTAINS = "the file {string} contains {string}";

describe("scenarioFilePaths / checkedFilePaths: a menu step's text blank is not a file", () => {
  const scenario = { given: [], when: [], then: [{ phrase: FILE_CONTAINS, args: ["src/Screen.tsx", "window.alert"] }] };
  it("returns the path blank but not the text blank", () => {
    expect(scenarioFilePaths(scenario)).toEqual(["src/Screen.tsx"]);
    expect(checkedFilePaths(scenario)).toEqual(["src/Screen.tsx"]);
  });
  it("keeps the old detection for a library step (phrase not on a menu) with a dotted argument", () => {
    const lib = { given: [], when: [], then: [{ phrase: "the page shows {string}", args: ["window.alert"] }] };
    expect(scenarioFilePaths(lib)).toEqual(["window.alert"]);
  });
  it("keeps the old detection for new_step text", () => {
    expect(scenarioFilePaths({ given: [], when: [], then: [{ new_step: 'the file "a.ts" contains "window.alert"' }] })).toEqual(["a.ts", "window.alert"]);
  });
  it("still considers quoted text inside a menu phrase's own wording", () => {
    const s = { given: [], when: [], then: [{ phrase: "package.json has the script {string}", args: ["dev"] }] };
    expect(checkedFilePaths(s)).toEqual(["package.json"]);
  });
});

const fixture = loadPlanReplyFixtures(join(import.meta.dir, "../../fixtures/plan-replies/replies")).find((f) => f.id === "2026-11-20T07-13-30-430Z-6uslbh__63d72f79__plan-1");
const allowed = allowedUnitTestCommands(TYPESCRIPT_COMMANDS, "typescript");
const set = new Set((fixture?.context.files ?? []).map((p) => p.replace(/^\.\//, "")));
const ctxFor = (scenarios: PlanAcceptContext["approvedScenarios"]): PlanAcceptContext => {
  if (fixture === undefined) throw new Error("fixture missing");
  return {
    mode: "plan",
    redGreen: fixture.context.task_rule === "red_green",
    runner: allowed[0] ?? "",
    approvedScenarioNames: fixture.context.approved_scenario_names,
    approvedScenarios: scenarios,
    checkUnitCommand: (argv) => checkCommand(argv, TYPESCRIPT_COMMANDS, "typescript"),
    trackedFiles: set,
    files: { root: "/plan-replay/project", exists: (p) => set.has(p.replace(/^\.\//, "")), readText: () => undefined },
  };
};

describe("run 6uslbh's job 63d72f79 plan reply through acceptPlanReply", () => {
  it("adds no window.alert to any task or plan_files_added event", () => {
    if (fixture === undefined) throw new Error("fixture missing");
    const r = acceptPlanReply(fixture.reply, ctxFor(fixture.context.approved_scenarios as PlanAcceptContext["approvedScenarios"]));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    for (const t of r.tasks) expect(t.files.some((f) => f.includes("window.alert"))).toBe(false);
    expect(r.events.filter((e) => e.kind === "plan_files_added" && e.detail.includes("window.alert")).length).toBe(0);
  });

  it("still adds a path-blank file that is missing", () => {
    if (fixture === undefined) throw new Error("fixture missing");
    const approved = (fixture.context.approved_scenarios as PlanAcceptContext["approvedScenarios"]).map((s) => ({ ...s }));
    const first = approved[0] as { then: Array<{ phrase: string; args: string[] }> };
    first.then = [{ phrase: FILE_CONTAINS, args: ["src/Missing.tsx", "window.alert"] }];
    const r = acceptPlanReply(fixture.reply, ctxFor(approved));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tasks.some((t) => t.files.includes("src/Missing.tsx"))).toBe(true);
    expect(r.events.some((e) => e.kind === "plan_files_added" && e.detail.includes("src/Missing.tsx"))).toBe(true);
    expect(r.tasks.some((t) => t.files.some((f) => f.includes("window.alert")))).toBe(false);
  });
});
