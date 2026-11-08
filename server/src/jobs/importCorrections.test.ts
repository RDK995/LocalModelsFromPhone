import { describe, expect, it } from "bun:test";
import { correctStepFileImports, correctStepFileWorldValues } from "./importCorrections";

const ts = (content: string, path = "features/steps/x.steps.ts") => [{ path, content }];
const CUKE_NAMES = (...names: string[]) => `import { ${names.join(", ")} } from "@cucumber/cucumber";`;

describe("step-file import corrections (M63zzh, FR154)", () => {
  it("M63zzh-AC1 turns a bare assert named import into the default import", () => {
    const input = 'import { assert } from "node:assert/strict";\nconst x = 1;\n';
    const r = correctStepFileImports(ts(input));
    expect(r.files[0].content).toBe('import assert from "node:assert/strict";\nconst x = 1;\n');
    expect(r.corrections.map((c) => [c.kind, c.file])).toEqual([["assert_default_import", "features/steps/x.steps.ts"]]);
    expect(r.corrections[0].detail).toContain("assert");
  });

  it("M63zzh-AC1 keeps the other names on a second strict import line", () => {
    const input = 'import { assert, fail } from "node:assert/strict";\nconst x = 1;\n';
    const r = correctStepFileImports(ts(input));
    expect(r.files[0].content).toBe('import assert from "node:assert/strict";\nimport { fail } from "node:assert/strict";\nconst x = 1;\n');
  });

  it("M63zzh-AC1 moves assert out of a non-strict list and rewrites the module to node:assert/strict", () => {
    const input = 'import { fail, assert } from "node:assert";\nconst x = 1;\n';
    const r = correctStepFileImports(ts(input));
    expect(r.files[0].content).toBe('import assert from "node:assert/strict";\nimport { fail } from "node:assert/strict";\nconst x = 1;\n');
  });

  it("M63zzh-AC1 accepts single-quoted imports and rewrites them with double quotes", () => {
    const strict = correctStepFileImports(ts("import { assert } from 'node:assert/strict';\n"));
    expect(strict.files[0].content).toBe('import assert from "node:assert/strict";\n');
    const plain = correctStepFileImports(ts("import { assert } from 'node:assert';\n"));
    expect(plain.files[0].content).toBe('import assert from "node:assert/strict";\n');
  });

  it("M63zzh-AC1 leaves an aliased assert entry as written", () => {
    const file = ts('import { assert as a } from "node:assert/strict";\nconst x = 1;\n')[0];
    const r = correctStepFileImports([file]);
    expect(r.files[0]).toBe(file);
    expect(r.corrections).toEqual([]);
  });

  it("M63zzh-AC1 leaves a file that already has a default assert import as written", () => {
    const input = 'import assert from "node:assert/strict";\nimport { assert } from "node:assert";\nconst x = 1;\n';
    const file = ts(input)[0];
    const r = correctStepFileImports([file]);
    expect(r.files[0]).toBe(file);
    expect(r.corrections).toEqual([]);
  });

  it("M63zzh-AC2 adds a missing Given to the end of the existing cucumber import", () => {
    const input = `${CUKE_NAMES("Before", "Then", "When")}\nGiven("...", () => {});\n`;
    const r = correctStepFileImports(ts(input));
    expect(r.files[0].content).toBe(`${CUKE_NAMES("Before", "Then", "When", "Given")}\nGiven("...", () => {});\n`);
    expect(r.corrections.map((c) => c.kind)).toEqual(["cucumber_import_added"]);
    expect(r.corrections[0].detail).toContain("Given");
  });

  it("M63zzh-AC2 prepends a cucumber import when the file has none", () => {
    const input = 'When("x", () => {});\n';
    const r = correctStepFileImports(ts(input));
    expect(r.files[0].content).toBe('import { When } from "@cucumber/cucumber";\nWhen("x", () => {});\n');
    expect(r.corrections.map((c) => c.kind)).toEqual(["cucumber_import_added"]);
    expect(r.corrections[0].detail).toContain("When");
  });

  it("M63zzh-AC2 ignores a member call such as world.Given(", () => {
    const input = 'const x = world.Given("x");\nconst y = myGiven("y");\n';
    const file = ts(input)[0];
    const r = correctStepFileImports([file]);
    expect(r.files[0]).toBe(file);
    expect(r.corrections).toEqual([]);
  });

  it("M63zzh-AC2 adds nothing when Then( is already imported", () => {
    const file = ts(`${CUKE_NAMES("Then")}\nThen("x", () => {});\n`)[0];
    const r = correctStepFileImports([file]);
    expect(r.files[0]).toBe(file);
    expect(r.corrections).toEqual([]);
  });

  it("M63zzh-AC2 ignores a Given( inside a string literal or a comment", () => {
    const input = 'const s = "Given(x)";\nconst t = \'When(y)\';\n// Given(\n/* Then( */\n';
    const file = ts(input)[0];
    const r = correctStepFileImports([file]);
    expect(r.files[0]).toBe(file);
    expect(r.corrections).toEqual([]);
  });

  it("M63zzh-AC3 returns a correct TypeScript step file and a Python file as the same objects", () => {
    const tsInput = `import assert from "node:assert/strict";\n${CUKE_NAMES("Given", "Then")}\nGiven("x", () => {});\nThen("y", () => {\n  assert.ok(true);\n});\n`;
    const tsFile = { path: "features/steps/a.steps.ts", content: tsInput };
    const pyFile = { path: "features/steps/x_steps.py", content: 'from behave import given\n@given("x")\ndef f(c): pass\n' };
    const r = correctStepFileImports([tsFile, pyFile]);
    expect(r.files[0]).toBe(tsFile);
    expect(r.files[1]).toBe(pyFile);
    expect(r.files[1].content).toBe('from behave import given\n@given("x")\ndef f(c): pass\n');
    expect(r.corrections).toEqual([]);
  });

  it("M63zzh-AC3 records both corrections, assert first, for a file needing both", () => {
    const input = 'import { assert } from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\nGiven("x", () => {});\nThen("y", () => {\n  assert.ok(true);\n});\n';
    const path = "features/steps/both.steps.ts";
    const r = correctStepFileImports(ts(input, path));
    expect(r.files[0].content).toBe('import assert from "node:assert/strict";\nimport { Then, Given } from "@cucumber/cucumber";\nGiven("x", () => {});\nThen("y", () => {\n  assert.ok(true);\n});\n');
    expect(r.corrections.map((c) => ({ file: c.file, kind: c.kind }))).toEqual([
      { file: path, kind: "assert_default_import" },
      { file: path, kind: "cucumber_import_added" },
    ]);
    expect(r.corrections[0].detail).toContain("assert");
    expect(r.corrections[1].detail).toContain("Given");
  });
});

describe("world value corrections (M63zzi, FR155 part 3)", () => {
  const F = "features/steps/x.steps.ts";
  it("M63zzi-AC4 rewrites an unset this.projectRoot and this.parameters?.paths?.[0] to process.cwd(), one record each", () => {
    const input = `Given("a", function () {\n  const a = this.projectRoot;\n  const b = this.parameters?.paths?.[0];\n  const c = this.parameters.paths[0];\n});\n`;
    const r = correctStepFileWorldValues(ts(input));
    expect(r.files[0].content).toBe(`Given("a", function () {\n  const a = process.cwd();\n  const b = process.cwd();\n  const c = process.cwd();\n});\n`);
    expect(r.corrections.length).toBe(2);
    expect(r.corrections.every((c) => c.file === F)).toBe(true);
    expect(r.corrections[0].detail).toContain("this.projectRoot");
    expect(r.corrections[1].detail).toContain("this.parameters");
  });
  it("M63zzi-AC4 leaves a file byte for byte when a step, hook or world constructor sets this.projectRoot", () => {
    for (const setter of [
      `Given("s", function () { this.projectRoot = "/x"; });\n`,
      `Before(function () { this.projectRoot = "/x"; });\n`,
      `class W { constructor() { this.projectRoot = "/x"; } }\nsetWorldConstructor(W);\n`,
    ]) {
      const input = `${setter}Then("t", function () { return this.projectRoot; });\n`;
      const files = ts(input);
      const r = correctStepFileWorldValues(files);
      expect(r.files[0]).toBe(files[0]);
      expect(r.corrections).toEqual([]);
    }
  });
  it("M63zzi-AC4 counts a set in the project's existing step files", () => {
    const files = ts(`Then("t", function () { return this.projectRoot; });\n`);
    const r = correctStepFileWorldValues(files, [{ path: "features/steps/old.steps.ts", text: `Before(function () { this.projectRoot = "/x"; });\n` }]);
    expect(r.files[0]).toBe(files[0]);
  });
  it("M63zzi-AC4 leaves a Python file alone", () => {
    const files = [{ path: "features/steps/x.py", content: "x = this.projectRoot\n" }];
    const r = correctStepFileWorldValues(files);
    expect(r.files[0]).toBe(files[0]);
    expect(r.corrections).toEqual([]);
  });
});
