import { describe, it, expect } from "bun:test";
import { failingTestNames, isolationFilter, isBunTestRunner, MAX_ISOLATION_NAMES, isolationCheckRecord, runIsolated } from "./redIsolation";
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
  it("builds a check record", () => {
    const rec = isolationCheckRecord({ task: 1, result: { argv: ["bun", "test"], ok: false, exit_code: 1, output: "x", duration_ms: 3 } });
    expect(rec).toMatchObject({ task: 1, check: "red", command: "bun test", exit_status: 1, output: "x" });
  });
});
