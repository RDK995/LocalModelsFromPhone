import { describe, it, expect } from "bun:test";
import { validatePlan } from "./taskPlan";

const opts = { approvedScenarioNames: ["Shout at Ann", "Whisper"], worktreePath: "/tmp/wt-demo" };
const task = (over: object = {}) => ({
  goal: "do it",
  files: ["src/greet.ts"],
  unit_test_command: "bun test",
  scenarios: ["Shout at Ann", "Whisper"],
  ...over,
});
const reasons = (plan: unknown): string => {
  const r = validatePlan(plan, opts);
  if (r.ok) throw new Error("expected a rejection");
  return r.reasons.join("\n");
};

describe("validatePlan", () => {
  it("accepts a plan that covers every approved scenario", () => {
    const plan = { tasks: [task({ scenarios: ["Shout at Ann"] }), task({ files: ["src/a.ts", "src/b.ts"], scenarios: ["Whisper"] })] };
    expect(validatePlan(plan, opts)).toEqual({ ok: true, plan });
    expect(validatePlan(JSON.stringify(plan), opts)).toEqual({ ok: true, plan });
  });

  it("rejects non-JSON and the wrong shape", () => {
    expect(reasons("not json")).toContain("not JSON");
    expect(reasons(undefined)).toContain("tasks");
    expect(reasons({ tasks: [] })).toContain("at least one task");
    expect(reasons({ tasks: [{ goal: "x" }] })).toContain("Task 1 needs");
  });

  it("rejects a task with 0 or 3 files", () => {
    expect(reasons({ tasks: [task({ files: [] })] })).toContain("lists 0 files");
    expect(reasons({ tasks: [task({ files: ["a.ts", "b.ts", "c.ts"] })] })).toContain("lists 3 files");
  });

  it("rejects absolute, .. and escaping paths", () => {
    expect(reasons({ tasks: [task({ files: ["/etc/passwd"] })] })).toContain("/etc/passwd");
    expect(reasons({ tasks: [task({ files: ["../outside.ts"] })] })).toContain("../outside.ts");
    expect(reasons({ tasks: [task({ files: ["a/../../b.ts"] })] })).toContain("a/../../b.ts");
  });

  it("rejects an uncovered approved scenario and an unknown scenario name", () => {
    expect(reasons({ tasks: [task({ scenarios: ["Shout at Ann"] })] })).toContain('"Whisper" is not covered');
    expect(reasons({ tasks: [task({ scenarios: ["Shout at Ann", "Whisper", "Invented"] })] })).toContain('"Invented", which is not one');
  });
});
