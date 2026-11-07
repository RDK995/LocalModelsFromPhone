import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { DROPPED_QUOTES_HINT, GIVEN_NO_SOURCE_FILES, QUOTED_VALUE_HINT, STEP_OUTLINES_INTRO, quotedValueCheckHint, stepFileChecksReason, unmatchedStepsReason, PYTHON_COMMAND_EXAMPLE, TYPESCRIPT_COMMAND_EXAMPLE, frozenStepFileChanges, removeLibraryRedefinitions, removeUnusedPythonImports, stepIsDefined, stepIsDefinedAs, snapshotStepFiles, stepDefinitionsRequest, unmatchedNewSteps, validateStepFiles, writtenSlashOnly } from "./stepDefinitions";
import { findStepTraps } from "./stepTraps";
import { extractStepPatterns, type PlainStep } from "./scenarios";
import { repairStepFileSkeletons } from "./outlineRepairs";

describe("stepIsDefined", () => {
  it("matches cucumber expressions", () => {
    const lib = ["the name {string}", "I add {int} and {float}", "I greet them"];
    expect(stepIsDefined('the name "Alice"', lib)).toBe(true);
    expect(stepIsDefined("the name Alice", lib)).toBe(false);
    expect(stepIsDefined("I add 2 and 3.5", lib)).toBe(true);
    expect(stepIsDefined("I greet them", lib)).toBe(true);
    expect(stepIsDefined("I greet them all", lib)).toBe(false);
  });
  it("matches behave parse patterns", () => {
    const lib = ['the name "{name}"', "I greet them"];
    expect(stepIsDefined('the name "Alice"', lib)).toBe(true);
    expect(stepIsDefined("I greet them", lib)).toBe(true);
    expect(stepIsDefined("I farewell them", lib)).toBe(false);
  });
  it("treats regex characters in a pattern literally", () => {
    expect(stepIsDefined("cost (usd)", ["cost (usd)"])).toBe(true);
    expect(stepIsDefined("cost usd", ["cost (usd)"])).toBe(false);
  });
});

describe("removeLibraryRedefinitions (M51d)", () => {
  const lib = new Map([["I greet them", "features/steps/greet.steps.ts"]]);
  it("removes a multi-line TypeScript definition whose body has brackets in strings, and the import only it used", () => {
    const src = [
      'import assert from "node:assert/strict";',
      'import { Then, When } from "@cucumber/cucumber";',
      "",
      'When("I greet them", async () => {',
      '  const s = ") } (";',
      "  if (s) {",
      "    foo(1, (2));",
      "  }",
      "});",
      "",
      'Then("new {string}", (e: string) => {',
      "  assert.equal(1, 1);",
      "});",
      "",
    ].join("\n");
    const out = removeLibraryRedefinitions(src, "typescript", lib);
    expect(out.removed).toEqual(["I greet them"]);
    expect(out.content).not.toContain("greet");
    expect(out.content).toContain('import { Then } from "@cucumber/cucumber";');
    expect(out.content).toContain('Then("new {string}"');
    expect(extractStepPatterns(out.content, "typescript")).toEqual(["new {string}"]);
  });
  it("keeps an import that another definition still uses, and leaves a file with no redefinition unchanged", () => {
    const src = 'import { When } from "@cucumber/cucumber";\nWhen("I greet them", () => {});\nWhen("other", () => {});\n';
    const out = removeLibraryRedefinitions(src, "typescript", lib);
    expect(out.content).toBe('import { When } from "@cucumber/cucumber";\nWhen("other", () => {});\n');
    const same = removeLibraryRedefinitions(out.content, "typescript", lib);
    expect(same).toEqual({ content: out.content, removed: [] });
  });
  it("removes a Python decorated function with its body and the unused behave name, keeping the comment", () => {
    const src = [
      "from typing import Any",
      "",
      "from behave import given, then, when  # pyright: ignore[reportUnknownVariableType]",
      "",
      "",
      '@when("I greet them")',
      "def step_again(",
      "    context: Any,",
      ") -> None:",
      "    x = 1",
      "",
      "    pass",
      "",
      "",
      '@then("new")',
      "def step_new(context: Any) -> None:",
      "    assert True",
      "",
    ].join("\n");
    const out = removeLibraryRedefinitions(src, "python", lib);
    expect(out.removed).toEqual(["I greet them"]);
    expect(out.content).not.toContain("step_again");
    expect(out.content).not.toContain("x = 1");
    expect(out.content).toContain("from behave import given, then  # pyright: ignore[reportUnknownVariableType]");
    expect(out.content).toContain('@then("new")\ndef step_new(context: Any) -> None:\n    assert True\n');
    expect(extractStepPatterns(out.content, "python")).toEqual(["new"]);
  });
  it("removes only the decorator line when another decorator is stacked on the same function", () => {
    const src = 'from behave import given, when\n\n\n@when("I greet them")\n@when("other")\ndef step(context):\n    pass\n';
    const out = removeLibraryRedefinitions(src, "python", lib);
    expect(out.content).toContain('@when("other")\ndef step(context):');
    expect(out.content).not.toContain("I greet them");
  });
});

describe("validateStepFiles redefinitions (M51d)", () => {
  const lib = new Map([["I greet them", "features/steps/greet.steps.ts"]]);
  const f = (content: string) => ({ files: [{ path: "features/steps/a.steps.ts", content }] });
  it("removes redefinitions when a new step remains, and rejects a reply of library steps only", () => {
    const mixed = validateStepFiles(f('When("I greet them", () => {});\nThen("new", () => {});\n'), "typescript", new Set(), lib);
    expect(mixed).toMatchObject({ removed: [{ pattern: "I greet them", where: "features/steps/greet.steps.ts" }] });
    const only = validateStepFiles(f('When("I greet them", () => {});\n'), "typescript", new Set(), lib);
    expect(only).toEqual({
      error: 'The step "I greet them" is already defined in features/steps/greet.steps.ts. Do not define it again; your feature steps can use it as it is.',
    });
  });
  it("drops a file left with no definitions when another file keeps a new one", () => {
    const r = validateStepFiles(
      { files: [{ path: "features/steps/a.steps.ts", content: 'When("I greet them", () => {});\n' }, { path: "features/steps/b.steps.ts", content: 'Then("new", () => {});\n' }] },
      "typescript",
      new Set(),
      lib
    );
    expect("files" in r && r.files.map((x) => x.path)).toEqual(["features/steps/b.steps.ts"]);
  });
});

describe("Python keyword-aware redefinitions (M51e)", () => {
  const lib = new Map([["the greeting is \"{expected}\"", "features/steps/greet_steps.py"], ["anything goes", "features/steps/x.py"]]);
  const keyed = [
    { keyword: "then" as const, pattern: 'the greeting is "{expected}"' },
    { keyword: "step" as const, pattern: "anything goes" },
  ];
  const def = (kw: string, p: string) => `@${kw}('${p}')\ndef f(context):\n    pass\n`;
  it("keeps a definition under a different keyword than the library's", () => {
    const src = `from behave import given\n\n\n${def("given", 'the greeting is "{expected}"')}`;
    expect(removeLibraryRedefinitions(src, "python", lib, keyed)).toEqual({ content: src, removed: [] });
  });
  it("removes a definition under the library's keyword, and a @step definition of any library phrase", () => {
    const same = removeLibraryRedefinitions(def("then", 'the greeting is "{expected}"') + "\n\n" + def("given", "new"), "python", lib, keyed);
    expect(same.removed).toEqual(['the greeting is "{expected}"']);
    const viaStep = removeLibraryRedefinitions(def("step", 'the greeting is "{expected}"'), "python", lib, keyed);
    expect(viaStep.removed).toEqual(['the greeting is "{expected}"']);
  });
  it("removes any-keyword definition of a phrase the library defines with @step", () => {
    expect(removeLibraryRedefinitions(def("when", "anything goes"), "python", lib, keyed).removed).toEqual(["anything goes"]);
  });
  it("without keyed entries the comparison stays text-only", () => {
    expect(removeLibraryRedefinitions(def("given", 'the greeting is "{expected}"'), "python", lib).removed).toEqual(['the greeting is "{expected}"']);
  });
  it("validateStepFiles keeps the Given reply and rejects a Then-only reply", () => {
    const f = (content: string) => ({ files: [{ path: "features/steps/a_steps.py", content }] });
    const kept = validateStepFiles(f(def("given", 'the greeting is "{expected}"')), "python", new Set(), lib, keyed);
    expect(kept).toMatchObject({ files: [{ path: "features/steps/a_steps.py" }] });
    expect("removed" in kept).toBe(false);
    const only = validateStepFiles(f(def("then", 'the greeting is "{expected}"')), "python", new Set(), lib, keyed);
    expect("error" in only && only.error).toContain("already defined in features/steps/greet_steps.py");
  });
});

describe("stepIsDefinedAs (M51e)", () => {
  const entries = [
    { keyword: "then" as const, pattern: 'the greeting is "{expected}"' },
    { keyword: "step" as const, pattern: "anything goes" },
    { keyword: "any" as const, pattern: "server" },
  ];
  it("needs the pattern to match and the keyword to agree, unless the library keyword is step or any", () => {
    expect(stepIsDefinedAs('the greeting is "x"', "then", entries)).toBe(true);
    expect(stepIsDefinedAs('the greeting is "x"', "given", entries)).toBe(false);
    expect(stepIsDefinedAs("anything goes", "when", entries)).toBe(true);
    expect(stepIsDefinedAs("server", "given", entries)).toBe(true);
  });
});

describe("removeUnusedPythonImports (M51k)", () => {
  it("removes an import nothing uses", () => {
    const out = removeUnusedPythonImports("import importlib\nfrom typing import Any\n\n\ndef f(x: Any) -> None:\n    pass\n");
    expect(out.removed).toEqual(["importlib"]);
    expect(out.content).toBe("from typing import Any\n\n\ndef f(x: Any) -> None:\n    pass\n");
  });
  it("keeps an import the file uses, and from-imports whose name is used", () => {
    const text = "import importlib\nfrom typing import Any\n\nx: Any = importlib.import_module('a')\n";
    expect(removeUnusedPythonImports(text)).toEqual({ content: text, removed: [] });
  });
  it("drops only the unused names of a multi-name line and keeps a trailing comment", () => {
    const out = removeUnusedPythonImports("from typing import Any, List  # note\n\nx: List[int] = []\n");
    expect(out.removed).toEqual(["Any from typing"]);
    expect(out.content).toBe("from typing import List  # note\n\nx: List[int] = []\n");
    expect(removeUnusedPythonImports("import os, sys\nprint(sys.argv)\n").content).toBe("import sys\nprint(sys.argv)\n");
  });
  it("treats import a.b as binding a, and import a as b as binding b", () => {
    expect(removeUnusedPythonImports("import os.path\nprint(os.sep)\n").removed).toEqual([]);
    expect(removeUnusedPythonImports("import os.path\nprint(1)\n").removed).toEqual(["os.path"]);
    expect(removeUnusedPythonImports("import numpy as np\nprint(numpy)\n").removed).toEqual(["numpy"]);
  });
  it("leaves __future__, star, parenthesised, indented and pyright-ignored imports alone", () => {
    const text =
      "from __future__ import annotations\nfrom m import *\nfrom m import (\n    a,\n    b,\n)\n" +
      "from behave import then, when  # pyright: ignore[reportUnknownVariableType]\n\n\ndef f() -> None:\n    import json\n";
    expect(removeUnusedPythonImports(text)).toEqual({ content: text, removed: [] });
  });
  it("is used by validateStepFiles for Python only, and reports the removal", () => {
    const content = "import importlib\nfrom behave import then\n\n\n@then('x')\ndef s() -> None:\n    pass\n";
    const reply = { files: [{ path: "features/steps/a_steps.py", content }] };
    const py = validateStepFiles(reply, "python", new Set());
    expect(py).toEqual({
      files: [{ path: "features/steps/a_steps.py", content: content.replace("import importlib\n", "") }],
      unusedImports: [{ path: "features/steps/a_steps.py", name: "importlib" }],
    });
    const ts = validateStepFiles({ files: [{ path: "features/steps/a_steps.ts", content: "import importlib\n" }] }, "typescript", new Set());
    expect(ts).toEqual({ files: [{ path: "features/steps/a_steps.ts", content: "import importlib\n" }] });
  });
});

describe("unmatchedNewSteps (M51za)", () => {
  const jobWith = (steps: Array<{ keyword: string; text: string; kind?: string }>) =>
    ({ approved_scenarios: { plain_text: { steps: steps.map((s) => ({ ...s, new: true })) } } }) as any;
  const run = (steps: Array<{ keyword: string; text: string; kind?: string }>, language: "typescript" | "python", texts: string[]) =>
    unmatchedNewSteps(jobWith(steps), language, "/nonexistent", new Set(), texts).unmatched;
  const ts = (expr: string) => `Then(${JSON.stringify(expr)}, () => {});\n`;

  it("TypeScript: any keyword matches; different wording is unmatched", () => {
    const step = { keyword: "Given", text: 'the name "Ann"' };
    expect(run([step], "typescript", [ts("the name {string}").replace("Then", "When")])).toEqual([]);
    expect(run([step], "typescript", [ts("the nombre {string}")])).toEqual(['Given the name "Ann"']);
  });
  it("a literal {string} in a feature line is not matched by the expression {string}", () => {
    expect(run([{ keyword: "Given", text: "the name {string}" }], "typescript", [ts("the name {string}")])).toEqual(["Given the name {string}"]);
  });
  it("falls back to silence for a regex literal, optional text, alternation or a computed pattern", () => {
    const step = [{ keyword: "Then", text: "something odd" }];
    expect(run(step, "typescript", ["Then(/^other$/, () => {});\n"])).toEqual([]);
    expect(run(step, "typescript", [ts("other(s)")])).toEqual([]);
    expect(run(step, "typescript", [ts("a/b")])).toEqual(["Then something odd"]);
    expect(run(step, "typescript", ["Then(PATTERN, () => {});\n"])).toEqual([]);
  });
  it("Python: only the step's own keyword or @step matches; And inherits via kind", () => {
    const steps = [{ keyword: "And", text: "it ends", kind: "then" }];
    expect(run(steps, "python", ['@when("it ends")\ndef f(c): pass\n'])).toEqual(["And it ends (a Then step)"]);
    expect(run(steps, "python", ['@then("it ends")\ndef f(c): pass\n'])).toEqual([]);
    expect(run(steps, "python", ['@step("it ends")\ndef f(c): pass\n'])).toEqual([]);
    expect(run(steps, "python", ['use_step_matcher("re")\n@when("x")\ndef f(c): pass\n'])).toEqual([]);
  });
});

describe("unmatchedNewSteps literal slash (M63zr, FR140)", () => {
  const jobWith = (steps: Array<{ keyword: string; text: string; kind?: string }>) =>
    ({ approved_scenarios: { plain_text: { steps: steps.map((s) => ({ ...s, new: true })) } } }) as any;
  const check = (steps: Array<{ keyword: string; text: string; kind?: string }>, language: "typescript" | "python", texts: string[]) =>
    unmatchedNewSteps(jobWith(steps), language, "/nonexistent", new Set(), texts);
  const read = { keyword: "When", text: 'I read the files index.html, vite.config.ts, and "src/main.tsx"' };

  it("M63zr-AC1: a definition that copies the slash from the feature line comes back unmatched, flagged as a literal slash", () => {
    const written = 'When("I read the files index.html, vite.config.ts, and \\"src/main.tsx\\"", () => {});\n';
    const r = check([read], "typescript", [written]);
    expect(r.unmatched).toEqual(['When I read the files index.html, vite.config.ts, and "src/main.tsx"']);
    expect(r.literalSlash).toEqual(['When I read the files index.html, vite.config.ts, and "src/main.tsx"']);
  });
  it("M63zr-AC1: the same step with a {string} definition comes back matched", () => {
    const r = check([read], "typescript", ['When("I read the files index.html, vite.config.ts, and {string}", (_p: string) => {});\n']);
    expect(r.unmatched).toEqual([]);
    expect(r.literalSlash).toEqual([]);
  });
  it("M63zr-AC1: another definition that does match the line still wins over a literal-slash one", () => {
    const r = check([read], "typescript", [
      'When("I read the files index.html, vite.config.ts, and \\"src/main.tsx\\"", () => {});\n',
      'When("I read the files index.html, vite.config.ts, and {string}", (_p: string) => {});\n',
    ]);
    expect(r.unmatched).toEqual([]);
    expect(r.literalSlash).toEqual([]);
  });
  it("M63zr-AC2: a real 'or' expression whose literal reading fits no new line still counts as matched", () => {
    const r = check([{ keyword: "Given", text: "I have a cuke" }], "typescript", ['Given("I have a cucumber/cuke", () => {});\n']);
    expect(r.unmatched).toEqual([]);
    expect(r.literalSlash).toEqual([]);
  });
  it("M63zr-AC2: an expression holding ( or \\ is treated as today, even when its slash reading would fit", () => {
    const paren = check([{ keyword: "When", text: "I open a/b (now)" }], "typescript", [`When(${JSON.stringify("I open a/b (now)")}, () => {});\n`]);
    expect(paren.unmatched).toEqual([]);
    const slashEsc = check([{ keyword: "When", text: "I open a/b" }], "typescript", [`When(${JSON.stringify("I open a\\/b")}, () => {});\n`]);
    expect(slashEsc.unmatched).toEqual([]);
    expect(paren.literalSlash).toEqual([]);
    expect(slashEsc.literalSlash).toEqual([]);
  });
  it("M63zr-AC2: Python definitions holding a slash are unchanged (a literal slash matches as text)", () => {
    const r = check([{ keyword: "When", text: "I open a/b", kind: "when" }], "python", ['@when("I open a/b")\ndef f(c): pass\n']);
    expect(r.unmatched).toEqual([]);
    expect(r.literalSlash).toEqual([]);
  });
  it("M63zr: an unmatched step with no slash definition involved is not flagged as a literal slash", () => {
    const r = check([{ keyword: "Then", text: "it is done" }], "typescript", ['Then("it is finished", () => {});\n']);
    expect(r.unmatched).toEqual(["Then it is done"]);
    expect(r.literalSlash).toEqual([]);
  });
});

describe("unmatchedNewSteps slash alternation (M63zz, FR146)", () => {
  const check = (steps: Array<{ keyword: string; text: string }>, texts: string[]) =>
    unmatchedNewSteps(
      ({ approved_scenarios: { plain_text: { steps: steps.map((s) => ({ ...s, new: true })) } } }) as any,
      "typescript",
      "/nonexistent",
      new Set(),
      texts
    );

  it("M63zz-AC1: slash expressions match only lines their alternation reading covers; an uncovered line is unmatched", () => {
    const r = check(
      [
        { keyword: "Then", text: "the b is shown" },
        { keyword: "When", text: "I c it" },
        { keyword: "Then", text: "the page loads" },
      ],
      ['Then("the a/b is shown", () => {});\nWhen("I c/d it", () => {});\n']
    );
    expect(r.unmatched).toEqual(["Then the page loads"]);
    expect(r.literalSlash).toEqual([]);
  });
  it("M63zz-AC2: two expressions that each copy a slash from their own line are both unmatched and both flagged", () => {
    const a = 'Then the file "src/routes/+page.svelte" exists';
    const b = 'Then the file "src/lib/api.ts" is read';
    const r = check(
      [
        { keyword: "Then", text: 'the file "src/routes/+page.svelte" exists' },
        { keyword: "Then", text: 'the file "src/lib/api.ts" is read' },
      ],
      [
        'Then("the file \\"src/routes/+page.svelte\\" exists", () => {});\n' +
          'Then("the file \\"src/lib/api.ts\\" is read", () => {});\n',
      ]
    );
    expect(r.unmatched).toEqual([a, b]);
    expect(r.literalSlash).toEqual([a, b]);
  });
  it("M63zz: an empty alternative does not match a line it would otherwise wildcard", () => {
    const r = check([{ keyword: "Then", text: "something odd" }], ['Then("a//b thing", () => {});\n']);
    expect(r.unmatched).toEqual(["Then something odd"]);
  });
  it("M63zz: an alternative holding a brace does not match a line it would otherwise wildcard", () => {
    const r = check([{ keyword: "Then", text: "something odd" }], ['Then("the {string}/x", () => {});\n']);
    expect(r.unmatched).toEqual(["Then something odd"]);
  });
  it("M63zz: {string} outside the slash token still converts", () => {
    const r = check([{ keyword: "Then", text: 'the "Ann" b is shown' }], ['Then("the {string} a/b is shown", () => {});\n']);
    expect(r.unmatched).toEqual([]);
  });
});

describe("frozenStepFileChanges (FR84 / FR67)", () => {
  const LIB = "features/steps/greet.steps.ts";
  const setup = () => {
    const dir = mkdtempSync(join(tmpdir(), "frozen-"));
    mkdirSync(join(dir, "features/steps"), { recursive: true });
    writeFileSync(join(dir, LIB), "original\n");
    return dir;
  };
  it("reports nothing for an unchanged library file", () => {
    const dir = setup();
    expect(frozenStepFileChanges(dir, snapshotStepFiles(dir, [LIB]))).toEqual([]);
    rmSync(dir, { recursive: true, force: true });
  });
  it("reports a changed library file and a missing one", () => {
    const dir = setup();
    const snap = snapshotStepFiles(dir, [LIB]);
    writeFileSync(join(dir, LIB), "changed\n");
    expect(frozenStepFileChanges(dir, snap)).toEqual([LIB]);
    rmSync(join(dir, LIB));
    expect(frozenStepFileChanges(dir, snap)).toEqual([LIB]);
    rmSync(dir, { recursive: true, force: true });
  });
  it("does not report an allowed replacement's expected content, but reports a different change to that file", () => {
    const dir = setup();
    const snap = snapshotStepFiles(dir, [LIB]);
    writeFileSync(join(dir, LIB), "replaced\n");
    const allowed = new Map([[LIB, "replaced\n"]]);
    expect(frozenStepFileChanges(dir, snap, allowed)).toEqual([]);
    writeFileSync(join(dir, LIB), "replaced and more\n");
    expect(frozenStepFileChanges(dir, snap, allowed)).toEqual([LIB]);
    rmSync(dir, { recursive: true, force: true });
  });
});

describe("validateStepFiles frozen library file (FR84)", () => {
  it("a reply naming an existing library step file is rejected as a frozen library step file", () => {
    const r = validateStepFiles({ files: [{ path: "features/steps/greet.steps.ts", content: "x" }] }, "typescript", new Set(["features/steps/greet.steps.ts"]));
    expect("error" in r && r.error).toContain("already exists");
    expect("error" in r && r.error).toContain("frozen library step file; to replace a library step, ask with replace_library_step.");
  });
});

describe("stepDefinitionsRequest command-running rule (M63zw, FR143)", () => {
  const job = {
    approved_scenarios: {
      feature: "Feature: Build\n  Scenario: The build passes\n    When I run the build\n    Then the build succeeds\n",
      plain_text: { steps: [{ keyword: "When", text: "I run the build", new: true }, { keyword: "Then", text: "the build succeeds", new: true }] },
    },
  } as any;
  const requestText = (language: "typescript" | "python") =>
    stepDefinitionsRequest(job, language, "/nonexistent", "features/build.feature", null, { model: "m", numCtx: 1 }, new Set())
      .messages.map((m) => m.content)
      .join("\n");

  it("M63zw-AC1: the TypeScript request holds the command-running rule and example, the no-require rule, and still the dynamic-import example", () => {
    const text = requestText("typescript");
    expect(text).toContain('import { spawnSync } from "node:child_process";');
    expect(text).toContain('spawnSync("bun", ["run", "build"], { cwd: process.cwd(), encoding: "utf8" })');
    expect(text).toContain("exitCode: r.status ?? -1, stdout: r.stdout, stderr: r.stderr");
    expect(text).toContain("Never use require(...)");
    expect(text).toContain("Give every callback parameter a type");
    expect(text).toContain(TYPESCRIPT_COMMAND_EXAMPLE);
    expect(TYPESCRIPT_COMMAND_EXAMPLE.match(/spawnSync\(/g)?.length).toBe(1);
    expect(TYPESCRIPT_COMMAND_EXAMPLE).toContain("Before(() => {\n  kept = undefined;");
    expect(TYPESCRIPT_COMMAND_EXAMPLE).toContain("assert.equal(kept.exitCode, 0");
    expect(TYPESCRIPT_COMMAND_EXAMPLE).not.toContain("require(");
    // The first rule and its dynamic-import example are still there.
    expect(text).toContain("const mod = await import(modulePath);");
    expect(text).toContain("load it with a dynamic import of a path held in a string variable");
  });

  it("M63zw-AC2: the Python request holds the subprocess.run example and still the dynamic-lookup example", () => {
    const text = requestText("python");
    expect(text).toContain("subprocess.run(");
    expect(text).toContain("capture_output=True, text=True");
    expect(text).toContain(PYTHON_COMMAND_EXAMPLE);
    expect(PYTHON_COMMAND_EXAMPLE).toContain("context.exit_code = r.returncode");
    expect(text).toContain('getattr(importlib.import_module("kit.farewell"), "farewell")');
    expect(text).not.toContain("tsc");
    expect(text).not.toContain("spawnSync");
  });

  it("M63zw-AC2: both requests say Given steps must not create or write the project's source files", () => {
    expect(GIVEN_NO_SOURCE_FILES).toContain("Given steps must not create or write the project's source files");
    expect(GIVEN_NO_SOURCE_FILES).toContain("index.html");
    expect(requestText("typescript")).toContain(GIVEN_NO_SOURCE_FILES);
    expect(requestText("python")).toContain(GIVEN_NO_SOURCE_FILES);
  });

  it("M63zw-AC3 (part): the known-trap check does not flag either new example", () => {
    const feature = job.approved_scenarios.feature;
    expect(findStepTraps({ language: "typescript", files: [{ path: "features/steps/build.steps.ts", text: TYPESCRIPT_COMMAND_EXAMPLE }], featureTexts: [feature] })).toEqual([]);
    expect(findStepTraps({ language: "python", files: [{ path: "features/steps/build_steps.py", text: PYTHON_COMMAND_EXAMPLE }], featureTexts: [feature] })).toEqual([]);
  });
});

describe("writtenSlashOnly (M63zz, FR146)", () => {
  it("M63zz: true for a TypeScript definition with a slash-only expression", () => {
    expect(writtenSlashOnly([`Then("a/b x", () => {});\n`], "typescript")).toBe(true);
  });
  it("M63zz: false for {string}-only, parenthesised or Python definitions", () => {
    expect(writtenSlashOnly([`Then("a {string} x", (s: string) => {});\n`], "typescript")).toBe(false);
    expect(writtenSlashOnly([`Then("a/b (x)", () => {});\n`], "typescript")).toBe(false);
    expect(writtenSlashOnly([`@then("a/b x")\ndef f(context):\n    pass\n`], "python")).toBe(false);
  });
});

describe("quoted step values written as {string} (M63zzc, FR149)", () => {
  const jobWith = (steps: Array<{ keyword: string; text: string; kind?: string }>) =>
    ({ approved_scenarios: { feature: "Feature: F\n", plain_text: { steps: steps.map((s) => ({ ...s, new: true })) } } }) as any;
  const first = (job: any, language: "typescript" | "python", previous: string | null = null) =>
    stepDefinitionsRequest(job, language, "/nonexistent", "features/f.feature", previous, { model: "m", numCtx: 1 }, new Set(), previous === null ? null : "reply").messages[1].content;
  const quoted = jobWith([{ keyword: "Then", text: 'index.html references "/src/main.tsx"', kind: "then" }]);
  const plain = jobWith([{ keyword: "Then", text: "the build succeeds", kind: "then" }]);

  it("M63zzc-AC1: the first user message holds the rule and the TypeScript example when an approved step has a quoted value", () => {
    const text = first(quoted, "typescript");
    expect(text).toContain(QUOTED_VALUE_HINT);
    expect(text).toContain('`Then("index.html references {string}", (src: string) => ...)`');
    expect(first(quoted, "typescript", "some failure")).toBe(text);
  });
  it("M63zzc-AC1: the Python request holds the rule and the behave example", () => {
    const text = first(quoted, "python");
    expect(text).toContain(QUOTED_VALUE_HINT);
    expect(text).toContain(`@then('index.html references "{src}"')`);
    expect(text).toContain("def step_impl(context, src: str)");
  });
  it("M63zzc-AC1: no rule when no approved step holds a double-quoted value", () => {
    expect(first(plain, "typescript")).not.toContain(QUOTED_VALUE_HINT);
    expect(first(plain, "python")).not.toContain(QUOTED_VALUE_HINT);
  });

  const approved = ['index.html references "/src/main.tsx"'];
  const tsFile = { path: "features/steps/a.steps.ts", text: 'import { Then } from "@cucumber/cucumber";\n\nThen("index.html references "/src/main.tsx"", () => {});\nThen("other {string}", (s: string) => {});\n' };
  it("M63zzc-AC2: a tsc / path:line:col / stylish output naming the quoted call line yields the hint before the raw output", () => {
    for (const out of [
      "features/steps/a.steps.ts(3,6): error TS1005: ',' expected.",
      "/work/tree/features/steps/a.steps.ts:3:6 - error",
      "/work/tree/features/steps/a.steps.ts\n  3:6  error  Parsing error: Unexpected token  \n\n1 problem",
    ]) {
      const reason = stepFileChecksReason("typecheck", out, [tsFile], approved, "typescript");
      expect(reason).toBe(`The step definitions failed the project's typecheck after the automatic fixes.\n${quotedValueCheckHint(out, [tsFile], approved, "typescript")}\n${out}`);
      expect(reason).toContain(QUOTED_VALUE_HINT);
      expect(reason.indexOf(QUOTED_VALUE_HINT)).toBeLessThan(reason.indexOf(out));
    }
  });
  it("M63zzc-AC2: another line, or a quoted value not from an approved step, yields no hint and the plain text", () => {
    const other = "features/steps/a.steps.ts(4,1): error TS2345";
    expect(quotedValueCheckHint(other, [tsFile], approved, "typescript")).toBeNull();
    expect(stepFileChecksReason("lint", other, [tsFile], approved, "typescript")).toBe(`The step definitions failed the project's lint after the automatic fixes.\n${other}`);
    expect(quotedValueCheckHint("features/steps/a.steps.ts(3,6): error", [tsFile], ['the title is "Hello"'], "typescript")).toBeNull();
  });
  it("M63zzc-AC2: Python names a decorator line", () => {
    const py = { path: "features/steps/a_steps.py", text: 'from behave import then\n\n\n@then(\'index.html references "/src/main.tsx"\')\ndef f(context): pass\n' };
    const out = "features/steps/a_steps.py:4:1: E999 error";
    const hint = quotedValueCheckHint(out, [py], approved, "python");
    expect(hint).toContain(QUOTED_VALUE_HINT);
    expect(hint).toContain("@then('index.html references \"{src}\"')");
    expect(quotedValueCheckHint("features/steps/a_steps.py:5:1: E999", [py], approved, "python")).toBeNull();
  });

  const check = (steps: Array<{ keyword: string; text: string; kind?: string }>, language: "typescript" | "python", texts: string[]) =>
    unmatchedNewSteps(jobWith(steps), language, "/nonexistent", new Set(), texts);
  it("M63zzc-AC3: TypeScript - a line that fits once its quotes are removed is in droppedQuotes and the message holds the hint", () => {
    const r = check([{ keyword: "Then", text: 'the title is "Hello World"' }], "typescript", ['Then("the title is Hello World", () => {});\n']);
    expect(r.unmatched).toEqual(['Then the title is "Hello World"']);
    expect(r.droppedQuotes).toEqual(['Then the title is "Hello World"']);
    expect(unmatchedStepsReason(r)).toContain(DROPPED_QUOTES_HINT);
  });
  it("M63zzc-AC3: TypeScript - a line unmatched for another reason is not, and the message lacks the hint", () => {
    const r = check([{ keyword: "Then", text: 'the title is "Hello World"' }], "typescript", ['Then("the heading is Hello World", () => {});\n']);
    expect(r.unmatched).toHaveLength(1);
    expect(r.droppedQuotes).toEqual([]);
    expect(unmatchedStepsReason(r)).not.toContain(DROPPED_QUOTES_HINT);
  });
  it("M63zzc-AC3: Python - dropped quotes are found by keyword", () => {
    const steps = [{ keyword: "Then", text: 'the title is "Hello World"', kind: "then" }];
    const r = check(steps, "python", ['@then("the title is Hello World")\ndef f(c): pass\n']);
    expect(r.droppedQuotes).toEqual(['Then the title is "Hello World"']);
    expect(check(steps, "python", ['@then("the heading is Hello World")\ndef f(c): pass\n']).droppedQuotes).toEqual([]);
  });
});

describe("step outlines (M63zze, FR151)", () => {
  type S = { keyword: string; text: string; kind?: string; new?: boolean };
  const jobWith = (steps: S[]) =>
    ({ approved_scenarios: { feature: "Feature: F\n", plain_text: { steps: steps.map((s) => ({ new: true, ...s })) } } }) as any;
  const request = (job: any, language: "typescript" | "python", previous: string | null = null) =>
    stepDefinitionsRequest(job, language, "/nonexistent", "features/f.feature", previous, { model: "m", numCtx: 1 }, new Set(), previous === null ? null : "reply").messages[1].content;
  const job = jobWith([
    { keyword: "Then", text: "the page loads" },
    { keyword: "And", text: 'index.html references "/src/main.tsx"' },
  ]);

  it("M63zze-AC3: a new And step after a Then is listed with the Then keyword", () => {
    const text = request(job, "typescript");
    expect(text).toContain('- [new] Then index.html references "/src/main.tsx"');
    expect(text).not.toContain("[new] And");
  });
  it("M63zze-AC3: a But step after a Given is listed as Given", () => {
    const text = request(jobWith([{ keyword: "Given", text: "a page" }, { keyword: "But", text: "no title" }]), "typescript");
    expect(text).toContain("- [new] Given no title");
  });
  it("M63zze-AC3: a defined step keeps its written keyword", () => {
    const text = request(jobWith([{ keyword: "Then", text: "the page loads" }, { keyword: "And", text: "the page is fast", new: false }]), "typescript");
    expect(text).toContain("- [already defined - do not define again] And the page is fast");
  });

  it("M63zze-AC2: the TypeScript request holds the intro and the exact outline, identical on every attempt", () => {
    const text = request(job, "typescript");
    expect(text).toContain(STEP_OUTLINES_INTRO);
    expect(text).toContain('Then("index.html references {string}", (value1: string) => {\n});');
    expect(request(job, "typescript", "some failure")).toBe(text);
  });
  it("M63zze-AC2: the Python request has no outline block", () => {
    expect(request(job, "python")).not.toContain(STEP_OUTLINES_INTRO);
  });
  it("M63zze-AC2: a job whose steps are all defined has no outline block", () => {
    const done = jobWith([{ keyword: "Then", text: "the page loads", new: false }]);
    expect(request(done, "typescript")).not.toContain(STEP_OUTLINES_INTRO);
  });

  it("M63zze-AC4: unmatchedNewSteps returns the outline line and the message shows it", () => {
    const steps = [{ keyword: "Then", text: "the page loads", new: false }, { keyword: "And", text: 'the title is "Hello"' }];
    const r = unmatchedNewSteps(jobWith(steps), "typescript", "/nonexistent", new Set(), ['Then("the heading is Hello", () => {});\n']);
    expect(r.unmatched).toEqual(['Then the title is "Hello"']);
    expect(r.outlines).toEqual(['Then("the title is {string}", (value1: string) => {']);
    const reason = unmatchedStepsReason(r);
    expect(reason).toContain('Unmatched feature steps:\n- Then the title is "Hello"');
    expect(reason).toContain('- Then("the title is {string}", (value1: string) => {');
  });
  it("M63zze-AC4: Python returns no outlines", () => {
    const steps = [{ keyword: "Then", text: "the page loads", kind: "then" }];
    const r = unmatchedNewSteps(jobWith(steps), "python", "/nonexistent", new Set(), ['@then("the heading")\ndef f(c): pass\n']);
    expect(r.unmatched).toHaveLength(1);
    expect(r.outlines).toEqual([]);
  });
});

describe("step-file skeleton repairs (M63zzf, FR152)", () => {
  const ps = (keyword: string, text: string, isNew: boolean): PlainStep => ({ keyword, text, new: isNew });
  const notNew = (s: PlainStep) => !s.new;
  const ts = (content: string, path = "features/steps/x.steps.ts") => [{ path, content }];
  const WHEN_TEXT = 'I read the files index.html, vite.config.ts, and "src/main.tsx"';
  const readSteps = [ps("Given", 'the name "Ann"', false), ps("When", WHEN_TEXT, true), ps("Then", 'the greeting shouts "HELLO, ANN!"', true)];
  const HEAD_WT = 'import assert from "node:assert/strict";\nimport { Then, When } from "@cucumber/cucumber";\n';
  const THEN = 'Then("the greeting shouts {string}", (expected: string) => {\n  assert.equal("nothing yet", expected);\n});\n';

  it("M63zzf-AC2 corrects copied quotes (escaped) and fills the typed parameters", () => {
    const input = `${HEAD_WT}When("I read the files index.html, vite.config.ts, and \\"src/main.tsx\\"", () => {});\n${THEN}`;
    const r = repairStepFileSkeletons(ts(input), readSteps, notNew);
    expect(r.files[0].content).toBe(`${HEAD_WT}When("I read the files index.html, vite.config.ts, and {string}", (value1: string) => {});\n${THEN}`);
    expect(r.repairs.map((x) => x.kind)).toEqual(["copied_quotes", "parameters"]);
    expect(r.repairs[0]).toEqual({ file: "features/steps/x.steps.ts", step: WHEN_TEXT, kind: "copied_quotes" });
  });

  it("M63zzf-AC2 corrects copied quotes in single-quoted and template literals", () => {
    const steps = [ps("When", 'I read the file "a.ts"', true)];
    const single = repairStepFileSkeletons(ts(`import { When } from "@cucumber/cucumber";\nWhen('I read the file "a.ts"', function () {});\n`), steps, notNew);
    expect(single.files[0].content).toContain('When("I read the file {string}", function (value1: string) {});');
    const tpl = repairStepFileSkeletons(ts("import { When } from \"@cucumber/cucumber\";\nWhen(`I read the file \"a.ts\"`, async () => {});\n"), steps, notNew);
    expect(tpl.files[0].content).toContain('When("I read the file {string}", async (value1: string) => {});');
  });

  it("M63zzf-AC2 corrects two calls that each copy quotes", () => {
    const steps = [ps("Given", 'the name "Ann"', false), ps("When", 'I read the file "src/a/one.ts"', true), ps("Then", 'the file "src/b/two.ts" is shown', true)];
    const input = `${HEAD_WT}When("I read the file \\"src/a/one.ts\\"", () => {});\nThen("the file \\"src/b/two.ts\\" is shown", () => {\n  assert.ok(true);\n});\n`;
    const r = repairStepFileSkeletons(ts(input), steps, notNew);
    expect(r.files[0].content).toBe(`${HEAD_WT}When("I read the file {string}", (value1: string) => {});\nThen("the file {string} is shown", (value1: string) => {\n  assert.ok(true);\n});\n`);
    expect(r.repairs.map((x) => x.kind)).toEqual(["copied_quotes", "parameters", "copied_quotes", "parameters"]);
  });

  it("M63zzf-AC2 corrects dropped quotes", () => {
    const steps = [ps("When", 'I read the file "src/a/one.ts"', true)];
    const r = repairStepFileSkeletons(ts('import { When } from "@cucumber/cucumber";\nWhen("I read the file src/a/one.ts", () => {});\n'), steps, notNew);
    expect(r.files[0].content).toBe('import { When } from "@cucumber/cucumber";\nWhen("I read the file {string}", (value1: string) => {});\n');
    expect(r.repairs.map((x) => x.kind)).toEqual(["dropped_quotes", "parameters"]);
  });

  it("M63zzf-AC2 corrects an unescaped outline expression", () => {
    const steps = [ps("Then", "the page has a (main) area / footer", true)];
    const input = 'import { Then } from "@cucumber/cucumber";\nThen("the page has a (main) area / footer", () => {});\n';
    const r = repairStepFileSkeletons(ts(input), steps, notNew);
    expect(r.files[0].content).toBe('import { Then } from "@cucumber/cucumber";\nThen("the page has a \\\\(main) area \\\\/ footer", () => {});\n');
    expect(r.repairs).toEqual([{ file: "features/steps/x.steps.ts", step: "the page has a (main) area / footer", kind: "unescaped" }]);
  });

  it("M63zzf-AC2 leaves non-fitting parameters as written", () => {
    const steps = [ps("When", 'I read the file "a.ts"', true)];
    const input = 'import { When } from "@cucumber/cucumber";\nWhen("I read the file \\"a.ts\\"", (a: string, b: string) => {});\n';
    const r = repairStepFileSkeletons(ts(input), steps, notNew);
    expect(r.files[0].content).toBe('import { When } from "@cucumber/cucumber";\nWhen("I read the file {string}", (a: string, b: string) => {});\n');
    expect(r.repairs.map((x) => x.kind)).toEqual(["copied_quotes"]);
  });

  it("M63zzf-AC2 leaves a literal matching no outline byte for byte", () => {
    const input = 'import { When } from "@cucumber/cucumber";\nWhen("something unrelated", () => {});\n';
    const r = repairStepFileSkeletons(ts(input), readSteps, notNew);
    expect(r.files[0].content).toBe(input);
    expect(r.repairs).toEqual([]);
  });

  it("M63zzf-AC1 rewrites And to the keyword of the step it defines and fixes the import", () => {
    const steps = [ps("Given", 'the name "Ann"', false), ps("Then", "the page loads", true), ps("And", 'index.html references "/src/main.tsx"', true)];
    const input = 'import { And, Then } from "@cucumber/cucumber";\nThen("the page loads", () => {\n  assert.ok(true);\n});\nAnd("index.html references {string}", (p: string) => {\n  assert.ok(p);\n});\n';
    const r = repairStepFileSkeletons(ts(input), steps, notNew);
    expect(r.files[0].content).toBe('import { Then } from "@cucumber/cucumber";\nThen("the page loads", () => {\n  assert.ok(true);\n});\nThen("index.html references {string}", (p: string) => {\n  assert.ok(p);\n});\n');
    expect(r.repairs).toEqual([{ file: "features/steps/x.steps.ts", step: 'index.html references "/src/main.tsx"', kind: "and_but_keyword" }]);
  });

  it("M63zzf-AC1 uses the nearest earlier keyword for an unmatched But and adds it to the import", () => {
    const input = 'import { But, Given } from "@cucumber/cucumber";\nGiven("a", () => {});\nWhen("b", () => {});\nBut("c", () => {});\n';
    const r = repairStepFileSkeletons(ts(input), [], notNew);
    expect(r.files[0].content).toBe('import { Given, When } from "@cucumber/cucumber";\nGiven("a", () => {});\nWhen("b", () => {});\nWhen("c", () => {});\n');
    expect(r.repairs).toEqual([{ file: "features/steps/x.steps.ts", step: "c", kind: "and_but_keyword" }]);
  });

  it("M63zzf-AC1 falls back to Given when And is the first call", () => {
    const input = "import { And } from '@cucumber/cucumber';\nAnd('x', () => {});\n";
    const r = repairStepFileSkeletons(ts(input), [], notNew);
    expect(r.files[0].content).toBe("import { Given } from '@cucumber/cucumber';\nGiven('x', () => {});\n");
  });

  it("M63zzf-AC1 returns a correct file byte for byte and leaves non-.ts files alone", () => {
    const input = `${HEAD_WT}When("I read the files index.html, vite.config.ts, and {string}", (value1: string) => {});\n${THEN}`;
    const r = repairStepFileSkeletons(ts(input), readSteps, notNew);
    expect(r.files[0].content).toBe(input);
    expect(r.repairs).toEqual([]);
    const py = 'And("x")\nWhen("I read the file \\"a\\"")\n';
    const other = repairStepFileSkeletons([{ path: "steps/a.py", content: py, extra: 1 }], readSteps, notNew);
    expect(other.files[0]).toEqual({ path: "steps/a.py", content: py, extra: 1 });
    expect(other.repairs).toEqual([]);
  });
});
