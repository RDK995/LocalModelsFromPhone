import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { LANGUAGE_TOOLS, allowedUnitTestCommands, checkCommand } from "./allowList";
import { PYTHON_COMMANDS } from "./createProject";
import { type CheckRecord, REFUSED_EXIT_STATUS, planChecks, run, runTaskChecks, scenariosExecuted, unitTestArgv } from "./taskChecks";

describe("scenariosExecuted", () => {
  it("cucumber-js: a run that matched nothing executed zero", () => {
    expect(scenariosExecuted("0 scenarios\n0 steps\n0m00.000s (executing steps: 0m00.000s)\n")).toBe(0);
  });
  it("cucumber-js: counts a passing and a failing run", () => {
    expect(scenariosExecuted("1 scenario (1 passed)\n3 steps (3 passed)\n")).toBe(1);
    expect(scenariosExecuted("2 scenarios (1 failed, 1 passed)\n5 steps (1 failed, 4 passed)\n")).toBe(2);
  });
  it("cucumber-js: skipped-only is zero executed", () => {
    expect(scenariosExecuted("1 scenario (1 skipped)\n1 step (1 skipped)\n")).toBe(0);
  });
  it("behave: zero, one and mixed", () => {
    expect(scenariosExecuted("0 features passed, 0 failed, 0 skipped\n0 scenarios passed, 0 failed, 0 skipped\n0 steps passed, 0 failed, 0 skipped\n")).toBe(0);
    expect(scenariosExecuted("1 feature passed, 0 failed, 0 skipped\n1 scenario passed, 0 failed, 0 skipped\n")).toBe(1);
    expect(scenariosExecuted("0 features passed, 1 failed, 0 skipped\n1 scenario passed, 1 failed, 2 skipped\n")).toBe(2);
  });
  it("unrecognised output gives null", () => {
    expect(scenariosExecuted("all good")).toBeNull();
  });
});

describe("run time limit (FR70, M44a-AC1)", () => {
  const dir = mkdtempSync(join(tmpdir(), "task-checks-run-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const alive = (pid: number) => {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  };

  it("stops a bun run script whose child sleeps past the limit, close to the limit, and kills the child", async () => {
    const pidFile = join(dir, "sleep.pid");
    // the script's shell records the pid of its sleeping child, then waits on it
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({ name: "slow", scripts: { slow: `echo started; sleep 20 & echo $! > ${pidFile}; wait; echo done` } })
    );
    const limit = 1000;
    const started = Date.now();
    const r = await run(["bun", "run", "slow"], dir, limit);
    const elapsed = Date.now() - started;
    expect(r.timedOut).toBe(true);
    expect(r.code).not.toBe(0);
    expect(r.output).toContain("started");
    // bun echoes the script line (which contains "echo done"); the script itself never printed it
    expect(r.output).not.toMatch(/^done$/m);
    expect(elapsed).toBeLessThan(limit + 3000);
    const pid = Number(readFileSync(pidFile, "utf-8").trim());
    expect(pid).toBeGreaterThan(0);
    const deadline = Date.now() + 2000;
    while (alive(pid) && Date.now() < deadline) await Bun.sleep(50);
    expect(alive(pid)).toBe(false);
  }, 30000);

  it("a command that finishes normally keeps its exit code and full output", async () => {
    const big = "x".repeat(200000);
    writeFileSync(join(dir, "big.txt"), big);
    expect(await run(["cat", "big.txt"], dir, 5000)).toEqual({ code: 0, output: big, timedOut: false });
    const fail = await run(["bun", "-e", "console.log('out'); console.error('err'); process.exit(3)"], dir, 5000);
    expect(fail).toEqual({ code: 3, output: "out\nerr\n", timedOut: false });
  }, 30000);
});

describe("planner unit_test_command through a symlink pointing outside (M44a review cycle 2, Finding 1)", () => {
  const dir = mkdtempSync(join(tmpdir(), "task-checks-link-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const wt = join(dir, "wt");
  const out = join(dir, "outside");
  const marker = join(out, "marker");
  mkdirSync(wt, { recursive: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "a.test.ts"), `import { test } from "bun:test";\nimport { writeFileSync } from "fs";\ntest("outside", () => writeFileSync(${JSON.stringify(marker)}, "ran"));\n`);
  symlinkSync("../outside", join(wt, "link"));

  it("is refused and recorded as an off-list planner command is (exit 126), and the outside test is not run", async () => {
    const records: CheckRecord[] = [];
    const task = { goal: "g", files: ["src/a.ts"], unit_test_command: "bun test ./link/a.test.ts", scenarios: [] };
    const commands = { unit: "bun test", typecheck: "true", lint: "true", scenarios: "true" };
    const r = await runTaskChecks({ worktree: wt, commands, language: "typescript", task, taskIndex: 0 }, (c) => records.push(c));
    expect(r.ok).toBe(false);
    expect(records.map((c) => `${c.check}:${c.exit_status}`)).toEqual(["lint:0", "typecheck:0", `unit:${REFUSED_EXIT_STATUS}`]);
    expect(REFUSED_EXIT_STATUS).toBe(126);
    expect(records[2].command).toBe("bun test ./link/a.test.ts");
    expect(records[2].output).toContain('"./link/a.test.ts"');
    expect(existsSync(marker)).toBe(false);
  }, 30000);
});

describe("a bare Python tool in a unit test command runs as `uv run` (M51zc-AC2)", () => {
  const TS_COMMANDS = { unit: "bun test", typecheck: "bun run typecheck", lint: "bun run lint", scenarios: "bun run scenarios" };
  const NON_UV_PY = { unit: "pytest", typecheck: "pyright", lint: "ruff check", scenarios: "behave" };
  const task = (unit_test_command: string) => ({ goal: "g", files: ["src/a.py"], unit_test_command, scenarios: [] });
  const unitArgv = (commands: typeof PYTHON_COMMANDS, command: string) => planChecks(commands, task(command)).find((c) => c.check === "unit")?.argv;
  // the bare tools the allow-list offers, derived so a tool added later is covered
  const bareTools = [...new Set(LANGUAGE_TOOLS.python.filter((p) => p[0] !== "uv").map((p) => p[0]))];

  it("the bare tools derived from the allow-list are pytest, pyright, mypy, behave, ruff", () => {
    expect(bareTools).toEqual(["pytest", "pyright", "mypy", "behave", "ruff"]);
  });

  it("each bare Python tool becomes `uv run <same words>` for a project whose commands use uv run", () => {
    for (const command of ["pytest tests/test_greet.py", "pyright", "mypy src", "behave", "ruff check src", "ruff format"]) {
      expect(unitArgv(PYTHON_COMMANDS, command)).toEqual(["uv", "run", ...command.split(" ")]);
    }
    for (const tool of bareTools) expect(unitTestArgv(`${tool} x`, PYTHON_COMMANDS)).toEqual(["uv", "run", tool, "x"]);
  });

  it("a project is one that uses uv run when any one of its unit, lint, typecheck or scenarios commands does", () => {
    expect(unitTestArgv("pytest", { ...NON_UV_PY, lint: "uv run ruff check" })).toEqual(["uv", "run", "pytest"]);
    expect(unitTestArgv("pytest", { ...NON_UV_PY, scenarios: "uv run behave" })).toEqual(["uv", "run", "pytest"]);
  });

  it("a command that already starts with uv run is unchanged", () => {
    expect(unitArgv(PYTHON_COMMANDS, "uv run pytest tests/x.py")).toEqual(["uv", "run", "pytest", "tests/x.py"]);
  });

  it("a TypeScript project's unit command is unchanged", () => {
    expect(unitArgv(TS_COMMANDS, "bun test src/x.test.ts")).toEqual(["bun", "test", "src/x.test.ts"]);
    expect(unitArgv(TS_COMMANDS, "pytest tests/x.py")).toEqual(["pytest", "tests/x.py"]);
  });

  it("a Python-tool command for a project whose commands do not use uv run is unchanged", () => {
    expect(unitArgv(NON_UV_PY, "pytest tests/x.py")).toEqual(["pytest", "tests/x.py"]);
  });

  it("other commands and an empty command are unchanged", () => {
    expect(unitTestArgv("python -m pytest", PYTHON_COMMANDS)).toEqual(["python", "-m", "pytest"]);
    expect(unitTestArgv("  ", PYTHON_COMMANDS)).toEqual([]);
  });

  it("the allow-list is unchanged: a plan may still name bare pytest", () => {
    expect(allowedUnitTestCommands(PYTHON_COMMANDS, "python")).toEqual(["uv run pytest", "pytest"]);
    expect(checkCommand(["pytest", "tests/test_greet.py"], PYTHON_COMMANDS, "python")).toEqual({ ok: true });
    expect(checkCommand(["uv", "run", "pytest", "tests/test_greet.py"], PYTHON_COMMANDS, "python")).toEqual({ ok: true });
  });

  it("runTaskChecks records and allow-list-checks the rewritten command", async () => {
    const dir = mkdtempSync(join(tmpdir(), "task-checks-uv-"));
    try {
      const records: CheckRecord[] = [];
      const commands = { unit: "uv run pytest", typecheck: "true", lint: "true", scenarios: "true" };
      await runTaskChecks({ worktree: dir, commands, language: "python", task: task("pytest tests/test_greet.py"), taskIndex: 0 }, (c) => records.push(c));
      const unit = records.find((c) => c.check === "unit");
      expect(unit?.command).toBe("uv run pytest tests/test_greet.py");
      expect(unit?.exit_status).not.toBe(REFUSED_EXIT_STATUS);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60000);
});
