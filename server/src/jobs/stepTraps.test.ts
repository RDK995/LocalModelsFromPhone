import { describe, it, expect } from "bun:test";
import { findStepTraps, stepTrapReason } from "./stepTraps";
import { stepParameterProblems, stepParameterReason } from "./stepParameters";

const FEATURE = `Feature: Greeting
  Scenario: Shout
    Given the name "Ann"
    When I greet them
    Then the greeting shouts "HELLO, ANN!"
    And the count is 3
`;
const py = (text: string, features: string[] = [FEATURE]) => findStepTraps({ language: "python", files: [{ path: "features/steps/s.py", text }], featureTexts: features });
const ts = (text: string, features: string[] = [FEATURE]) => findStepTraps({ language: "typescript", files: [{ path: "features/steps/s.steps.ts", text }], featureTexts: features });

describe("M51zzt: known-trap check, Python trap (1)", () => {
  it("flags more parameters than placeholders, naming file, step and trap", () => {
    const t = py('@then(\'the greeting shouts "{expected}"\')\ndef step(context, expected, extra):\n    pass\n');
    expect(t).toEqual([
      { trap: 1, file: "features/steps/s.py", step: "@then('the greeting shouts \"{expected}\"')", detail: "its function takes 2 parameters after context but the pattern supplies 1" },
    ]);
    const reason = stepTrapReason(t);
    expect(reason).toContain("features/steps/s.py");
    expect(reason).toContain("trap (1)");
    expect(reason).toContain("takes 2 parameters after context but the pattern supplies 1");
    expect(reason).toEndWith("The feature cannot change.");
  });
  it("leaves correct and unreadable shapes alone", () => {
    expect(py('@then(\'shouts "{expected}"\')\ndef step(context, expected: str) -> None:\n    pass\n')).toEqual([]);
    expect(py('@when("I greet")\ndef step(context):\n    pass\n')).toEqual([]);
    expect(py('@then("x {n:d} y {m}")\ndef step(context, n: int,\n         m: str) -> None:\n    pass\n')).toEqual([]);
    expect(py('@then("x")\ndef step(context, *args):\n    pass\n')).toEqual([]);
    expect(py('@then("x")\ndef step(context, a=1):\n    pass\n')).toEqual([]);
    expect(py('use_step_matcher("re")\n@then("x")\ndef step(context, a):\n    pass\n')).toEqual([]);
    expect(py('@then(f"x {y}")\ndef step(context, a):\n    pass\n')).toEqual([]);
    expect(py('@then(PATTERN)\ndef step(context, a):\n    pass\n')).toEqual([]);
    expect(py('@then("x {a}")\n@then("y {a}")\ndef step(context, a):\n    pass\n')).toEqual([]);
    expect(py('@then("x {{y}}")\ndef step(context, a):\n    pass\n')).toEqual([]);
  });
});

describe("M51zzt: TypeScript trap (1) keeps M51zzd and now names the file", () => {
  it("the reason names the file when file names are given", () => {
    const p = stepParameterProblems(['Then("a", (x: string) => {});'], "typescript", [], ["features/steps/a.steps.ts"]);
    expect(p).toEqual([{ keyword: "Then", pattern: "a", declared: 1, supplied: 0, file: "features/steps/a.steps.ts" }]);
    expect(stepParameterReason(p)).toContain('in features/steps/a.steps.ts: Then("a"): its function declares 1 parameter but its Cucumber expression supplies 0');
  });
  it("findStepTraps does not repeat it", () => {
    expect(ts('Then("a", (x: string) => {});')).toEqual([]);
  });
});

describe("M51zzt: trap (2), a {string} where the scenarios have no quoted text", () => {
  it("flags it", () => {
    const t = ts('Then("the count is {string}", (n: string) => {});');
    expect(t.length).toBe(1);
    expect(t[0]).toMatchObject({ trap: 2, file: "features/steps/s.steps.ts", step: 'Then("the count is {string}")' });
    expect(t[0].detail).toContain("the count is 3");
    expect(stepTrapReason(t)).toContain("trap (2)");
  });
  it("leaves correct shapes alone", () => {
    expect(ts('Then("the greeting shouts {string}", (n: string) => {});')).toEqual([]);
    expect(ts('Then("the count is {int}", (n: number) => {});')).toEqual([]);
    expect(ts('Then("something else {string}", (n: string) => {});')).toEqual([]); // fits no approved sentence
    expect(ts('Then("the count is {string}", (n: string) => {});', [])).toEqual([]);
    expect(ts('Then("the count is (a|b) {string}", (n: string) => {});')).toEqual([]);
  });
  it("does not apply to Python", () => {
    expect(py('@then("the count is {string}")\ndef step(context, string):\n    pass\n')).toEqual([]);
  });
});

describe("M51zzt: trap (5), a pattern that fits every sentence", () => {
  it("flags a lone placeholder in both languages", () => {
    expect(py('@then("{step}")\ndef step(context, step):\n    pass\n').map((t) => t.trap)).toEqual([5]);
    expect(py('@given("{}")\ndef step(context, a):\n    pass\n').map((t) => t.trap)).toEqual([5]);
    expect(ts('Then("{string}", (s: string) => {});').map((t) => t.trap)).toEqual([5]);
    expect(ts('When("{}", (s: string) => {});').map((t) => t.trap)).toEqual([5]);
  });
  it("flags a catch-all regex", () => {
    expect(ts("Then(/^(.*)$/, (s: string) => {});").map((t) => t.trap)).toEqual([5]);
    expect(ts("Then(/.*/, (s: string) => {});").map((t) => t.trap)).toEqual([5]);
    expect(py('use_step_matcher("re")\n@then("(.*)")\ndef step(context, a):\n    pass\n').map((t) => t.trap)).toEqual([5]);
  });
  it("leaves real patterns alone", () => {
    expect(ts('Then("the farewell is {string}", (s: string) => {});')).toEqual([]);
    expect(ts("Then(/^the farewell is (.*)$/, (s: string) => {});")).toEqual([]);
    expect(py('@then("the farewell is {x}")\ndef step(context, x):\n    pass\n')).toEqual([]);
    expect(py('@then(".*")\ndef step(context):\n    pass\n')).toEqual([]); // literal text under the default matcher
  });
});

describe("M51zzt: trap (4), module-level state a step changes and nothing resets per scenario", () => {
  const head = 'import { Before, BeforeAll, Given, Then, When } from "@cucumber/cucumber";\n';
  it("flags a TypeScript let changed in a step and not reset in Before, naming file, step and trap", () => {
    const t = ts(`${head}let greeting = "";\nWhen("I greet them", () => {\n  greeting = "hi";\n});\nThen("it shouts", () => {});\n`);
    expect(t.length).toBe(1);
    expect(t[0]).toMatchObject({ trap: 4, file: "features/steps/s.steps.ts", step: 'When("I greet them")' });
    const reason = stepTrapReason(t);
    expect(reason).toContain("trap (4): greeting is kept at module level and changed by this step, but nothing resets it before each scenario");
    expect(reason).toContain("features/steps/s.steps.ts");
    expect(reason).toEndWith("The feature cannot change.");
  });
  it("flags ++, += and a module-level const array or Map mutated in a step; a BeforeAll reset does not count", () => {
    expect(ts(`${head}let n = 0;\nGiven("x", () => {\n  n++;\n});\n`).map((t) => t.trap)).toEqual([4]);
    expect(ts(`${head}let s = "";\nGiven("x", () => {\n  s += "a";\n});\n`).map((t) => t.trap)).toEqual([4]);
    expect(ts(`${head}const items: string[] = [];\nGiven("x", () => {\n  items.push("a");\n});\n`).map((t) => t.trap)).toEqual([4]);
    expect(ts(`${head}const m = new Map<string, number>();\nGiven("x", () => {\n  m.set("a", 1);\n});\n`).map((t) => t.trap)).toEqual([4]);
    expect(ts(`${head}let r = 0;\nBeforeAll(() => {\n  r = 0;\n});\nWhen("x", () => {\n  r = 5;\n});\n`).map((t) => t.trap)).toEqual([4]);
  });
  it("leaves alone state reset in Before, this/world attributes, locals, comments and dynamic shapes", () => {
    expect(ts(`${head}let r = 0;\nBefore(() => {\n  r = 0;\n});\nWhen("x", () => {\n  r = 5;\n});\n`)).toEqual([]);
    expect(ts(`${head}const items: string[] = [];\nBefore(function () {\n  items.length = 0;\n});\nWhen("x", () => {\n  items.push("a");\n});\n`)).toEqual([]);
    expect(ts(`${head}let r = 0;\nfunction reset() {\n  r = 0;\n}\nBefore(() => {\n  reset();\n});\nWhen("x", () => {\n  r = 5;\n});\n`)).toEqual([]);
    expect(ts(`${head}When("x", function () {\n  this.r = 5;\n});\n`)).toEqual([]);
    expect(ts(`${head}let r = 0;\nWhen("x", () => {\n  let r = 1;\n  r = 2;\n});\n`)).toEqual([]);
    expect(ts(`${head}let r = 0;\nWhen("x", (r: number) => {\n  r = 2;\n});\n`)).toEqual([]);
    expect(ts(`${head}let r = 0;\n// r = 5 in a comment\nWhen("x", () => {\n  // r = 6\n  expect(r).toBe(0);\n});\n`)).toEqual([]);
    expect(ts(`${head}const LIMIT = 3;\nlet r = 0;\nWhen("x", () => {\n  if (r === LIMIT) {}\n  const total = r == 1;\n});\n`)).toEqual([]);
    expect(ts(`${head}let r = 0;\nWhen("x", () => {\n  r = (\n`)).toEqual([]); // unbalanced
  });
  it("does not flag the server's own TypeScript example", () => {
    const example = `import assert from "node:assert/strict";
import { Before, Then, When } from "@cucumber/cucumber";

let result: unknown;

Before(() => {
  result = undefined; // every scenario starts with nothing kept
});

When("I say farewell to {string}", async (name: string) => {
  const modulePath: string = "../../src/farewell.ts";
  try {
    const mod = await import(modulePath);
    result = mod.farewell(name);
  } catch (error) {
    result = error; // only the new code's error is kept for the Then step
  }
});

Then("the farewell is {string}", (expected: string) => {
  assert.equal(result, expected);
});
`;
    expect(ts(example)).toEqual([]);
    // the same file without the Before hook is the trap
    expect(ts(example.replace(/Before\(\(\) => \{[\s\S]*?\n\}\);\n/, "")).map((t) => t.trap)).toEqual([4]);
  });

  const pyHead = "from typing import Any\nfrom behave import given, then, when\n\n";
  const pyEnv = (text: string) => findStepTraps({ language: "python", files: [{ path: "features/steps/s.py", text }], featureTexts: [FEATURE], environmentText: "" });
  it("flags Python module-level state changed via global or mutation in a step when no hook resets it", () => {
    const t = pyEnv(`${pyHead}result = None\n\n\n@when("I greet them")\ndef step_greet(context: Any) -> None:\n    global result\n    result = "hi"\n`);
    expect(t.length).toBe(1);
    expect(t[0]).toMatchObject({ trap: 4, file: "features/steps/s.py", step: "@when(\"I greet them\")" });
    expect(stepTrapReason(t)).toContain("trap (4): result is kept at module level");
    expect(pyEnv(`${pyHead}items = []\n\n\n@given("x")\ndef step_x(context: Any) -> None:\n    items.append(1)\n`).map((t) => t.trap)).toEqual([4]);
    expect(pyEnv(`${pyHead}state = {}\n\n\n@given("x")\ndef step_x(context: Any) -> None:\n    state["a"] = 1\n`).map((t) => t.trap)).toEqual([4]);
  });
  it("is conservative about Python: no environment text, a reset anywhere, context attributes, locals and params are left alone", () => {
    const flagged = `${pyHead}result = None\n\n\n@when("I greet them")\ndef step_greet(context: Any) -> None:\n    global result\n    result = "hi"\n`;
    expect(py(flagged)).toEqual([]); // environment.py not readable: unknown
    expect(findStepTraps({ language: "python", files: [{ path: "features/steps/s.py", text: flagged }], featureTexts: [FEATURE], environmentText: "def before_scenario(context, scenario):\n    import features.steps.s as s\n    s.result = None\n" })).toEqual([]);
    expect(pyEnv(`${flagged}\n\ndef before_scenario(context, scenario):\n    global result\n    result = None\n`)).toEqual([]);
    expect(pyEnv(`${pyHead}@when("I greet them")\ndef step_greet(context: Any) -> None:\n    context.result = "hi"\n    context.items.append(1)\n`)).toEqual([]);
    expect(pyEnv(`${pyHead}result = None\n\n\n@when("x")\ndef step_x(context: Any) -> None:\n    result = "hi"\n`)).toEqual([]); // a local
    expect(pyEnv(`${pyHead}items = []\n\n\n@when("x {items}")\ndef step_x(context: Any, items: list[int]) -> None:\n    items.append(1)\n`)).toEqual([]);
    expect(pyEnv(`${pyHead}items = []\n\n\n@when("x")\ndef step_x(context: Any) -> None:\n    # items.append(1)\n    assert items == []\n`)).toEqual([]);
    expect(pyEnv(`${pyHead}LIMIT = 3\n\n\n@when("x")\ndef step_x(context: Any) -> None:\n    assert LIMIT == 3\n`)).toEqual([]);
  });
});

describe("M51zzt: trap (3), a new step stores its result where a later library step does not read", () => {
  const FEATURE3 = `Feature: Greeting
  Scenario: Loud
    Given the name "Ken"
    When I greet them loudly
    Then the greeting is "HELLO, KEN!"
`;
  const LIB_PY = {
    path: "features/steps/greet_steps.py",
    text: `from behave import given, then, when\n\n\n@given('the name "{name}"')\ndef step_name(context, name):\n    context.name = name\n\n\n@when("I greet them")\ndef step_greet(context):\n    context.greeting = greet(context.name)\n\n\n@then('the greeting is "{expected}"')\ndef step_check(context, expected):\n    assert context.greeting == expected\n`,
  };
  const newPy = (body: string) => ({ path: "features/steps/loud_steps.py", text: `from behave import when\n\n\n@when("I greet them loudly")\ndef step_loud(context):\n${body}\n` });
  const run = (neu: { path: string; text: string }, lib = [LIB_PY], env: string | undefined = "") =>
    findStepTraps({ language: "python", files: [neu], featureTexts: [FEATURE3], libraryFiles: lib, environmentText: env });

  it("flags a result stored under a different attribute than the library Then reads, naming file, step, trap and both attributes", () => {
    const t = run(newPy("    context.result = greet(context.name, loud=True)"));
    expect(t.length).toBe(1);
    expect(t[0]).toMatchObject({ trap: 3, file: "features/steps/loud_steps.py", step: '@when("I greet them loudly")' });
    expect(t[0].detail).toContain("context.result");
    expect(t[0].detail).toContain('`Then the greeting is "{expected}"`');
    expect(t[0].detail).toContain("features/steps/greet_steps.py");
    expect(t[0].detail).toContain("reads context.greeting");
    expect(t[0].detail).toContain('scenario "Loud"');
    expect(stepTrapReason(t)).toContain("trap (3)");
  });
  it("passes a step file whose attribute agrees with what the library reads", () => {
    expect(run(newPy("    context.greeting = greet(context.name, loud=True)"))).toEqual([]);
  });
  it("is silent when the attribute is also set by another step of the scenario, a hook, or built dynamically", () => {
    expect(run(newPy("    context.result = 1\n    context.greeting = 2"))).toEqual([]);
    expect(run(newPy("    context.result = 1"), [LIB_PY], "def before_scenario(context, scenario):\n    context.greeting = ''\n")).toEqual([]);
    expect(run(newPy("    setattr(context, 'greeting', 1)\n    context.result = 1"))).toEqual([]);
    expect(run(newPy("    helper(context)\n    context.result = 1"))).toEqual([]);
    expect(run(newPy("    context.__dict__['greeting'] = 1\n    context.result = 1"))).toEqual([]);
    expect(findStepTraps({ language: "python", files: [newPy("    context.result = 1")], featureTexts: [FEATURE3], libraryFiles: [LIB_PY] })).toEqual([]);
    expect(run(newPy("    context.result = 1"), [])).toEqual([]);
  });
  it("is silent when a step of the scenario cannot be resolved to exactly one definition", () => {
    const ambiguous = { path: "features/steps/more.py", text: `from behave import when\n\n\n@when("I greet them loudly")\ndef step_other(context):\n    context.x = 1\n` };
    expect(findStepTraps({ language: "python", files: [newPy("    context.result = 1"), ambiguous], featureTexts: [FEATURE3], libraryFiles: [LIB_PY], environmentText: "" })).toEqual([]);
    expect(run(newPy("    context.result = 1"), [LIB_PY], "").length).toBe(1);
    expect(findStepTraps({ language: "python", files: [newPy("    context.result = 1")], featureTexts: [FEATURE3.replace("I greet them loudly", "something unwritten")], libraryFiles: [LIB_PY], environmentText: "" })).toEqual([]);
  });

  const LIB_TS = {
    path: "features/steps/greet.steps.ts",
    text: `import assert from "node:assert/strict";\nimport { Given, Then, When } from "@cucumber/cucumber";\n\nGiven("the name {string}", function (value: string) {\n  this.name = value;\n});\n\nThen("the greeting is {string}", function (expected: string) {\n  assert.equal(this.greeting, expected);\n});\n`,
  };
  const newTs = (body: string) => ({ path: "features/steps/loud.steps.ts", text: `import { When } from "@cucumber/cucumber";\n\nWhen("I greet them loudly", function () {\n${body}\n});\n` });
  const runTs = (neu: { path: string; text: string }, lib = [LIB_TS]) =>
    findStepTraps({ language: "typescript", files: [neu], featureTexts: [FEATURE3.replace('"Ken"', '"Ken"').replace('is "HELLO, KEN!"', 'is "HELLO, KEN!"')], libraryFiles: lib });
  it("cucumber-js: flags this.result against a library step reading this.greeting; the agreeing file passes", () => {
    const t = runTs(newTs("  this.result = 'x';"));
    expect(t.length).toBe(1);
    expect(t[0]).toMatchObject({ trap: 3, file: "features/steps/loud.steps.ts", step: 'When("I greet them loudly")' });
    expect(t[0].detail).toContain("this.result");
    expect(t[0].detail).toContain("reads this.greeting");
    expect(runTs(newTs("  this.greeting = 'x';"))).toEqual([]);
  });
  it("cucumber-js: dynamic access, a Before hook that sets it, or a custom world leaves it alone", () => {
    expect(runTs(newTs("  this['greeting'] = 'x';\n  this.result = 1;"))).toEqual([]);
    expect(runTs(newTs("  Object.assign(this, { greeting: 'x' });\n  this.result = 1;"))).toEqual([]);
    expect(runTs(newTs("  this.result = 1;"), [{ ...LIB_TS, text: LIB_TS.text + 'Before(function () {\n  this.greeting = "";\n});\n' }])).toEqual([]);
    expect(runTs(newTs("  this.result = 1;"), [{ ...LIB_TS, text: LIB_TS.text + "setWorldConstructor(World);\n" }])).toEqual([]);
  });
});

describe("M63zzi: this.<name> read but never set (trap 6)", () => {
  const REASON = (n: string) => `this.${n} is read but never set; use process.cwd() for the project folder`;
  const run = (text: string, library: string[] = []) =>
    findStepTraps({
      language: "typescript",
      files: [{ path: "features/steps/s.steps.ts", text }],
      featureTexts: [FEATURE],
      libraryFiles: library.map((t, i) => ({ path: `features/steps/old${i}.steps.ts`, text: t })),
    });
  it("M63zzi-AC5 flags a read of a this.<name> nothing sets, with the exact reason", () => {
    const t = run('Then("I greet them", function () { return this.workDir; });\n');
    expect(t.map((x) => [x.trap, x.detail])).toEqual([[6, REASON("workDir")]]);
    expect(stepTrapReason(t)).toContain(REASON("workDir"));
  });
  it("M63zzi-AC5 does not flag a value set by a step, hook, world constructor or library file", () => {
    const read = 'Then("I greet them", function () { return this.workDir; });\n';
    expect(run('Given("x", function () { this.workDir = 1; });\n' + read)).toEqual([]);
    expect(run('Before(function () { this.workDir = 1; });\n' + read)).toEqual([]);
    expect(run("class W { constructor() { this.workDir = 1; } }\n" + read)).toEqual([]);
    expect(run(read, ['Before(function () { this.workDir = "/a"; });\n'])).toEqual([]);
  });
  it("M63zzi-AC5 does not flag this.parameters reads (the correction handles them)", () => {
    expect(run('Then("I greet them", function () { return this.parameters?.paths?.[0]; });\n')).toEqual([]);
  });
});
