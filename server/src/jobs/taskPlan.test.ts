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

  it("with checkUnitCommand, a refused unit_test_command is rejected naming the command and 'not allowed'", () => {
    const seen: string[][] = [];
    const checkUnitCommand = (argv: string[]) => {
      seen.push(argv);
      return argv[0] === "python" ? { ok: false as const, reason: 'Refused: "python -m pytest -q" was not run. It is not on the allow-list.' } : { ok: true as const };
    };
    const bad = { tasks: [task({ scenarios: ["Shout at Ann", "Whisper"], unit_test_command: "  python   -m pytest -q " })] };
    const r = validatePlan(bad, { ...opts, checkUnitCommand });
    if (r.ok) throw new Error("expected a rejection");
    expect(r.reasons.join("\n")).toContain('Task 1\'s unit_test_command "python -m pytest -q" is not allowed.');
    expect(r.reasons.join("\n")).toContain("not on the allow-list");
    expect(seen).toEqual([["python", "-m", "pytest", "-q"]]);
  });

  it("with checkUnitCommand, an allowed command is accepted; an empty command is not checked", () => {
    const checkUnitCommand = () => ({ ok: true as const });
    const plan = { tasks: [task()] };
    expect(validatePlan(plan, { ...opts, checkUnitCommand })).toEqual({ ok: true, plan });
    let called = 0;
    const counting = () => {
      called++;
      return { ok: false as const, reason: "no" };
    };
    const blank = { tasks: [task({ unit_test_command: "   " })] };
    expect(validatePlan(blank, { ...opts, checkUnitCommand: counting })).toEqual({ ok: true, plan: blank });
    expect(called).toBe(0);
  });

  it("without checkUnitCommand an odd command is accepted as before", () => {
    const plan = { tasks: [task({ unit_test_command: "python -m pytest" })] };
    expect(validatePlan(plan, opts)).toEqual({ ok: true, plan });
  });
});
