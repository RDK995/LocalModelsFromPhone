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

// M51zf: the failing scenario and failing step lines are kept. The two fixtures below are real runner
// output (behave via `uv run behave`, cucumber-js via `bun run scenarios`) from scratch copies of the
// starter kits; only the scratch directory path in the cucumber stack frame was shortened to /tmp/k.
const BEHAVE_REAL = [
  "USING RUNNER: behave.runner:Runner",
  "Feature: Greeting # features/greet.feature:1",
  "",
  "  Scenario: Greet a person by name     # features/greet.feature:2",
  '    Given the name "Ken"               # features/steps/greet_steps.py:8',
  "    When I greet them                  # features/steps/greet_steps.py:13",
  '    Then the greeting is "Hello, Ken!" # features/steps/greet_steps.py:18',
  "",
  "  Scenario: Greet with no name            # features/greet.feature:7",
  "    Given the name is missing             # features/steps/greet_steps.py:23",
  "    When I greet them                     # features/steps/greet_steps.py:13",
  '    Then the greeting is "Hello, friend!" # features/steps/greet_steps.py:18',
  "      ASSERT FAILED:",
  "",
  "----",
  "CAPTURED STDOUT: scenario",
  "name is None",
  "---- CAPTURED_SCENARIO_OUTPUT_END ----",
  "",
  "",
  "Failing scenarios:",
  "  features/greet.feature:7  Greet with no name",
  "",
  "0 features passed, 1 failed, 0 skipped",
  "1 scenario passed, 1 failed, 0 skipped",
  "5 steps passed, 1 failed, 0 skipped",
  "Took 0min 0.000s",
].join("\n");

const CUCUMBER_REAL = [
  "$ bun --bun cucumber-js",
  ".....F",
  "",
  "Failed scenarios:",
  "  1) Greet a person with a title # features/greet.feature:7",
  '       Then the greeting is "Hello, Dr Ken!" # features/steps/greet.steps.ts:16',
  "           AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:",
  "           + actual - expected",
  "           ",
  "           + 'Hello, Ken!'",
  "           - 'Hello, Dr Ken!'",
  "                     ^",
  "           ",
  "               + expected - actual",
  "           ",
  "               -Hello, Ken!",
  "               +Hello, Dr Ken!",
  "           ",
  "               at <anonymous> (/tmp/k/features/steps/greet.steps.ts:17:10)",
  "               at new Promise (node_modules/@cucumber/cucumber/lib/runtime.js:1:1)",
  "",
  "2 scenarios (1 passed, 1 failed)",
  "6 steps (5 passed, 1 failed)",
  "0m 0.008s (0m 0.001s executing your code)",
  'error: "cucumber-js" exited with code 1',
  'error: script "scenarios" exited with code 1',
].join("\n");

describe("trimFailureOutput keeps the failing scenario and step (M51zf)", () => {
  it("M51zf-AC2: behave: keeps the failing Scenario: line, the failing Then line and ASSERT FAILED:, drops the passing scenario and passing steps", () => {
    const out = trimFailureOutput(BEHAVE_REAL, ["src/kit/greet.py"]);
    const lines = out.split("\n");
    expect(lines).toContain("  Scenario: Greet with no name            # features/greet.feature:7");
    expect(lines).toContain('    Then the greeting is "Hello, friend!" # features/steps/greet_steps.py:18');
    expect(lines).toContain("      ASSERT FAILED:");
    expect(out).not.toContain("Greet a person by name");
    expect(out).not.toContain("Hello, Ken!");
    expect(out).not.toContain("Given the name");
    expect(out).not.toContain("When I greet them");
    expect(out).not.toContain("USING RUNNER");
    expect(out).not.toContain("Took 0min");
    // original order, each line once
    expect(lines.indexOf("  Scenario: Greet with no name            # features/greet.feature:7")).toBeLessThan(
      lines.indexOf('    Then the greeting is "Hello, friend!" # features/steps/greet_steps.py:18')
    );
    expect(lines.indexOf('    Then the greeting is "Hello, friend!" # features/steps/greet_steps.py:18')).toBeLessThan(lines.indexOf("      ASSERT FAILED:"));
    expect(new Set(lines).size).toBe(lines.length);
  });

  it("M51zf-AC2: behave: keeps the captured output of the failing step", () => {
    const out = trimFailureOutput(BEHAVE_REAL, ["src/kit/greet.py"]);
    expect(out).toContain("CAPTURED STDOUT: scenario\nname is None");
    expect(out).not.toContain("CAPTURED_SCENARIO_OUTPUT_END");
    const older = ["  Scenario: s # f.feature:2", '    Then x is "1" # steps.py:3', "      Assertion Failed: nope", "      Captured stdout:", "      hello there", "      second line", "", "      Captured logging:", "      INFO foo", "", "0 features passed, 1 failed, 0 skipped"].join("\n");
    const out2 = trimFailureOutput(older, []);
    expect(out2).toContain("Captured stdout:\n      hello there\n      second line");
    expect(out2).toContain("Captured logging:\n      INFO foo");
  });

  it("M51zf-AC2: behave: a Scenario: line with no failure in it is dropped even when another scenario fails", () => {
    const out = trimFailureOutput(BEHAVE_REAL, []);
    expect(out).not.toContain("Scenario: Greet a person by name");
    expect(trimFailureOutput("  Scenario: all good # f.feature:2\n    Given a # s.py:1\n1 scenario passed, 0 failed, 0 skipped", [])).not.toContain("Scenario:");
  });

  it("M51zf-AC2: cucumber-js: keeps the failing scenario line, the failing step line and the assertion, drops the progress line and passing counts", () => {
    const out = trimFailureOutput(CUCUMBER_REAL, ["features/steps/greet.steps.ts"]);
    expect(out).toContain("1) Greet a person with a title # features/greet.feature:7");
    expect(out).toContain('Then the greeting is "Hello, Dr Ken!" # features/steps/greet.steps.ts:16');
    expect(out).toContain("AssertionError [ERR_ASSERTION]");
    expect(out).not.toContain(".....F");
    expect(out).not.toContain("$ bun --bun cucumber-js");
    expect(out).not.toContain("0m 0.008s");
    expect(out.indexOf("1) Greet a person")).toBeLessThan(out.indexOf("Then the greeting is"));
  });

  it("M51zf-AC2: cucumber-js: with the pretty formatter the ✖ step and its Scenario: line are kept and ✔ steps and the passing scenario are dropped", () => {
    const raw = [
      "Feature: Greeting",
      "  Scenario: Greet a person by name",
      "    ✔ Given the name \"Ken\"",
      "    ✔ Then the greeting is \"Hello, Ken!\"",
      "  Scenario: Greet with a title",
      "    ✔ Given the name \"Ken\"",
      "    ✔ When I greet them",
      "    ✖ Then the greeting is \"Hello, Dr Ken!\"",
      "        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal",
      "    - Then something skipped",
      "2 scenarios (1 passed, 1 failed)",
    ].join("\n");
    const out = trimFailureOutput(raw, []);
    expect(out).toContain("Scenario: Greet with a title");
    expect(out).toContain('✖ Then the greeting is "Hello, Dr Ken!"');
    expect(out).toContain("AssertionError");
    expect(out).not.toContain("Scenario: Greet a person by name");
    expect(out).not.toContain("✔");
    expect(out).not.toContain("skipped");
  });

  it("M51zf-AC2: still drops a frame naming none of the task's files and keeps one naming a task file, in the same output", () => {
    const withFrames = CUCUMBER_REAL.replace(
      "               at new Promise",
      "               at greet (/tmp/k/src/greet.ts:2:10)\n               at new Promise"
    );
    const out = trimFailureOutput(withFrames, ["src/greet.ts"]);
    expect(out).toContain("src/greet.ts:2:10");
    expect(out).not.toContain("greet.steps.ts:17:10");
    expect(out).not.toContain("node_modules");
    expect(out).toContain("1) Greet a person with a title");
  });

  it("M51zf-AC2: output longer than MAX_TRIMMED_CHARS is still capped to exactly MAX_TRIMMED_CHARS with the head kept", () => {
    const raw = BEHAVE_REAL + "\n" + Array.from({ length: 500 }, (_, i) => `error: problem number ${i}`).join("\n");
    const out = trimFailureOutput(raw, []);
    expect(out.length).toBe(MAX_TRIMMED_CHARS);
    expect(out.startsWith("  Scenario: Greet with no name")).toBe(true);
  });

  it("M51zf-AC2: with nothing matching, still falls back to the first non-frame lines", () => {
    const raw = ["  Scenario: quiet # f.feature:2", '    Given the name "Ken" # s.py:1', "   at /x/node_modules/y.js:1:1", "all done"].join("\n");
    expect(trimFailureOutput(raw, [])).toBe(['  Scenario: quiet # f.feature:2', '    Given the name "Ken" # s.py:1', "all done"].join("\n"));
  });
});

// M51zzo: ruff's current format puts the rule code and message on one line and the location on the
// next (` --> path:line:col`). The rule line and the location line are kept; the source snippet and
// the summary count are not.
const RUFF_ONE = [
  "E402 Module level import not at top of file",
  " --> src/kit/farewell.py:3:1",
  "  |",
  "1 | import os",
  "2 | ",
  "3 | import sys",
  "  | ^^^^^^^^^^ E402",
  "  |",
  "",
  "Found 1 error.",
].join("\n");

const RUFF_TWO = [
  "I001 [*] Import block is un-sorted or un-formatted",
  " --> src/kit/farewell.py:1:1",
  "  |",
  "1 | import sys",
  "  | ^^^^^^^^^^^",
  "  |",
  "help: Organize imports",
  "",
  "F401 `os` imported but unused",
  " --> src/kit/farewell.py:2:8",
  "  |",
  "2 | import os",
  "  |        ^^",
  "  |",
  "help: Remove unused import: `os`",
  "",
  "Found 2 errors.",
  "[*] 1 fixable with the `--fix` option.",
].join("\n");

describe("trimFailureOutput keeps ruff rule and location (M51zzo)", () => {
  it("M51zzo-AC1: keeps the rule line and the --> location line of a single ruff diagnostic", () => {
    const out = trimFailureOutput(RUFF_ONE, ["src/kit/farewell.py"]);
    const lines = out.split("\n");
    expect(lines).toContain("E402 Module level import not at top of file");
    expect(out).toContain("--> src/kit/farewell.py:3:1");
    expect(out).not.toContain("1 | import os");
    expect(out).not.toContain("^^^^");
  });

  it("M51zzo-AC1: keeps every rule line and location line of a two-diagnostic ruff output", () => {
    const out = trimFailureOutput(RUFF_TWO, ["src/kit/farewell.py"]);
    expect(out).toContain("I001 [*] Import block is un-sorted or un-formatted");
    expect(out).toContain("--> src/kit/farewell.py:1:1");
    expect(out).toContain("F401 `os` imported but unused");
    expect(out).toContain("--> src/kit/farewell.py:2:8");
    expect(out).not.toContain("2 | import os");
  });

  it("M51zzo-AC1: a non-lint progress or banner line is still dropped", () => {
    const raw = ["tests/test_x.py ....  [100%]", "collected 4 items", "bun test v1.4.0 (abc)", "4 pass", "0 skipped", "E402 Module level import not at top of file", " --> src/kit/farewell.py:3:1", "Ran 4 tests across 1 file."].join("\n");
    const out = trimFailureOutput(raw, ["src/kit/farewell.py"]);
    expect(out).toContain("E402 Module level import not at top of file");
    expect(out).toContain("--> src/kit/farewell.py:3:1");
    expect(out).not.toContain("tests/test_x.py ....");
    expect(out).not.toContain("collected 4 items");
    expect(out).not.toContain("bun test v1.4.0");
    expect(out).not.toContain("4 pass");
    expect(out).not.toContain("0 skipped");
    expect(out).not.toContain("Ran 4 tests");
  });
});

// M51zzr: an assertion's actual and expected values are kept (FR69).
// Fixture parts: the header/scenario/step/AssertionError/double-header/summary lines are the ones recorded in
// .harness/evidence/M51zzi/try7/records/02-ts-greet-title.json; the assertion block is node's real message from
// `assert.equal("Hello, Dr Ada!", "Hello, Ada!")` (header, "+ actual - expected", blank, "+ ...", "- ...", caret),
// indented the way cucumber-js indents it under the step; the `at ...` frames are shaped like cucumber-js's.
describe("trimFailureOutput keeps assertion values (M51zzr)", () => {
  const STEPS = "features/steps/job-2d30bae4.steps.ts";
  const cucumberRaw = [
    "..F.....",
    "Failures:",
    "",
    "Failed scenarios:",
    "  1) keeps working without title # features/job-2d30bae4.feature:10",
    `       Then greet returns "Hello, Ada!" # ${STEPS}:46`,
    "           AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:",
    "           + actual - expected",
    "",
    "           + 'Hello, Dr Ada!'",
    "           - 'Hello, Ada!'",
    "                     ^",
    "",
    "               + expected - actual",
    "",
    `               at World.<anonymous> (/tmp/k/${STEPS}:48:10)`,
    "               at /tmp/k/node_modules/@cucumber/cucumber/lib/support_code_library_builder/world.js:12:5",
    "               at node:internal/process/task_queues:105:5",
    "",
    "2 scenarios (1 passed, 1 failed)",
    "7 steps (6 passed, 1 failed)",
    'error: "cucumber-js" exited with code 1',
    'error: script "scenarios" exited with code 1',
  ].join("\n");

  it("cucumber-js / node assert: keeps the actual and expected value lines, the header lines, and drops other frames", () => {
    const out = trimFailureOutput(cucumberRaw, [STEPS]);
    expect(out).toContain("           + 'Hello, Dr Ada!'");
    expect(out).toContain("           - 'Hello, Ada!'");
    expect(out).toContain("1) keeps working without title");
    expect(out).toContain('Then greet returns "Hello, Ada!"');
    expect(out).toContain("AssertionError [ERR_ASSERTION]");
    expect(out).toContain(`${STEPS}:48:10`);
    expect(out).not.toContain("node_modules");
    expect(out).not.toContain("task_queues");
    expect(out.length).toBeLessThanOrEqual(MAX_TRIMMED_CHARS);
  });

  it("pytest: keeps the actual and expected value lines", () => {
    const raw = [
      "tests/test_shout.py F",
      "    def test_shout():",
      '>       assert shout("Ada") == "HELLO, ADA!"',
      "E       AssertionError: assert 'Hello, Ada!' == 'HELLO, ADA!'",
      "E         - HELLO, ADA!",
      "E         + Hello, Ada!",
      "tests/test_shout.py:3: AssertionError",
    ].join("\n");
    const out = trimFailureOutput(raw, ["tests/test_shout.py"]);
    expect(out).toContain("E         - HELLO, ADA!");
    expect(out).toContain("E         + Hello, Ada!");
  });

  it("behave: keeps the expected and got values", () => {
    const raw = ["  Scenario: Shout # features/s.feature:3", "    Then it shouts # features/steps/s.py:4", "      Assertion Failed: expected 'HELLO', got 'Hello'"].join("\n");
    expect(trimFailureOutput(raw, ["src/s.py"])).toContain("expected 'HELLO', got 'Hello'");
  });

  it("stays within the cap and keeps the value lines when earlier noise fills the cap", () => {
    const noise = Array.from({ length: 200 }, (_, i) => `error: earlier problem number ${i}`);
    const raw = [...noise, cucumberRaw, ...noise].join("\n");
    const out = trimFailureOutput(raw, [STEPS]);
    expect(out.length).toBeLessThanOrEqual(MAX_TRIMMED_CHARS);
    expect(out).toContain("+ 'Hello, Dr Ada!'");
    expect(out).toContain("- 'Hello, Ada!'");
  });

  it("caps the number of diff lines kept after one header", () => {
    const diff = Array.from({ length: 60 }, (_, i) => `+ line ${i}`);
    const out = trimFailureOutput(["AssertionError: Expected values to be strictly equal:", "+ actual - expected", "", ...diff].join("\n"), []);
    expect(out).toContain("+ line 0");
    expect(out).not.toContain("+ line 40");
  });

  it("does not keep `- ` / `+ ` lines that are not under an assert header", () => {
    const raw = ["error: boom", "- Given a skipped step", "- a markdown list item", "+ added line", "Expected values to be strictly equal:", "unrelated text"].join("\n");
    const out = trimFailureOutput(raw, []);
    expect(out).not.toContain("skipped step");
    expect(out).not.toContain("markdown list");
    expect(out).not.toContain("added line");
  });
});
