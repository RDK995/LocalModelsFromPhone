import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { checkRedStage, usesRedGreen } from "./taskRedGreen";
import { crashReason } from "./redCrash";
import { fixedValuesReason, usesNoTaskFileReason } from "./redTestShape";
import { TYPESCRIPT_COMMANDS } from "./createProject";
import type { PlannedTask } from "./taskPlan";

const task = (over: Partial<PlannedTask>): PlannedTask => ({ goal: "g", files: ["src/a.ts"], unit_test_command: "bun test src/a.test.ts", scenarios: [], test_file: "src/a.test.ts", ...over });

describe("usesRedGreen (FR118)", () => {
  it("is on for a source task with a test file in a red/green job", () => {
    expect(usesRedGreen("red_green", task({}))).toBe(true);
  });
  it("is off for a job without the rule", () => {
    expect(usesRedGreen(undefined, task({}))).toBe(false);
  });
  it("is off for a config-only task or one without a test file", () => {
    expect(usesRedGreen("red_green", task({ files: ["package.json"], test_file: "" }))).toBe(false);
    expect(usesRedGreen("red_green", task({ test_file: "" }))).toBe(false);
    expect(usesRedGreen("red_green", task({ test_file: undefined }))).toBe(false);
  });
});

// FR174: a red test file that crashes on load is rejected; missing bun:test names are added.
describe("checkRedStage load crash and bun:test imports (FR174)", () => {
  const dirs: string[] = [];
  afterAll(() => {
    for (const d of dirs) rmSync(d, { recursive: true, force: true });
  });
  const git = (cwd: string, ...args: string[]) => {
    const r = Bun.spawnSync(["git", ...args], { cwd });
    if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.toString()}`);
  };
  /** A real git worktree with one baseline commit, then `file` written so it is the only changed path. */
  function repoWith(file: string, source: string): string {
    const dir = mkdtempSync(join(tmpdir(), "red-crash-"));
    dirs.push(dir);
    git(dir, "init", "-q");
    git(dir, "config", "user.name", "t");
    git(dir, "config", "user.email", "t@example.com");
    writeFileSync(join(dir, "README.md"), "base\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", "base");
    writeFileSync(join(dir, file), source);
    return dir;
  }
  const stage = (worktree: string, testFile: string) =>
    checkRedStage({ worktree, testFile, unitTestCommand: `bun test ${testFile}`, commands: TYPESCRIPT_COMMANDS, language: "typescript", lintFile: "" });

  it("rejects a test file that crashes while loading, naming the file and the error", async () => {
    const src = 'import { test, expect } from "bun:test";\nnotDefinedAnywhere();\ntest("y", () => {\n  expect(1).toBe(2);\n});\n';
    const r = await stage(repoWith("a.test.ts", src), "a.test.ts");
    expect(r.ok).toBe(false);
    expect(r.reason).toBe(crashReason("a.test.ts", "ReferenceError: notDefinedAnywhere is not defined"));
    expect(r.runs.length).toBe(1);
    expect(r.runs[0].exit_status).not.toBe(0);
    expect(r.output).toBeTruthy();
    expect(r.importsAdded).toBeUndefined();
  }, 60000);

  it("accepts a test file whose import of a missing module fails at run time", async () => {
    const src = 'import { test, expect } from "bun:test";\nimport { shout } from "./shout.ts";\ntest("y", () => {\n  expect(shout("a")).toBe("A");\n});\n';
    const r = await stage(repoWith("a.test.ts", src), "a.test.ts");
    expect(r.ok).toBe(true);
    expect(r.importsAdded).toBeUndefined();
  }, 60000);

  it("adds a missing bun:test name to the import before the run and reports it", async () => {
    const src = "import { test, expect } from 'bun:test';\nimport { shout } from \"./shout.ts\";\ndescribe(\"x\", () => {\n  test(\"y\", () => {\n    expect(shout(\"a\")).toBe(\"A\");\n  });\n});\n";
    const dir = repoWith("b.test.ts", src);
    const r = await stage(dir, "b.test.ts");
    expect(readFileSync(join(dir, "b.test.ts"), "utf8")).toContain("import { test, expect, describe } from 'bun:test';");
    expect(r.importsAdded).toEqual(["describe"]);
    expect(r.ok).toBe(true);
  }, 60000);

  it("leaves a test file with nothing missing byte for byte and reports no imports added", async () => {
    const src = 'import { test, expect } from "bun:test";\nimport { shout } from "./shout.ts";\ntest("y", () => {\n  expect(shout("a")).toBe("A");\n});\n';
    const dir = repoWith("c.test.ts", src);
    const r = await stage(dir, "c.test.ts");
    expect(readFileSync(join(dir, "c.test.ts"), "utf8")).toBe(src);
    expect(r.importsAdded).toBeUndefined();
  }, 60000);
});

// FR181 (1)-(4): a red test that does not use the task's code, or checks only fixed values, is turned down before lint and unit run;
// a run whose only failures are a broken bun:test name is a crash.
describe("checkRedStage test shape and broken runner name (FR181)", () => {
  const dirs: string[] = [];
  afterAll(() => {
    for (const d of dirs) rmSync(d, { recursive: true, force: true });
  });
  const git = (cwd: string, ...args: string[]) => {
    const r = Bun.spawnSync(["git", ...args], { cwd });
    if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.toString()}`);
  };
  /** A real git worktree with a baseline commit holding `baseline` files, then `file` written so it is the only changed path. */
  function repoWith(file: string, source: string, baseline: Record<string, string> = {}): string {
    const dir = mkdtempSync(join(tmpdir(), "red-shape-"));
    dirs.push(dir);
    git(dir, "init", "-q");
    git(dir, "config", "user.name", "t");
    git(dir, "config", "user.email", "t@example.com");
    writeFileSync(join(dir, "README.md"), "base\n");
    for (const [path, text] of Object.entries(baseline)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    }
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", "base");
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), source);
    return dir;
  }
  const stage = (worktree: string, testFile: string, taskFiles?: string[]) =>
    checkRedStage({ worktree, testFile, unitTestCommand: `bun test ${testFile}`, commands: TYPESCRIPT_COMMANDS, language: "typescript", lintFile: "", ...(taskFiles ? { taskFiles } : {}) });

  const PAGE_TEST = "src/routes/+page.test.ts";
  const PAGE = ["src/routes/+page.svelte"];
  const PLACEHOLDER = "import { describe, it } from 'bun:test';\nimport { expect } from 'expect';\ndescribe('Welcome page', () => { it('displays a Welcome heading', () => { expect(false).toBe(true); }); });\n";

  it("turns down the faso38 placeholder as not using the task's file, without running anything", async () => {
    const r = await stage(repoWith(PAGE_TEST, PLACEHOLDER), PAGE_TEST, PAGE);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe(usesNoTaskFileReason(PAGE_TEST, PAGE));
    expect(r.reason).toContain("does not use");
    expect(r.runs).toEqual([]);
    expect(r.importsAdded).toEqual(["expect"]);
  }, 60000);

  it("turns down a test that imports the task's file but only compares fixed values", async () => {
    const src = 'import { describe, it, expect } from "bun:test";\nimport Page from "./+page.svelte";\ndescribe("p", () => { it("x", () => { void Page; expect(false).toBe(true); }); });\n';
    const r = await stage(repoWith(PAGE_TEST, src), PAGE_TEST, PAGE);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe(fixedValuesReason(PAGE_TEST));
    expect(r.runs).toEqual([]);
  }, 60000);

  it("accepts a test of src/greet.ts that imports ./greet and checks its result, though greet does not exist yet", async () => {
    const src = 'import { test, expect } from "bun:test";\nimport { greet } from "./greet";\ntest("y", () => {\n  expect(greet("a")).toBe("A");\n});\n';
    const r = await stage(repoWith("src/greet.test.ts", src), "src/greet.test.ts", ["src/greet.ts"]);
    expect(r.ok).toBe(true);
    expect(r.runs.length).toBe(1);
  }, 60000);

  it("without taskFiles the faso38 test behaves as before: the unit command runs and the failing test is accepted", async () => {
    const dir = repoWith(PAGE_TEST, PLACEHOLDER);
    const r = await stage(dir, PAGE_TEST);
    expect(r.importsAdded).toEqual(["expect"]);
    expect(readFileSync(join(dir, PAGE_TEST), "utf8")).toContain("bun:test");
    expect(r.runs.length).toBe(1);
    expect(r.ok).toBe(true);
  }, 60000);

  it("turns down a run whose only failure is a broken bun:test name, as a crash", async () => {
    const src = 'import { describe, it } from "bun:test";\nimport { greet } from "./greet";\ndescribe("g", () => { it("x", () => { const { expect } = globalThis as any; expect(greet("a")).toBe("A"); }); });\n';
    const r = await stage(repoWith("src/greet.test.ts", src, { "src/greet.ts": "export const greet = (n: string) => n;\n" }), "src/greet.test.ts", ["src/greet.ts"]);
    expect(r.ok).toBe(false);
    expect(r.reason).toContain("crashed before any test ran");
    expect(r.reason).toContain("expect is not a function");
    expect(r.output).toBeTruthy();
  }, 60000);
});
