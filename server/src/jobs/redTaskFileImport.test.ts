import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { redContentCheck } from "./redContent";
import { usesNoTaskFileReason } from "./redTestShape";

// FR212 (1), (2): an import of the task's own new code file by a wrong path is corrected first, or sent back naming the import.
const none = () => false;
const TEST = "src/index.test.ts";
const TASKS = ["src/index.ts", "package.json"];
const source = (specifier: string): string =>
  `import { countWords } from "${specifier}";\n\ntest("re-exports", () => {\n  expect(countWords).toBeDefined();\n});\n`;
const run = (specifier: string, extra: { packageName?: string; taskFiles?: string[]; exists?: (p: string) => boolean } = {}) =>
  redContentCheck({
    testFile: TEST,
    source: source(specifier),
    taskFiles: extra.taskFiles ?? TASKS,
    exists: extra.exists ?? none,
    packageName: extra.packageName,
  });

describe("task file import corrected first (FR212 (1))", () => {
  it.each(["kit-typescript", "@kit-typescript", "../index"])("rewrites %s to ./index", (specifier) => {
    const result = run(specifier, { packageName: "kit-typescript" });
    expect(result.source).toBe(source("./index"));
    expect(result.importsCorrected).toEqual([{ before: specifier, after: "./index" }]);
    expect(result.reason).toBeNull();
  });

  it("rewrites a deeper relative path to the task file's folder", () => {
    const result = run("./lib/countWords", { taskFiles: ["src/countWords.ts"] });
    expect(result.source).toBe(source("./countWords"));
    expect(result.importsCorrected).toEqual([{ before: "./lib/countWords", after: "./countWords" }]);
  });

  it("rewrites . to ./index without a package name", () => {
    expect(run(".").importsCorrected).toEqual([{ before: ".", after: "./index" }]);
  });

  it("rewrites to the task file even when an existing file exports the name", () => {
    const text = (JSON.parse(readFileSync(new URL("../../fixtures/red-tests/tests/2026-11-12T01-58-38-164Z-twm6jh__aaba10c9__t1-a3.json", import.meta.url), "utf8")) as { text: string }).text;
    const existingFiles = new Map([["src/countWords.ts", "export function countWords(s: string): number { return 0; }\n"]]);
    const result = redContentCheck({
      testFile: TEST,
      source: text,
      taskFiles: TASKS,
      exists: (p) => p === "src/countWords.ts",
      outOfTask: "certain_only",
      existingFiles,
    });
    expect(result.source).toContain('"./index"');
    expect(result.source).not.toContain("./countWords");
    expect(result.importsCorrected).toEqual([{ before: "../index", after: "./index" }]);
    expect(result.reason).toBeNull();
  });
});

describe("no task file rewrite when not certain (FR212 (1))", () => {
  it("does nothing when two task code files share the base name", () => {
    const result = run("../index", { taskFiles: ["src/index.ts", "src/lib/index.ts"], packageName: "kit-typescript" });
    expect(result.importsCorrected).toBeUndefined();
    expect(result.source).toBe(source("../index"));
  });

  it("does nothing when the specifier names an existing file", () => {
    const result = run("../index", { exists: (p) => p === "index.ts" });
    expect(result.importsCorrected).toBeUndefined();
    expect(result.source).toBe(source("../index"));
  });

  it("does nothing for the package name without the package-name input", () => {
    const result = run("kit-typescript");
    expect(result.importsCorrected).toBeUndefined();
    expect(result.source).toBe(source("kit-typescript"));
  });

  it("does nothing for the package name when the one code file is not index", () => {
    const result = run("kit-typescript", { taskFiles: ["src/greet.ts"], packageName: "kit-typescript" });
    expect(result.importsCorrected).toBeUndefined();
  });
});

describe("named send-back (FR212 (2))", () => {
  it("names the import and the right specifier, then the unchanged reason", () => {
    const test = "src/greet.test.ts";
    const text = `import { greet } from "./util";\ntest("greets", () => {\n  expect(greet("a")).toBe("hi a");\n});\n`;
    const result = redContentCheck({ testFile: test, source: text, taskFiles: ["src/greet.ts"], exists: none });
    const suffix = usesNoTaskFileReason(test, ["src/greet.ts"]);
    expect(result.reason).toBe(`Red stage: ${test} imports "./util", which is not src/greet.ts; import it as "./greet". ${suffix}`);
    expect(result.importsCorrected).toBeUndefined();
  });

  it("leaves usesNoTaskFileReason unchanged", () => {
    expect(usesNoTaskFileReason("src/greet.test.ts", ["src/greet.ts"])).toBe(
      "Red stage: src/greet.test.ts does not use src/greet.ts, so it cannot fail because that code is missing. Import the code under test in the test file.",
    );
  });

  it("keeps the plain reason when there is no unresolved import", () => {
    const test = "src/greet.test.ts";
    const text = `test("x", () => {\n  expect(1).toBe(1);\n});\n`;
    const result = redContentCheck({ testFile: test, source: text, taskFiles: ["src/greet.ts"], exists: none });
    expect(result.reason).toBe(usesNoTaskFileReason(test, ["src/greet.ts"]));
  });
});

describe("importsCorrected order and no second rewrite (FR212 (1))", () => {
  const existingFiles = new Map([["src/countWords.ts", "export function countWords(s: string): number { return 0; }\n"]]);

  it("lists the task-file correction before the missing-import correction", () => {
    const text = `import { expect, test } from "bun:test";\nimport { countWords } from "../index";\nimport { countWords as cw } from "./lib/words";\ntest("x", () => { expect(countWords("a")).toBe(cw("a")); });\n`;
    const result = redContentCheck({
      testFile: TEST,
      source: text,
      taskFiles: TASKS,
      exists: () => false,
      existingFiles,
    });
    expect(result.importsCorrected).toEqual([
      { before: "../index", after: "./index" },
      { before: "./lib/words", after: "./countWords" },
    ]);
  });

  it("does not offer the rewritten task-file specifier to correctMissingImports", () => {
    const text = `import { countWords } from "../index";\n\ntest("uses", () => {\n  expect(countWords("a")).toBe(1);\n});\n`;
    const result = redContentCheck({
      testFile: TEST,
      source: text,
      taskFiles: TASKS,
      exists: () => false,
      existingFiles,
    });
    expect(result.importsCorrected).toEqual([{ before: "../index", after: "./index" }]);
    expect(result.source).toContain('from "./index"');
    expect(result.source).not.toContain("./countWords");
  });
});
