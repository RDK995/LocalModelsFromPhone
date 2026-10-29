import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { validatePlan, unitTestFilesInCommand, isConfigOnlyTask, RED_GREEN_PLAN_SCHEMA, PLAN_SCHEMA } from "./taskPlan";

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

describe("validatePlan fix wording and test-only tasks (M51zi)", () => {
  const wt = mkdtempSync(join(tmpdir(), "plan-fixwording-"));
  mkdirSync(join(wt, "tests"), { recursive: true });
  writeFileSync(join(wt, "tests", "test_old.py"), "");
  const o = { approvedScenarioNames: ["Shout at Ann", "Whisper"], worktreePath: wt };
  const why = (plan: unknown, extra: object = {}): string => {
    const r = validatePlan(plan, { ...o, ...extra });
    if (r.ok) throw new Error("expected a rejection");
    return r.reasons.join("\n");
  };
  afterAll(() => rmSync(wt, { recursive: true, force: true }));

  it("M51zi-AC2: not JSON says to reply with only the JSON plan", () => {
    const r = why("not json");
    expect(r).toContain("The reply was not JSON. Reply with only the JSON plan and no other text.");
  });

  it("M51zi-AC2: wrong shape says to give one object with a tasks list", () => {
    const r = why({ tasks: [] });
    expect(r).toContain("with at least one task.");
    expect(r).toContain(' Reply with one JSON object whose "tasks" list holds at least one task.');
  });

  it("M51zi-AC2: missing fields says to give all four fields", () => {
    const r = why({ tasks: [task(), { goal: "x" }] });
    expect(r).toContain("Task 2 needs a goal (text)");
    expect(r).toContain(" Give task 2 all four fields with those types.");
  });

  it("M51zi-AC2: file count says how to fix the count", () => {
    const r = why({ tasks: [task({ files: ["a.ts", "b.ts", "c.ts"] })] });
    expect(r).toContain("lists 3 files; a task must list 1 to 2.");
    expect(r).toContain(" Give task 1 1 to 2 files: list the file it changes, or move extra files into another task.");
  });

  it("M51zi-AC2: bad path says to use a relative path", () => {
    const r = why({ tasks: [task({ files: ["../outside.ts"] })] });
    expect(r).toContain('Task 1 names the file "../outside.ts", which is absolute, contains "..", or is outside the project.');
    expect(r).toContain(' Use a path relative to the project folder, such as "src/name.ts", with no "..".');
  });

  it("M51zi-AC2: a refused unit command says to use an allowed command", () => {
    const checkUnitCommand = () => ({ ok: false as const, reason: "Refused." });
    const r = why({ tasks: [task({ unit_test_command: "python x" })] }, { checkUnitCommand });
    expect(r).toContain('Task 1\'s unit_test_command "python x" is not allowed. Refused.');
    expect(r).toContain(" Use one of the allowed unit test commands named in the instructions.");
  });

  it("M51zi-AC2: a missing test file says to add it to the task or run an existing one", () => {
    const r = why({ tasks: [task({ unit_test_command: "pytest tests/test_farewell.py" })] });
    expect(r).toContain("A task's unit test file must already exist or be one of that task's files.");
    expect(r).toContain(` Add "tests/test_farewell.py" to task 1's files, or run a test file that already exists.`);
  });

  it("M51zi-AC2: an unapproved scenario says to use an approved name or remove it", () => {
    const r = why({ tasks: [task({ scenarios: ["Shout at Ann", "Whisper", "Invented"] })] });
    expect(r).toContain('Task 1 names the scenario "Invented", which is not one of the approved scenarios.');
    expect(r).toContain(' Use the exact name of an approved scenario, or remove "Invented" from task 1.');
  });

  it("M51zi-AC2: an uncovered scenario says to add it to a task", () => {
    const r = why({ tasks: [task({ scenarios: ["Shout at Ann"] })] });
    expect(r).toContain('The approved scenario "Whisper" is not covered by any task.');
    expect(r).toContain(' Add "Whisper" to the scenarios of the task that delivers it.');
  });

  it("M51zi-AC1: a later task that only adds a new test file for earlier code is rejected", () => {
    const plan = {
      tasks: [
        task({ files: ["src/farewell.ts"], scenarios: ["Shout at Ann"] }),
        task({ files: ["src/farewell.test.ts"], unit_test_command: "bun test src/farewell.test.ts", scenarios: ["Whisper"] }),
      ],
    };
    const r = why(plan);
    expect(r).toContain('Task 2 only adds the new test file(s) "src/farewell.test.ts" for code that task 1 changes');
    expect(r).toContain("Put a new test in the same task as the code it tests");
    expect(r).toContain("list it in task 1's files, have task 1's unit_test_command run it, and move task 2's scenarios to task 1.");
  });

  it("M51zi-AC1: the Python shape is rejected the same way", () => {
    const plan = {
      tasks: [
        task({ files: ["greet/farewell.py"], scenarios: ["Shout at Ann"] }),
        task({ files: ["tests/test_farewell.py"], unit_test_command: "pytest tests/test_farewell.py", scenarios: ["Whisper"] }),
      ],
    };
    expect(why(plan)).toContain('Task 2 only adds the new test file(s) "tests/test_farewell.py" for code that task 1 changes');
  });

  it("M51zi-AC1: code and its new test together in one task is accepted", () => {
    const plan = { tasks: [task({ files: ["src/farewell.ts", "src/farewell.test.ts"], unit_test_command: "bun test src/farewell.test.ts" })] };
    expect(validatePlan(plan, o).ok).toBe(true);
  });

  it("M51zi-AC1: task 1 holding only a new test file is not rejected", () => {
    const plan = { tasks: [task({ files: ["src/farewell.test.ts"], unit_test_command: "bun test src/farewell.test.ts" })] };
    expect(validatePlan(plan, o).ok).toBe(true);
  });

  it("M51zi-AC1: a test-only task whose test file already exists is not rejected", () => {
    const plan = {
      tasks: [
        task({ files: ["greet/farewell.py"], scenarios: ["Shout at Ann"] }),
        task({ files: ["tests/test_old.py"], unit_test_command: "pytest tests/test_old.py", scenarios: ["Whisper"] }),
      ],
    };
    expect(validatePlan(plan, o).ok).toBe(true);
  });

  it("M51zi-AC1: a test-only task is not rejected when every earlier task lists only test files", () => {
    const plan = {
      tasks: [
        task({ files: ["src/a.test.ts"], unit_test_command: "bun test src/a.test.ts", scenarios: ["Shout at Ann"] }),
        task({ files: ["src/b.test.ts"], unit_test_command: "bun test src/b.test.ts", scenarios: ["Whisper"] }),
      ],
    };
    expect(validatePlan(plan, o).ok).toBe(true);
  });

  it("M51zi-AC1: a test-only task whose test file an earlier task already lists is not rejected", () => {
    const plan = {
      tasks: [
        task({ files: ["src/farewell.ts", "src/farewell.test.ts"], unit_test_command: "bun test src/farewell.test.ts", scenarios: ["Shout at Ann"] }),
        task({ files: ["./src/farewell.test.ts"], unit_test_command: "bun test src/farewell.test.ts", scenarios: ["Whisper"] }),
      ],
    };
    expect(validatePlan(plan, o).ok).toBe(true);
  });
});

describe("M51zzn: trackedFiles decides which test files exist", () => {
  const wt = mkdtempSync(join(tmpdir(), "plan-tracked-"));
  mkdirSync(join(wt, "src"), { recursive: true });
  writeFileSync(join(wt, "src/old.test.ts"), "// tracked\n");
  writeFileSync(join(wt, "src/left.test.ts"), "// left on disk by a failed attempt, untracked\n");
  afterAll(() => rmSync(wt, { recursive: true, force: true }));
  const o = { approvedScenarioNames: ["Shout at Ann"], worktreePath: wt };
  const tracked = new Set(["src/greet.ts", "src/old.test.ts"]);
  const running = (file: string) => ({ tasks: [task({ files: ["src/greet.ts"], unit_test_command: `bun test ${file}`, scenarios: ["Shout at Ann"] })] });
  const testOnly = {
    tasks: [
      task({ scenarios: ["Shout at Ann"] }),
      task({ files: ["src/left.test.ts"], unit_test_command: "bun test src/left.test.ts", scenarios: [] }),
    ],
  };

  it("an untracked file on disk counts as new for the unit test file check", () => {
    const r = validatePlan(running("src/left.test.ts"), { ...o, trackedFiles: tracked });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reasons.join("\n")).toContain(`Add "src/left.test.ts" to task 1's files`);
  });

  it("a tracked test file counts as existing for the unit test file check", () => {
    expect(validatePlan(running("src/old.test.ts"), { ...o, trackedFiles: tracked }).ok).toBe(true);
  });

  it("an untracked file on disk counts as new for the test-only task check", () => {
    const r = validatePlan(testOnly, { ...o, trackedFiles: tracked });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reasons.join("\n")).toContain("a test added after its code cannot fail first");
  });

  it("a tracked test file is not new for the test-only task check", () => {
    const plan = { tasks: [testOnly.tasks[0], { ...testOnly.tasks[1], files: ["src/old.test.ts"], unit_test_command: "bun test" }] };
    expect(validatePlan(plan, { ...o, trackedFiles: tracked }).ok).toBe(true);
  });

  it("without trackedFiles the disk decides, as before", () => {
    expect(validatePlan(running("src/left.test.ts"), o).ok).toBe(true);
    expect(validatePlan(testOnly, o).ok).toBe(true);
  });
});

describe("red/green plan (M63p T1, FR118)", () => {
  const rg = (plan: unknown) => validatePlan(plan, { ...opts, redGreen: true });
  const rgTask = (over: object = {}) =>
    task({ files: ["src/greet.ts", "src/other.ts"], test_file: "src/greet.test.ts", unit_test_command: "bun test src/greet.test.ts", ...over });
  const rgReasons = (plan: unknown): string => {
    const r = rg(plan);
    if (r.ok) throw new Error("expected a rejection");
    return r.reasons.join("\n");
  };

  it("isConfigOnlyTask decides by path only", () => {
    for (const f of ["package.json", "tsconfig.jsonc", "a/b.yaml", "ci.yml", "x.toml", ".env", ".env.local", ".eslintrc.json", ".prettierrc", ".npmrc", ".nvmrc", ".editorconfig", ".gitignore", ".gitattributes", "vite.config.ts", "eslint.config.js", "a/b.config.mjs", "bun.lock", "s.css", "s.scss", "README.md", "notes.txt", "docs/a/b.png", "docs/x.py"]) {
      expect([f, isConfigOnlyTask([f])]).toEqual([f, true]);
    }
    for (const f of ["src/a.ts", "a.py", "a.tsx", "a.js", "a.jsx", "src/a.test.ts", "tests/test_a.py", "src/docs/x.ts", "config.ts"]) {
      expect([f, isConfigOnlyTask([f])]).toEqual([f, false]);
    }
    expect(isConfigOnlyTask(["a.json", "README.md"])).toBe(true);
    expect(isConfigOnlyTask(["a.json", "src/a.ts"])).toBe(false);
    expect(isConfigOnlyTask([])).toBe(false);
  });

  it("the red/green schema adds a required test_file and leaves PLAN_SCHEMA alone", () => {
    const item = (s: any) => s.properties.tasks.items;
    expect(item(RED_GREEN_PLAN_SCHEMA).properties.test_file).toEqual({ type: "string" });
    expect(item(RED_GREEN_PLAN_SCHEMA).required).toContain("test_file");
    expect(item(RED_GREEN_PLAN_SCHEMA).properties.files.maxItems).toBe(2);
    expect(item(PLAN_SCHEMA).properties.test_file).toBeUndefined();
    expect(item(PLAN_SCHEMA).required).not.toContain("test_file");
  });

  it("accepts a task with 2 files plus its own test_file", () => {
    const plan = { tasks: [rgTask({ scenarios: ["Shout at Ann", "Whisper"] })] };
    expect(rg(plan)).toEqual({ ok: true, plan });
  });

  it("without redGreen a test_file is not required", () => {
    expect(validatePlan({ tasks: [task()] }, opts).ok).toBe(true);
  });

  it("rejects a source task with a missing or empty test_file", () => {
    const { test_file: _t, ...noFile } = rgTask() as any;
    expect(rgReasons({ tasks: [noFile] })).toContain("test_file");
    expect(rgReasons({ tasks: [rgTask({ test_file: "" })] })).toContain("Task 1");
  });

  it("rejects a test_file the unit test command does not run", () => {
    expect(rgReasons({ tasks: [rgTask({ unit_test_command: "bun test" })] })).toContain("src/greet.test.ts");
  });

  it("rejects a test_file that is not a test file, or is also in files, or is outside the project", () => {
    expect(rgReasons({ tasks: [rgTask({ test_file: "src/greet.ts", unit_test_command: "bun test src/greet.ts" })] })).toContain("not a test file");
    expect(rgReasons({ tasks: [rgTask({ files: ["src/greet.ts", "src/greet.test.ts"] })] })).toContain("also");
    expect(rgReasons({ tasks: [rgTask({ test_file: "../x.test.ts", unit_test_command: "bun test ../x.test.ts" })] })).toContain("Task 1");
  });

  it("accepts a config-only task with test_file empty or absent", () => {
    expect(rg({ tasks: [task({ files: ["package.json"], test_file: "" })] }).ok).toBe(true);
    expect(rg({ tasks: [task({ files: ["package.json", "README.md"] })] }).ok).toBe(true);
  });
});
