import { describe, expect, test } from "bun:test";
import { blockDecision, failurePointers, isOffLimits, type OffLimitsContext } from "./offLimits";

// FR243 (1), (2): which files a failure points at, and whether a task is blocked on files it may not change.

const ctx: OffLimitsContext = {
  lockedRedTest: "src/App.test.tsx",
  lockedChecks: ["src/other.test.ts"],
  jobFiles: ["src/App.tsx", "src/App.test.tsx", "src/util.ts"],
  serverFiles: ["test/happydom.ts", "bunfig.toml"],
};

const TSC_IN_TEST = "src/App.test.tsx(4,7): error TS2345: Argument of type 'string' is not assignable to parameter of type 'number'.\n$ tsc --noEmit";
const TSC_IN_JOB = "src/App.tsx(9,3): error TS7006: Parameter 'x' implicitly has an 'any' type.";
const TSC_TSCONFIG =
  "error TS5023: Unknown compiler option 'jsxx'. Check tsconfig.json for the setting.\n$ tsc --noEmit";
const TSC_DASH = "src/util.ts:12:5 - error TS2304: Cannot find name 'Given'.";
const TSC_NO_FILE = "error TS6053: Something broke with no named file.";
const BUN_ASSERT = `src/App.test.tsx:
12 |   expect(add(1, 1)).toBe(3);
error: expect(received).toBe(expected)

Expected: 3
Received: 2

      at <anonymous> (/work/proj/src/App.test.tsx:12:23)
(fail) adds > works [0.45ms]

 0 pass
 1 fail`;
const BUN_IMPORT = `src/App.test.tsx:
1 | import { App } from "./App";
error: Cannot find module './App' from '/work/proj/src/App.test.tsx'

      at /work/proj/src/App.test.tsx:1:1`;
const BUN_PRELOAD_CRASH = `error: Cannot find module 'happy-dom' from '/work/proj/test/happydom.ts'

      at /work/proj/test/happydom.ts:1:1
      at /work/proj/node_modules/foo/index.js:3:3`;
const BUN_SYNTAX = `src/util.test.ts:
error: Unexpected token '}'
      at /work/proj/src/util.ts:7:1`;
const LINT_COMPACT = "src/util.ts:3:10: 'x' is defined but never used [Error/no-unused-vars]";
const LINT_HEADER = "/work/proj/src/util.ts\n  3:10  error  'x' is defined but never used  no-unused-vars\n\n1 problem";
const PASSING = "bun test v1.2\n\n 3 pass\n 0 fail\nRan 3 tests across 1 file.";

describe("isOffLimits", () => {
  test.each([
    ["src/App.test.tsx", true, "the locked red test (also a job file)"],
    ["src/other.test.ts", true, "a locked check"],
    ["test/happydom.ts", true, "a server-written file"],
    ["tsconfig.json", true, "not a job file"],
    ["package.json", true, "not a job file"],
    ["bunfig.toml", true, "a server file"],
    ["node_modules/react/index.js", true, "under node_modules"],
    ["src/App.tsx", false, "a job file"],
    ["./src/util.ts", false, "leading ./ stripped"],
  ])("%s -> %p (%s)", (path, expected) => {
    expect(isOffLimits(path, ctx)).toBe(expected);
  });

  test("an absolute path under the project root is made relative first", () => {
    expect(isOffLimits("/work/proj/src/App.tsx", ctx, "/work/proj")).toBe(false);
    expect(isOffLimits("/work/proj/tsconfig.json", ctx, "/work/proj")).toBe(true);
    expect(isOffLimits("/work/proj/src/App.test.tsx", ctx, "/work/proj")).toBe(true);
  });
});

describe("failurePointers", () => {
  test("tsc path(line,col) form", () => {
    expect(failurePointers(TSC_IN_TEST)).toEqual([
      { file: "src/App.test.tsx", kind: "type", text: expect.stringContaining("TS2345") },
    ]);
  });
  test("tsc path:line:col - form", () => {
    expect(failurePointers(TSC_DASH)).toEqual([{ file: "src/util.ts", kind: "type", text: expect.stringContaining("TS2304") }]);
  });
  test("tsc error with no path is null, or tsconfig.json when the message names it", () => {
    expect(failurePointers(TSC_NO_FILE)[0].file).toBeNull();
    expect(failurePointers(TSC_TSCONFIG)[0]).toMatchObject({ file: "tsconfig.json", kind: "type" });
  });
  test("bun assertion mismatch points at the failing test file", () => {
    expect(failurePointers(BUN_ASSERT, { projectRoot: "/work/proj" })).toEqual([
      { file: "src/App.test.tsx", kind: "assertion", text: expect.stringContaining("expect(received)") },
    ]);
  });
  test("bun import error", () => {
    const p = failurePointers(BUN_IMPORT, { projectRoot: "/work/proj" });
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ file: "src/App.test.tsx", kind: "import" });
  });
  test("a crash in a preload points at the preload, not node_modules", () => {
    const p = failurePointers(BUN_PRELOAD_CRASH, { projectRoot: "/work/proj" });
    expect(p).toHaveLength(1);
    expect(p[0].file).toBe("test/happydom.ts");
  });
  test("syntax error", () => {
    expect(failurePointers(BUN_SYNTAX, { projectRoot: "/work/proj" })[0]).toMatchObject({ file: "src/util.ts", kind: "syntax" });
  });
  test("lint, compact and header forms", () => {
    expect(failurePointers(LINT_COMPACT)).toEqual([{ file: "src/util.ts", kind: "lint", text: expect.any(String) }]);
    expect(failurePointers(LINT_HEADER, { projectRoot: "/work/proj" })).toEqual([
      { file: "src/util.ts", kind: "lint", text: expect.any(String) },
    ]);
  });
  test("one pointer per distinct failure; passing output gives none", () => {
    expect(failurePointers(`${TSC_IN_TEST}\n${TSC_IN_TEST}\n${TSC_IN_JOB}`)).toHaveLength(2);
    expect(failurePointers(PASSING)).toEqual([]);
    expect(failurePointers("")).toEqual([]);
  });
});

describe("blockDecision", () => {
  test("blocked: tsc error in the locked red test", () => {
    const d = blockDecision({ output: TSC_IN_TEST, ctx });
    expect(d.blocked).toBe(true);
    expect(d.files).toEqual(["src/App.test.tsx"]);
    expect(d.reason).toContain("src/App.test.tsx");
  });
  test("blocked: type error located only in tsconfig.json", () => {
    const d = blockDecision({ output: TSC_TSCONFIG, ctx });
    expect(d.blocked).toBe(true);
    expect(d.files).toEqual(["tsconfig.json"]);
  });
  test("blocked: crash in a server-written file", () => {
    const d = blockDecision({ output: BUN_PRELOAD_CRASH, ctx, projectRoot: "/work/proj" });
    expect(d.blocked).toBe(true);
    expect(d.files).toEqual(["test/happydom.ts"]);
  });
  test("not blocked: one failure is in a job file the task may change", () => {
    const d = blockDecision({ output: `${TSC_IN_TEST}\n${TSC_IN_JOB}`, ctx });
    expect(d.blocked).toBe(false);
  });
  test("not blocked: a failure that points at no file", () => {
    expect(blockDecision({ output: `${TSC_IN_TEST}\n${TSC_NO_FILE}`, ctx }).blocked).toBe(false);
    expect(blockDecision({ output: TSC_NO_FILE, ctx }).blocked).toBe(false);
  });
  test("not blocked: no failure recognised", () => {
    expect(blockDecision({ output: PASSING, ctx }).blocked).toBe(false);
  });
  test("assertion mismatch in the locked test: not blocked during an attempt, blocked when the attempt has ended", () => {
    const during = blockDecision({ output: BUN_ASSERT, ctx, projectRoot: "/work/proj" });
    expect(during.blocked).toBe(false);
    const ended = blockDecision({ output: BUN_ASSERT, ctx, attemptEnd: true, projectRoot: "/work/proj" });
    expect(ended.blocked).toBe(true);
    expect(ended.files).toEqual(["src/App.test.tsx"]);
  });
});
