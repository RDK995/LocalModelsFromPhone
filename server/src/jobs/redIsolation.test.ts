import { describe, it, expect } from "bun:test";
import { failingTestNames, leakCandidates, isolationFilter, isBunTestRunner, MAX_ISOLATION_NAMES, isolationCheckRecord, runIsolated } from "./redIsolation";
import { mkdtempSync, writeFileSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

describe("failingTestNames (FR201 (1))", () => {
  it("reads one failure and strips the timing", () => {
    const out = "error: boom\n(fail) App > POSTs message to /api/message on submit [12.34ms]\n\n 1 fail\n";
    expect(failingTestNames(out)).toEqual(["App > POSTs message to /api/message on submit"]);
  });
  it("reads several failures in order and de-duplicates", () => {
    const out = "(fail) A > one [1.00ms]\n(fail) A > two [2.00ms]\n(fail) A > one [3.00ms]\n(fail) top [0.10ms]\n";
    expect(failingTestNames(out)).toEqual(["A > one", "A > two", "top"]);
  });
  it("returns nothing when no test failed", () => {
    expect(failingTestNames("(pass) A > one [1.00ms]\n\n 1 pass\n 0 fail\n")).toEqual([]);
    expect(failingTestNames("")).toEqual([]);
  });
  it("keeps nested describes joined by ' > '", () => {
    expect(failingTestNames("(fail) A > B > C > deep test [0.50ms]")).toEqual(["A > B > C > deep test"]);
  });
  it("strips ANSI colour codes and line endings, and ignores lines that merely mention fail", () => {
    const out = "\u001b[31m(fail)\u001b[0m A > x/y (z)? a.b \u001b[2m[0.13ms]\u001b[0m\r\nsome (fail) in the middle\n";
    expect(failingTestNames(out)).toEqual(["A > x/y (z)? a.b"]);
  });
  it("keeps a name without timing", () => {
    expect(failingTestNames("(fail) A > no timing")).toEqual(["A > no timing"]);
  });
});

describe("leakCandidates (FR201 (1)): failing tests with another test result before them", () => {
  it("a single failing test alone has no candidate", () => {
    expect(leakCandidates("(fail) loud [1.00ms]\n\n 0 pass\n 1 fail\n")).toEqual([]);
  });
  it("a failing first test followed by others is not a candidate", () => {
    expect(leakCandidates("(fail) A > first [1.00ms]\n(pass) A > second [1.00ms]\n(pass) A > third [1.00ms]\n")).toEqual([]);
  });
  it("a fail after a pass is a candidate", () => {
    expect(leakCandidates("(pass) A > one [1.00ms]\n(fail) A > two [2.00ms]\n")).toEqual(["A > two"]);
  });
  it("the ipthuz shape: two passes then one fail gives the third name", () => {
    const out = "\u001b[32m(pass)\u001b[0m App > renders [3.00ms]\r\n(pass) App > types [2.00ms]\nerror: expected 1 call\n(fail) App > POSTs message to /api/message on submit [12.34ms]\n\n 2 pass\n 1 fail\n";
    expect(leakCandidates(out)).toEqual(["App > POSTs message to /api/message on submit"]);
  });
  it("keeps later failures after a first failure, de-duplicated in first-seen order", () => {
    const out = "(fail) f1 [1ms]\n(fail) f2 [1ms]\n(fail) f3 [1ms]\n(fail) f2 [1ms]\n(fail) f4\n";
    expect(leakCandidates(out)).toEqual(["f2", "f3", "f4"]);
  });
  it("returns nothing for empty output", () => expect(leakCandidates("")).toEqual([]));
  it("when bun hides its pass lines (agent mode) but counts passes, the order is unknown, so every failing name is a candidate", () => {
    const out = "error: expected 1\n(fail) counts calls [0.12ms]\n(fail) other [0.10ms]\n\n 1 pass\n 2 fail\n 3 expect() calls\n";
    expect(leakCandidates(out)).toEqual(["counts calls", "other"]);
  });
  it("hidden-order fallback does not apply when no test passed", () => {
    expect(leakCandidates("(fail) only [0.1ms]\n\n 0 pass\n 1 fail\n")).toEqual([]);
  });
});

describe("isolationFilter (FR201 (1))", () => {
  const matches = (name: string, full: string) => new RegExp(isolationFilter(name)).test(full);
  it("turns ' > ' into a space and anchors both ends", () => {
    expect(isolationFilter("A > B > x")).toBe("^A B x$");
    expect(matches("A > B > x", "A B x")).toBe(true);
    expect(matches("A > B > x", "A B xx")).toBe(false);
    expect(matches("A > B > x", "A A B x")).toBe(false);
    expect(matches("x", "A x")).toBe(false);
  });
  it("escapes regex characters", () => {
    const name = "App > POSTs message to /api/message on submit (v1.0)? [a]+";
    const f = isolationFilter(name);
    expect(f).toContain("\\(v1\\.0\\)\\?");
    expect(matches(name, "App POSTs message to /api/message on submit (v1.0)? [a]+")).toBe(true);
    expect(matches(name, "App POSTs message to /api/message on submit (v1x0)? [a]+")).toBe(false);
  });
});

describe("isBunTestRunner and the cap", () => {
  it("is true only for bun test", () => {
    expect(isBunTestRunner("bun test")).toBe(true);
    expect(isBunTestRunner("  bun   test src/a.test.ts")).toBe(true);
    expect(isBunTestRunner("uv run pytest")).toBe(false);
    expect(isBunTestRunner("bun run test")).toBe(false);
    expect(isBunTestRunner("")).toBe(false);
  });
  it("caps at three names", () => expect(MAX_ISOLATION_NAMES).toBe(3));
});

describe("runIsolated on a small temp project", () => {
  const withProject = async (fn: (dir: string) => Promise<void>) => {
    const dir = mkdtempSync(join(tmpdir(), "red-iso-"));
    try {
      writeFileSync(
        join(dir, "a.test.ts"),
        `import { describe, it, expect } from "bun:test";\ndescribe("A", () => { it("x", () => { expect(1).toBe(1); }); it("xx", () => { expect(1).toBe(2); }); });\n`,
      );
      await fn(dir);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  it("passes a passing test alone and runs only it", () =>
    withProject(async (dir) => {
      const r = await runIsolated({ worktree: dir, testFile: "a.test.ts", name: "A > x", unitCommand: "bun test" });
      expect(r.ok).toBe(true);
      expect(r.exit_code).toBe(0);
      expect(r.argv).toEqual(["bun", "test", "a.test.ts", "-t", "^A x$"]);
    }));
  it("fails a failing test alone", () =>
    withProject(async (dir) => {
      const r = await runIsolated({ worktree: dir, testFile: "a.test.ts", name: "A > xx", unitCommand: "bun test" });
      expect(r.ok).toBe(false);
      expect(failingTestNames(r.output)).toEqual(["A > xx"]);
    }));
  it("is not ok when the name matches no test", () =>
    withProject(async (dir) => {
      const r = await runIsolated({ worktree: dir, testFile: "a.test.ts", name: "A > nope", unitCommand: "bun test" });
      expect(r.ok).toBe(false);
    }));
  it("does not repeat the test file when the unit command already names it", () =>
    withProject(async (dir) => {
      const r = await runIsolated({ worktree: dir, testFile: "a.test.ts", name: "A > x", unitCommand: "bun test ./a.test.ts" });
      expect(r.ok).toBe(true);
      expect(r.argv).toEqual(["bun", "test", "./a.test.ts", "-t", "^A x$"]);
      const r2 = await runIsolated({ worktree: dir, testFile: "./a.test.ts", name: "A > x", unitCommand: "bun test a.test.ts" });
      expect(r2.argv).toEqual(["bun", "test", "a.test.ts", "-t", "^A x$"]);
    }));
  it("builds a check record", () => {
    const rec = isolationCheckRecord({ task: 1, result: { argv: ["bun", "test"], ok: false, exit_code: 1, output: "x", duration_ms: 3 } });
    expect(rec).toMatchObject({ task: 1, check: "red", command: "bun test", exit_status: 1, output: "x" });
  });
});
