import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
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

// AC242 (FR243): a project root reached through a symlink. The worktree is the literal (symlink) path, but bun prints the
// resolved (real) path, so the same file must resolve to the same project-relative name under either path.
describe("a project root reached through a symlink", () => {
  const setUp = (): { base: string; literal: string; resolved: string } => {
    const base = mkdtempSync(join(tmpdir(), "offlimits-link-"));
    const real = join(base, "real");
    mkdirSync(real);
    const literal = join(base, "link");
    symlinkSync(real, literal);
    return { base, literal, resolved: realpathSync(literal) };
  };
  const scoped: OffLimitsContext = {
    lockedRedTest: "src/wordCount.test.ts",
    lockedChecks: ["src/other.test.ts"],
    jobFiles: ["src/wordCount.ts", "src/wordCount.test.ts"],
    serverFiles: [],
  };

  test("a job file under the resolved path is not off limits; off-limits files stay off limits under both paths", () => {
    const { base, literal, resolved } = setUp();
    try {
      expect(resolved).not.toBe(literal);
      expect(isOffLimits(`${resolved}/src/wordCount.ts`, scoped, literal)).toBe(false);
      expect(isOffLimits(`${literal}/src/wordCount.ts`, scoped, literal)).toBe(false);
      expect(isOffLimits(`${resolved}/src/wordCount.test.ts`, scoped, literal)).toBe(true);
      for (const root of [literal, resolved]) {
        expect(isOffLimits(`${root}/tsconfig.json`, scoped, literal)).toBe(true);
        expect(isOffLimits(`${root}/src/other.test.ts`, scoped, literal)).toBe(true);
      }
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });

  test.skipIf(!(process.platform === "darwin" && realpathSync("/tmp") !== "/tmp"))(
    "/tmp is a link to /private/tmp: a job file under /private/tmp is not off limits",
    () => {
      const dir = mkdtempSync("/tmp/offlimits-tmp-");
      try {
        const resolved = realpathSync(dir);
        expect(resolved.startsWith("/private/tmp/")).toBe(true);
        expect(isOffLimits(`${resolved}/src/wordCount.ts`, scoped, dir)).toBe(false);
        expect(isOffLimits(`${resolved}/tsconfig.json`, scoped, dir)).toBe(true);
        expect(isOffLimits(`${dir}/tsconfig.json`, scoped, dir)).toBe(true);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  );

  test("bun import failure in the task's own test, printed under the resolved path, is not blocked", () => {
    const { base, literal, resolved } = setUp();
    try {
      const taskCtx: OffLimitsContext = { lockedChecks: [], jobFiles: ["src/wordCount.ts", "src/wordCount.test.ts"], serverFiles: [] };
      const output = `${resolved}/src/wordCount.test.ts:\n1 | import { countWords } from "./wordCount";\nerror: Cannot find module './wordCount' from '${resolved}/src/wordCount.test.ts'\n\n      at ${resolved}/src/wordCount.test.ts:1:1`;
      const d = blockDecision({ output, ctx: taskCtx, projectRoot: literal });
      expect(d.pointers).toEqual([{ file: "src/wordCount.test.ts", kind: "import", text: expect.stringContaining("Cannot find module") }]);
      expect(d.blocked).toBe(false);
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });

  test("assertion mismatch in the locked test printed under the resolved path: not blocked during an attempt, blocked when it has ended", () => {
    const { base, literal, resolved } = setUp();
    try {
      const output = `${resolved}/src/wordCount.test.ts:\n12 |   expect(countWords("a b")).toBe(3);\nerror: expect(received).toBe(expected)\n\nExpected: 3\nReceived: 2\n\n      at <anonymous> (${resolved}/src/wordCount.test.ts:12:23)\n(fail) counts > words [0.45ms]\n\n 0 pass\n 1 fail`;
      const during = blockDecision({ output, ctx: scoped, projectRoot: literal });
      expect(during.blocked).toBe(false);
      const ended = blockDecision({ output, ctx: scoped, attemptEnd: true, projectRoot: literal });
      expect(ended.blocked).toBe(true);
      expect(ended.files).toEqual(["src/wordCount.test.ts"]);
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });

  test("a crash in a server-written file printed under the resolved path is blocked on the project-relative name", () => {
    const { base, literal, resolved } = setUp();
    try {
      const taskCtx: OffLimitsContext = { lockedChecks: [], jobFiles: ["src/wordCount.ts"], serverFiles: ["test/happydom.ts"] };
      const output = `error: Cannot find module 'happy-dom' from '${resolved}/test/happydom.ts'\n\n      at ${resolved}/test/happydom.ts:1:1\n      at ${resolved}/node_modules/foo/index.js:3:3`;
      const d = blockDecision({ output, ctx: taskCtx, projectRoot: literal });
      expect(d.blocked).toBe(true);
      expect(d.files).toEqual(["test/happydom.ts"]);
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });
});
