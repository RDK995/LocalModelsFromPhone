import { describe, it, expect } from "bun:test";
import { MAX_TRIMMED_CHARS, trimFailureOutput } from "./trimOutput";

const FILES = ["src/greet.ts"];

describe("trimFailureOutput", () => {
  it("bun test: keeps the assertion, drops frames from other files, keeps frames from the task's files", () => {
    const raw = [
      "bun test v1.4.0 (abc)",
      "",
      "src/greet.test.ts:",
      '5 |   expect(greet("World")).toBe("Hello, World!");',
      "error: expect(received).toBe(expected)",
      "",
      'Expected: "Hello, World!"',
      'Received: "Hi, World!"',
      "",
      "      at <anonymous> (/tmp/k/src/greet.test.ts:5:26)",
      "      at <anonymous> (/tmp/k/src/greet.ts:2:10)",
      "      at /tmp/k/node_modules/bun-internal/run.js:10:5",
      "(fail) greet says hello to the name [0.20ms]",
      " 0 pass",
      " 1 fail",
    ].join("\n");
    const out = trimFailureOutput(raw, FILES);
    expect(out).toContain('Expected: "Hello, World!"');
    expect(out).toContain('Received: "Hi, World!"');
    expect(out).toContain("src/greet.ts:2:10");
    expect(out).not.toContain("node_modules");
    expect(out).not.toContain("greet.test.ts:5:26");
    expect(out).not.toContain("bun test v1.4.0");
  });

  it("tsc: keeps the diagnostic line", () => {
    const raw = "$ tsc --noEmit\nsrc/greet.ts(4,14): error TS2322: Type 'string' is not assignable to type 'number'.\nerror: script \"typecheck\" exited with code 2";
    const out = trimFailureOutput(raw, FILES);
    expect(out).toContain("src/greet.ts(4,14): error TS2322");
    expect(out).not.toContain("$ tsc");
  });

  it("biome / eslint / ruff: keeps path:line:col diagnostics and the cross line", () => {
    const raw = ["$ biome lint src", "src/greet.ts:5:1 lint/suspicious/noDebugger  FIXABLE  ━━━━", "", "  × This is an unexpected use of the debugger statement.", "", "Checked 3 files in 9ms."].join("\n");
    const out = trimFailureOutput(raw, FILES);
    expect(out).toContain("src/greet.ts:5:1 lint/suspicious/noDebugger");
    expect(out).toContain("× This is an unexpected use");
    expect(out).not.toContain("Checked 3 files");
    expect(trimFailureOutput("src/a.py:3:5: F401 `os` imported but unused", ["src/a.py"])).toContain("F401");
  });

  it("cucumber-js: keeps the AssertionError and the actual/expected lines, drops other frames", () => {
    const raw = [
      "..F",
      "Failed scenarios:",
      '  1) Shout at Ann # features/shout.feature:3',
      '       Then the greeting shouts "HELLO, ANN!" # features/steps/shout.steps.ts:4',
      "           AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:",
      "           + 'Hello, Ann!'",
      "           - 'HELLO, ANN!'",
      "               at <anonymous> (/tmp/k/features/steps/shout.steps.ts:5:10)",
      "               at new Promise (node_modules/@cucumber/cucumber/lib/runtime.js:1:1)",
      "1 scenario (1 failed)",
    ].join("\n");
    const out = trimFailureOutput(raw, FILES);
    expect(out).toContain("AssertionError [ERR_ASSERTION]");
    expect(out).toContain("1 scenario (1 failed)");
    expect(out).not.toContain("node_modules");
    expect(out).not.toContain("shout.steps.ts:5:10");
  });

  it("pytest: keeps E lines and the file:line failure; drops site-packages frames", () => {
    const raw = [
      "============ test session starts ============",
      "collected 1 item",
      "tests/test_greet.py F                                     [100%]",
      "================= FAILURES =================",
      "    def test_greet():",
      ">       assert greet('W') == 'Hello, W!'",
      "E       AssertionError: assert 'Hi, W!' == 'Hello, W!'",
      "E         - Hello, W!",
      "tests/test_greet.py:4: AssertionError",
      '  File "/venv/lib/site-packages/pluggy/_callers.py", line 10, in x',
      "=========== 1 failed in 0.01s ===========",
    ].join("\n");
    const out = trimFailureOutput(raw, ["tests/test_greet.py"]);
    expect(out).toContain("E       AssertionError: assert 'Hi, W!' == 'Hello, W!'");
    expect(out).toContain("tests/test_greet.py:4: AssertionError");
    expect(out).not.toContain("site-packages");
    expect(out).not.toContain("collected 1 item");
  });

  it("behave: keeps the assertion failure", () => {
    const raw = [
      "Feature: Greeting # features/greet.feature:1",
      "  Scenario: Greeting someone by name # features/greet.feature:3",
      '    Then the greeting is "Hello, Ada!" # features/steps/greet.py:9',
      "      Assertion Failed: 'Hi, Ada!' != 'Hello, Ada!'",
      "Failing scenarios:",
      "  features/greet.feature:3  Greeting someone by name",
    ].join("\n");
    const out = trimFailureOutput(raw, ["src/greet.py"]);
    expect(out).toContain("Assertion Failed: 'Hi, Ada!' != 'Hello, Ada!'");
    expect(out).toContain("Failing scenarios:");
  });

  it("caps the result and keeps the head", () => {
    const raw = Array.from({ length: 500 }, (_, i) => `error: problem number ${i}`).join("\n");
    const out = trimFailureOutput(raw, FILES);
    expect(out.length).toBe(MAX_TRIMMED_CHARS);
    expect(out.startsWith("error: problem number 0\n")).toBe(true);
  });

  it("falls back to the first non-frame lines when nothing looks like a failure", () => {
    const out = trimFailureOutput("something odd happened\n   at /x/node_modules/y.js:1:1\n", FILES);
    expect(out).toBe("something odd happened");
  });
});
