import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { validatePlan, unitTestFilesInCommand } from "./taskPlan";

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

describe("M51ze: a task's unit test file must exist or be one of its files", () => {
  const wt = mkdtempSync(join(tmpdir(), "plan-testfile-"));
  mkdirSync(join(wt, "tests"), { recursive: true });
  writeFileSync(join(wt, "tests", "test_greet.py"), "");
  const o = { approvedScenarioNames: ["Shout at Ann", "Whisper"], worktreePath: wt };
  const run = (t: object) => validatePlan({ tasks: [task(t)] }, o);
  const why = (t: object): string => {
    const r = run(t);
    if (r.ok) throw new Error("expected a rejection");
    return r.reasons.join("\n");
  };
  afterAll(() => rmSync(wt, { recursive: true, force: true }));

  it("M51ze-AC2: accepted when the test file exists in the worktree", () => {
    expect(run({ unit_test_command: "pytest tests/test_greet.py" }).ok).toBe(true);
  });

  it("M51ze-AC2: accepted when the test file is one of the task's files though absent (with a leading ./)", () => {
    expect(run({ files: ["src/farewell.ts", "src/farewell.test.ts"], unit_test_command: "bun test src/farewell.test.ts" }).ok).toBe(true);
    expect(run({ files: ["./tests/test_new.py"], unit_test_command: "pytest tests/test_new.py" }).ok).toBe(true);
    expect(run({ files: ["tests/test_new.py"], unit_test_command: "pytest ./tests/test_new.py" }).ok).toBe(true);
  });

  it("M51ze-AC2: rejected naming the task and path when the file is absent and not a task file", () => {
    const r = why({ unit_test_command: "pytest tests/test_farewell.py" });
    expect(r).toContain("Task 1's unit_test_command \"pytest tests/test_farewell.py\" runs the test file \"tests/test_farewell.py\", which does not exist yet and is not one of task 1's files.");
    expect(r).toContain("A task's unit test file must already exist or be one of that task's files.");
  });

  it("M51ze-AC2: a path::test_name and -v form is checked by its file path", () => {
    expect(run({ unit_test_command: "uv run pytest tests/test_greet.py::test_greet_no_name -v" }).ok).toBe(true);
    const r = why({ unit_test_command: "uv run pytest tests/test_missing.py::test_x -v" });
    expect(r).toContain('runs the test file "tests/test_missing.py"');
  });

  it("M51ze-AC2: the value after -k is ignored", () => {
    expect(run({ unit_test_command: "pytest tests/test_greet.py -k some_name.py" }).ok).toBe(true);
    expect(run({ unit_test_command: "pytest -k other_name.py" }).ok).toBe(true);
  });

  it("M51ze-AC2: a TypeScript command is checked the same way", () => {
    expect(why({ unit_test_command: "bun test src/farewell.test.ts" })).toContain('runs the test file "src/farewell.test.ts"');
  });

  it("M51ze-AC2: a command naming no test file gets no new reason", () => {
    expect(run({ unit_test_command: "bun test" }).ok).toBe(true);
    expect(run({ unit_test_command: "uv run pytest -q" }).ok).toBe(true);
  });

  it("M51ze-AC2: a test file path outside the worktree counts as not existing", () => {
    expect(why({ unit_test_command: "pytest ../x/test_a.py" })).toContain('runs the test file "../x/test_a.py"');
  });

  it("M51ze-AC2: unitTestFilesInCommand finds the test file words", () => {
    expect(unitTestFilesInCommand(["uv", "run", "pytest", "tests/test_greet.py::test_a", "-v"])).toEqual(["tests/test_greet.py"]);
    expect(unitTestFilesInCommand(["pytest", "-k", "name.py", "tests/a.py", "tests/b.py"])).toEqual(["tests/a.py", "tests/b.py"]);
    expect(unitTestFilesInCommand(["bun", "test", "src/a.test.ts"])).toEqual(["src/a.test.ts"]);
    expect(unitTestFilesInCommand(["bun", "test"])).toEqual([]);
    expect(unitTestFilesInCommand(["python", "-m", "pytest", "-q", "--x.py"])).toEqual([]);
  });
});
