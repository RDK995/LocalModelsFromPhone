import { describe, it, expect, beforeAll, afterAll } from "bun:test";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { failureSignature, outsideProjectRead, sameDisputedFailure } from "./redDispute";
import { decideDispute, disputeFeedback, ruleFeedback, redRule, sameFailureReason, type DisputeInput } from "./redRules";

const bunFail = (root: string, line: number, timing: string, expected: number) =>
  `bun test v1.4.0\n\na.test.ts:\n1 | x\n    ^\nerror: expect(received).toBe(expected)\n\nExpected: ${expected}\nReceived: 1\n\n      at <anonymous> (${root}/a.test.ts:${line}:29)\n(fail) a [${timing}]\n\n 0 pass\n 1 fail\n`;
const CRASH = "a.test.ts:\n\n# Unhandled error between tests\n-------------------------------\nReferenceError: helper is not defined\n      at /w/a.test.ts:4:1\n-------------------------------\n\n 0 pass\n 1 fail\n 1 error\n";
const MISSING_MODULE = "a.test.ts:\n\n# Unhandled error between tests\n-------------------------------\nerror: Cannot find module './calc' from '/w/a.test.ts'\n-------------------------------\n\n 0 pass\n 1 fail\n 1 error\n";
const PASS = "a.test.ts:\n(pass) a [0.1ms]\n\n 1 pass\n 0 fail\n 1 expect() calls\n";

describe("failureSignature / sameDisputedFailure (FR223)", () => {
  it("is equal for the same failure with other timings, paths and line numbers", () => {
    const a = bunFail("/tmp/one/work", 2, "0.16ms", 2);
    const b = bunFail("/private/var/two", 9, "3.40ms", 2);
    expect(failureSignature(a)).not.toBeNull();
    expect(failureSignature(a)).toBe(failureSignature(b));
    expect(sameDisputedFailure(a, b)).toBe(true);
  });
  it("differs for different assertions", () => {
    expect(sameDisputedFailure(bunFail("/w", 2, "1ms", 2), bunFail("/w", 2, "1ms", 3))).toBe(false);
  });
  it("is null for passing output and never equal then", () => {
    expect(failureSignature(PASS)).toBeNull();
    expect(sameDisputedFailure(PASS, PASS)).toBe(false);
  });
  it("reads a pytest E line", () => {
    const py = "test_a.py:3: in test_a\nE   AssertionError: assert 1 == 2\n";
    expect(failureSignature(py)).toBe("AssertionError: assert 1 == 2");
  });
});

describe("outsideProjectRead (FR223 (a))", () => {
  const root = "/w/project";
  const file = "src/a.test.ts";

  it("returns null for an outside path the same test writes and then reads back", () => {
    const content = 'writeFileSync("/tmp/x.txt", "a");\nreadFileSync("/tmp/x.txt");\n';
    expect(outsideProjectRead(file, content, root)).toBeNull();
  });

  it("still fires for an outside path the test reads but does not write, even when another outside path is written", () => {
    const content = 'writeFileSync("/tmp/x.txt", "a");\nreadFileSync("/tmp/y.txt");\n';
    expect(outsideProjectRead(file, content, root)).not.toBeNull();
  });
});

describe("decideDispute (FR223)", () => {
  let root = "";
  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "reddispute-"));
    mkdirSync(join(root, "src"));
    writeFileSync(join(root, "src", "here.ts"), "export const x = 1;\n");
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  const base = (over: Partial<DisputeInput>): DisputeInput => ({
    testFile: "src/a.test.ts",
    testContent: 'import { test, expect } from "bun:test";\ntest("a", () => { expect(1).toBe(1); });\n',
    projectRoot: root,
    jobFiles: ["src/calc.ts"],
    output: bunFail(root, 2, "1ms", 2),
    otherLockedTests: [],
    ...over,
  });
  const src = (body: string) => `import { test, expect } from "bun:test";\n${body}\n`;

  it("returns null when none fires", () => {
    expect(decideDispute(base({}))).toBeNull();
  });

  it("dispute-reads-outside fires on an absolute, ~/ and climbing read; not on a path inside", () => {
    for (const body of ['readFileSync("/etc/hosts", "utf8");', 'readFileSync("~/x.txt", "utf8");', 'readFileSync("../../x.txt", "utf8");']) {
      expect(decideDispute(base({ testContent: src(body) }))?.rule).toBe("dispute-reads-outside");
    }
    expect(decideDispute(base({ testContent: src(`readFileSync("${root}/src/here.ts", "utf8");`) }))).toBeNull();
    expect(decideDispute(base({ testContent: src('import { x } from "./here";') }))).toBeNull();
  });

  it("dispute-needs-missing-file fires on a file nothing creates; not when a task creates it or for a package", () => {
    const missing = decideDispute(base({ testContent: src('import { y } from "./nowhere";') }));
    expect(missing?.rule).toBe("dispute-needs-missing-file");
    expect(missing?.reason).toContain("./nowhere");
    expect(decideDispute(base({ testContent: src('import { y } from "./calc";') }))).toBeNull();
    expect(decideDispute(base({ testContent: src('import { y } from "lodash";') }))).toBeNull();
    expect(decideDispute(base({ testContent: src('readFileSync("data/none.json", "utf8");') }))?.rule).toBe("dispute-needs-missing-file");
  });

  it("dispute-crash-before-assertion fires on the test's own error; not on a missing module a task builds", () => {
    expect(decideDispute(base({ output: CRASH }))?.rule).toBe("dispute-crash-before-assertion");
    expect(decideDispute(base({ output: MISSING_MODULE }))).toBeNull();
    expect(decideDispute(base({ output: MISSING_MODULE, jobFiles: [] }))).toBeNull();
    expect(decideDispute(base({ output: bunFail(root, 2, "1ms", 2) }))).toBeNull();
  });

  it("dispute-crash-before-assertion: a crash that also names a missing module a task builds does not fire; with no job files it does", () => {
    const crashAndModule =
      "a.test.ts:\n\n# Unhandled error between tests\n-------------------------------\nReferenceError: helper is not defined\n      at /w/a.test.ts:4:1\n-------------------------------\n\n# Unhandled error between tests\n-------------------------------\nerror: Cannot find module './calc' from '/w/a.test.ts'\n-------------------------------\n\n 0 pass\n 1 fail\n 2 error\n";
    expect(decideDispute(base({ output: crashAndModule }))).toBeNull();
    const fired = decideDispute(base({ output: crashAndModule, jobFiles: [] }));
    expect(fired?.rule).toBe("dispute-crash-before-assertion");
    expect(fired?.reason).toContain("ReferenceError: helper is not defined");
  });

  it("dispute-contradicts-locked-check fires on the same expression with different literals; not on the same literal or another expression", () => {
    const mine = src('test("a", () => { expect(add(1,  2)).toBe(3); });');
    const clash = decideDispute(base({ testContent: mine, otherLockedTests: [{ path: "src/b.test.ts", content: src('test("b", () => { expect(add(1, 2)).toBe(4); });') }] }));
    expect(clash?.rule).toBe("dispute-contradicts-locked-check");
    expect(clash?.reason).toContain("src/b.test.ts");
    expect(clash?.reason).toContain("add(1, 2)");
    for (const content of [src('expect(add(1, 2)).toBe(3);'), src('expect(add(2, 2)).toBe(4);')]) {
      expect(decideDispute(base({ testContent: mine, otherLockedTests: [{ path: "src/b.test.ts", content }] }))).toBeNull();
    }
  });

  it("tries the rows in order", () => {
    const both = base({ testContent: src('import { y } from "./nowhere"; readFileSync("/etc/hosts");'), output: CRASH });
    expect(decideDispute(both)?.rule).toBe("dispute-reads-outside");
  });
});

describe("dispute rows (FR223)", () => {
  it("exist with a plain reason and a feedback builder", () => {
    for (const id of ["dispute-reads-outside", "dispute-needs-missing-file", "dispute-crash-before-assertion", "dispute-contradicts-locked-check", "dispute-same-failure"]) {
      expect(typeof redRule(id)?.reason).toBe("function");
      expect(typeof redRule(id)?.feedback).toBe("function");
    }
  });
  it("builds the plain sentences", () => {
    expect(sameFailureReason(2, 1, 2, "a.test.ts", "error: x")).toBe("task 2: green attempts 1 and 2 failed the same way against the locked test a.test.ts: error: x");
    expect(ruleFeedback("dispute-reads-outside", "a.test.ts", "dispute-reads-outside", "why")).toBe(disputeFeedback("a.test.ts", "dispute-reads-outside", "why"));
    expect(disputeFeedback("a.test.ts", "r", "why")).toContain("Write a new red test for the same scenario");
  });
});
