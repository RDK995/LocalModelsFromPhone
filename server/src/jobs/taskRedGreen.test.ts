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

// FR182 (2), (4), (5): a red test that reads project files its task may not create, and that do not exist, is turned down before lint and unit run.
// Run 2026-11-09T18-33-53-308Z-tbjuyo's package.test.ts (job ab1b6ec1, task 1), copied verbatim.
const TBJUYO_PACKAGE_TEST = String.raw`import { describe, it, expect } from "bun:test";
import { readFileSync } from "fs";

describe("React dependencies", () => {
  it("should have react in devDependencies", () => {
    const packageJson = JSON.parse(readFileSync("package.json", "utf-8"));
    expect(packageJson.devDependencies).toHaveProperty("react");
  });

  it("should have @vitejs/plugin-react in devDependencies", () => {
    const packageJson = JSON.parse(readFileSync("package.json", "utf-8"));
    expect(packageJson.devDependencies).toHaveProperty("@vitejs/plugin-react");
  });

  it("should have react-dom in devDependencies", () => {
    const packageJson = JSON.parse(readFileSync("package.json", "utf-8"));
    expect(packageJson.devDependencies).toHaveProperty("react-dom");
  });
});

describe("Entry point files", () => {
  it("should have index.html", () => {
    const html = readFileSync("index.html", "utf-8");
    expect(html.length).toBeGreaterThan(0);
    expect(html).toContain("<div id=\"root\"></div>");
  });

  it("should have vite.config.ts", () => {
    const config = readFileSync("vite.config.ts", "utf-8");
    expect(config.length).toBeGreaterThan(0);
    expect(config).toContain("react()");
  });

  it("should have src/main.tsx", () => {
    const main = readFileSync("src/main.tsx", "utf-8");
    expect(main.length).toBeGreaterThan(0);
    expect(main).toContain("ReactDOM.createRoot");
  });
});
`;

describe("checkRedStage reads of files the task may not create (FR182)", () => {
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
    const dir = mkdtempSync(join(tmpdir(), "red-outside-"));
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
  const TEST = "package.test.ts";
  const FILES = ["package.json", "index.html"];
  // runs is empty exactly when no lint or unit command ran.
  const stage = (worktree: string, taskFiles?: string[], fileOwners?: Map<string, number>) =>
    checkRedStage({
      worktree,
      testFile: TEST,
      unitTestCommand: `bun test ${TEST}`,
      commands: TYPESCRIPT_COMMANDS,
      language: "typescript",
      lintFile: "",
      ...(taskFiles ? { taskFiles } : {}),
      ...(fileOwners ? { fileOwners } : {}),
    });
  const WITHOUT_OUTSIDE = TBJUYO_PACKAGE_TEST.replace(/  it\("should have vite\.config\.ts"[\s\S]*?\n  \}\);\n/, "").replace(/  it\("should have src\/main\.tsx"[\s\S]*?\n  \}\);\n/, "");
  const BASE = { "package.json": '{"devDependencies":{}}\n', "index.html": "<html></html>\n" };

  it("turns down the tbjuyo test, naming the two files and this task's files, without running anything", async () => {
    const r = await stage(repoWith(TEST, TBJUYO_PACKAGE_TEST, BASE), FILES);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("Red stage: package.test.ts reads vite.config.ts, src/main.tsx, which this task may not create. Test only this task's files: package.json, index.html.");
    expect(r.runs).toEqual([]);
  }, 60000);

  it("names the owning tasks when fileOwners is given", async () => {
    const owners = new Map([["vite.config.ts", 2], ["src/main.tsx", 3]]);
    const r = await stage(repoWith(TEST, TBJUYO_PACKAGE_TEST, BASE), FILES, owners);
    expect(r.ok).toBe(false);
    expect(r.reason).toContain(" (they belong to task 2, task 3)");
    expect(r.runs).toEqual([]);
  }, 60000);

  it("accepts the tbjuyo test once the two out-of-task checks are removed, as a valid red", async () => {
    const r = await stage(repoWith(TEST, WITHOUT_OUTSIDE, BASE), FILES);
    expect(r.ok).toBe(true);
    expect(r.runs.length).toBe(1);
    expect(r.runs[0].exit_status).not.toBe(0);
  }, 60000);

  it("does not turn the tbjuyo test down for this reason when the two files exist in the worktree", async () => {
    const r = await stage(repoWith(TEST, TBJUYO_PACKAGE_TEST, { ...BASE, "vite.config.ts": "export default {};\n", "src/main.tsx": "export {};\n" }), FILES);
    expect(r.reason).not.toContain("which this task may not create");
    expect(r.runs.length).toBe(1);
  }, 60000);

  it("without taskFiles behaves as today: the unit command runs", async () => {
    const r = await stage(repoWith(TEST, TBJUYO_PACKAGE_TEST, BASE));
    expect(r.reason).not.toContain("which this task may not create");
    expect(r.runs.length).toBe(1);
  }, 60000);
});

// FR183 (3), (4), (5): a red test with no checks, or whose test body always throws, is turned down before FR182's check, lint and the unit run.
// Run 2026-11-09T19-44-39-431Z-rbu9pd, job 30a7f91b, task 3: src/main.test.tsx, copied verbatim from .harness/tasks/M63zzzm-rbu9pd-main.test.tsx.txt.
const RBU9PD_MAIN_TEST = String.raw`import { describe, it } from "bun:test";
import { expect } from "bun:test";

// This test verifies that src/main.tsx exists and references App.
// Since main.tsx does not exist yet, this test should fail with a module resolution error.
describe("src/main.tsx", () => {
  it("should import the App component and render it into #root", async () => {
    const mod = await import("./main");
    // If we reach here, main.tsx exists. We expect it to not exist yet for this red stage.
    throw new Error("src/main.tsx should not exist yet in the red stage");
  });
});
`;

describe("checkRedStage tests with no checks or that always throw (FR183)", () => {
  const dirs: string[] = [];
  afterAll(() => {
    for (const d of dirs) rmSync(d, { recursive: true, force: true });
  });
  const git = (cwd: string, ...args: string[]) => {
    const r = Bun.spawnSync(["git", ...args], { cwd });
    if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.toString()}`);
  };
  /** A real git worktree with a baseline commit, then `file` written so it is the only changed path. */
  function repoWith(file: string, source: string): string {
    const dir = mkdtempSync(join(tmpdir(), "red-nochecks-"));
    dirs.push(dir);
    git(dir, "init", "-q");
    git(dir, "config", "user.name", "t");
    git(dir, "config", "user.email", "t@example.com");
    writeFileSync(join(dir, "README.md"), "base\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", "base");
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), source);
    return dir;
  }
  const TEST = "src/main.test.tsx";
  // runs is empty exactly when no lint or unit command ran.
  const stage = (worktree: string, taskFiles?: string[]) =>
    checkRedStage({ worktree, testFile: TEST, unitTestCommand: `bun test ${TEST}`, commands: TYPESCRIPT_COMMANDS, language: "typescript", lintFile: "", ...(taskFiles ? { taskFiles } : {}) });
  const THROW = 'throw new Error("src/main.tsx should not exist yet in the red stage");';
  const WITH_EXPECT = RBU9PD_MAIN_TEST.replace(THROW, 'expect(await import("./main")).toBeDefined();');
  const NO_CHECKS = 'import { describe, it } from "bun:test";\n\ndescribe("main", () => {\n  it("loads", async () => {\n    const mod = await import("./main");\n    void mod;\n  });\n});\n';

  it("turns down the rbu9pd test as always throwing, without running anything", async () => {
    const r = await stage(repoWith(TEST, RBU9PD_MAIN_TEST), ["src/main.tsx"]);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('Red stage: src/main.test.tsx always throws in "should import the App component and render it into #root", so it can never pass. Check what the task\'s code does with expect(...).');
    expect(r.runs).toEqual([]);
  }, 60000);

  it("accepts the rbu9pd test with the throw replaced by an expect, as a valid red (Cannot find module './main')", async () => {
    const r = await stage(repoWith(TEST, WITH_EXPECT), ["src/main.tsx"]);
    expect(r.ok).toBe(true);
    expect(r.runs.length).toBe(1);
    expect(r.runs[0].exit_status).not.toBe(0);
    expect(r.runs[0].output).toContain("./main");
  }, 60000);

  it("turns down a test with no checks and no throw, without running anything", async () => {
    const r = await stage(repoWith(TEST, NO_CHECKS), ["src/main.tsx"]);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("Red stage: src/main.test.tsx has no checks, so it can never pass. Check what the task's code does with expect(...).");
    expect(r.runs).toEqual([]);
  }, 60000);

  it("without taskFiles the rbu9pd test behaves as today: the unit command runs", async () => {
    const r = await stage(repoWith(TEST, RBU9PD_MAIN_TEST));
    expect(r.reason).not.toContain("always throws");
    expect(r.reason).not.toContain("no checks");
    expect(r.runs.length).toBe(1);
  }, 60000);
});

// FR184 (3): files the server set up itself do not count as the worker's other changes in the red stage.
describe("checkRedStage serverFiles (FR184 (3))", () => {
  const dirs: string[] = [];
  afterAll(() => {
    for (const d of dirs) rmSync(d, { recursive: true, force: true });
  });
  const git = (cwd: string, ...args: string[]) => {
    const r = Bun.spawnSync(["git", ...args], { cwd });
    if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.toString()}`);
  };
  function repoWithServerFiles(): string {
    const dir = mkdtempSync(join(tmpdir(), "red-server-files-"));
    dirs.push(dir);
    git(dir, "init", "-q");
    git(dir, "config", "user.name", "t");
    git(dir, "config", "user.email", "t@example.com");
    writeFileSync(join(dir, "README.md"), "base\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", "base");
    writeFileSync(join(dir, "a.test.ts"), 'import { test, expect } from "bun:test";\nimport { shout } from "./shout.ts";\ntest("y", () => {\n  expect(shout("a")).toBe("A");\n});\n');
    writeFileSync(join(dir, "bunfig.toml"), '[test]\npreload = ["./test/happydom.ts"]\n');
    return dir;
  }
  const stage = (worktree: string, serverFiles?: string[]) =>
    checkRedStage({ worktree, testFile: "a.test.ts", unitTestCommand: "bun test a.test.ts", commands: TYPESCRIPT_COMMANDS, language: "typescript", lintFile: "", ...(serverFiles ? { serverFiles } : {}) });

  it("turns down an extra changed file when no serverFiles are given, and accepts it when the server owns it", async () => {
    const dir = repoWithServerFiles();
    const without = await stage(dir);
    expect(without.ok).toBe(false);
    expect(without.reason).toContain("bunfig.toml also changed");
    expect((await stage(repoWithServerFiles(), ["bunfig.toml"])).ok).toBe(true);
  }, 60000);

  it("FR185 (1): an install's package.json and bun.lock listed as serverFiles do not count as other changes; any other file still does", async () => {
    const dir = repoWithServerFiles();
    writeFileSync(join(dir, "package.json"), "{}\n");
    writeFileSync(join(dir, "bun.lock"), "# lock\n");
    const ok = await stage(dir, ["bunfig.toml", "package.json", "bun.lock"]);
    expect(ok.reason).not.toContain("only the test file");
    expect(ok.ok).toBe(true);
    const dir2 = repoWithServerFiles();
    writeFileSync(join(dir2, "package.json"), "{}\n");
    writeFileSync(join(dir2, "other.ts"), "x\n");
    const bad = await stage(dir2, ["bunfig.toml", "package.json"]);
    expect(bad.ok).toBe(false);
    expect(bad.reason).toContain("only the test file a.test.ts may change, but other.ts also changed");
  }, 60000);
});

// FR208 (1): the no-test-change turn-down carries a flag; no other turn-down does.
describe("checkRedStage noTestChange flag (FR208 (1))", () => {
  const dirs: string[] = [];
  afterAll(() => {
    for (const d of dirs) rmSync(d, { recursive: true, force: true });
  });
  const git = (cwd: string, ...args: string[]) => {
    const r = Bun.spawnSync(["git", ...args], { cwd });
    if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.toString()}`);
  };
  function repo(): string {
    const dir = mkdtempSync(join(tmpdir(), "red-notestchange-"));
    dirs.push(dir);
    git(dir, "init", "-q");
    git(dir, "config", "user.name", "t");
    git(dir, "config", "user.email", "t@example.com");
    writeFileSync(join(dir, "README.md"), "base\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", "base");
    return dir;
  }
  const stage = (worktree: string) =>
    checkRedStage({ worktree, testFile: "a.test.ts", unitTestCommand: "bun test a.test.ts", commands: TYPESCRIPT_COMMANDS, language: "typescript", lintFile: "" });

  it("sets noTestChange on the no-test-change turn-down, whether the test file is missing or unchanged", async () => {
    const missing = await stage(repo());
    expect(missing.ok).toBe(false);
    expect(missing.reason).toContain("Red stage: there was no test change; a.test.ts is the same as before.");
    expect(missing.noTestChange).toBe(true);
    const dir = repo();
    writeFileSync(join(dir, "a.test.ts"), "x\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", "test");
    const same = await stage(dir);
    expect(same.noTestChange).toBe(true);
  }, 60000);

  it("leaves noTestChange off when other files changed", async () => {
    const dir = repo();
    writeFileSync(join(dir, "other.ts"), "x\n");
    const r = await stage(dir);
    expect(r.ok).toBe(false);
    expect(r.reason).toContain("also changed");
    expect(r.noTestChange).toBeUndefined();
  }, 60000);
});
