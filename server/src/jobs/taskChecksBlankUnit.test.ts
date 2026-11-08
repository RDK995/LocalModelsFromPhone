import { describe, it, expect } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { PYTHON_COMMANDS, TYPESCRIPT_COMMANDS } from "./createProject";
import { validatePlan } from "./taskPlan";
import { type CheckRecord, REFUSED_EXIT_STATUS, planChecks, runTaskChecks, unitTestArgv } from "./taskChecks";

// M63zzy-T1: a blank unit_test_command on a config-only task runs the project's own unit command,
// instead of an empty argv that exits 127 on every try.
const BLANK = ["", "   ", "\t "];
const configOnlyTask = (unit_test_command: string) => ({ goal: "tune the css", files: ["src/index.css"], unit_test_command, scenarios: [] as string[] });
const unitArgv = (commands: { unit: string; typecheck: string; lint: string; scenarios: string }, command: string) =>
  planChecks(commands, configOnlyTask(command)).find((c) => c.check === "unit")?.argv;

describe("planChecks with a blank unit_test_command (M63zzy-AC1)", () => {
  it("a TypeScript project's blank unit command becomes the project's unit command, never an empty argv", () => {
    for (const command of BLANK) {
      expect(unitArgv(TYPESCRIPT_COMMANDS, command)).toEqual(["bun", "test"]);
    }
  });

  it("a Python project whose unit command is bare pytest runs `uv run pytest` for a blank command", () => {
    const pythonBarePytest = { unit: "pytest", typecheck: "uv run pyright", lint: "uv run ruff check", scenarios: "uv run behave" };
    for (const command of BLANK) {
      expect(unitArgv(pythonBarePytest, command)).toEqual(["uv", "run", "pytest"]);
    }
  });

  it("a Python project with uv run commands runs its own unit command for a blank command", () => {
    for (const command of BLANK) {
      expect(unitArgv(PYTHON_COMMANDS, command)).toEqual(["uv", "run", "pytest"]);
    }
  });

  it("a non-blank unit_test_command gives exactly today's argv", () => {
    expect(unitArgv(TYPESCRIPT_COMMANDS, "bun test src/x.test.ts")).toEqual(unitTestArgv("bun test src/x.test.ts", TYPESCRIPT_COMMANDS));
    expect(unitArgv(TYPESCRIPT_COMMANDS, "bun test src/x.test.ts")).toEqual(["bun", "test", "src/x.test.ts"]);
    expect(unitArgv(PYTHON_COMMANDS, "pytest tests/x.py")).toEqual(["uv", "run", "pytest", "tests/x.py"]);
  });
});

describe("a blank unit_test_command runs the project's unit command end to end (M63zzy-AC2)", () => {
  it("validatePlan accepts the plan, and runTaskChecks runs the project's unit command and records no empty-command failure", async () => {
    const dir = mkdtempSync(join(tmpdir(), "task-checks-blank-unit-"));
    try {
      writeFileSync(join(dir, "a.test.ts"), `import { test, expect } from "bun:test";\ntest("passes", () => expect(1).toBe(1));\n`);
      const plan = { tasks: [configOnlyTask("")] };
      const validated = validatePlan(plan, { approvedScenarioNames: [], worktreePath: dir, redGreen: true });
      expect(validated).toEqual({ ok: true, plan });

      const commands = { unit: "bun test", typecheck: "true", lint: "true", scenarios: "true" };
      const records: CheckRecord[] = [];
      const r = await runTaskChecks({ worktree: dir, commands, language: "typescript", task: plan.tasks[0], taskIndex: 0 }, (c) => records.push(c));
      expect(r).toEqual({ ok: true });
      const unit = records.find((c) => c.check === "unit");
      expect(unit?.command).toBe("bun test");
      expect(unit?.exit_status).toBe(0);
      expect(unit?.exit_status).not.toBe(REFUSED_EXIT_STATUS);
      expect(records.some((c) => c.output.includes("The unit command is empty."))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60000);
});
