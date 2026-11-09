import { describe, it, expect } from "bun:test";
import {
  fixedValuesReason,
  onlyFixedValueChecks,
  taskCodeFiles,
  testUsesTaskFiles,
  usesNoTaskFileReason,
} from "./redTestShape";
import { outOfTaskPaths, outOfTaskReason } from "./redTestShape";

// faso38 red-stage test (diagnosis.md): it imports the bun:test names from 'expect' and never imports the page.
const FASO38_SOURCE = `import { describe, it } from 'bun:test';
import { expect } from 'expect';
describe('Welcome page', () => { it('displays a Welcome heading', () => { expect(false).toBe(true); }); });
`;

// Attempt-2/3 style: imports the page, but its check compares a value the page has not rendered yet.
const IMPORTS_PAGE_SOURCE = `import { describe, it, expect } from 'bun:test';
import { render } from '@testing-library/svelte';
import Page from './+page.svelte';
describe('Welcome page', () => { it('shows the heading', () => { const { getByText } = render(Page); expect(getByText('Welcome')).toBeTruthy(); }); });
`;

const PAGE_TEST = "src/routes/+page.test.ts";

describe("testUsesTaskFiles (FR181 (1), AC180(a))", () => {
  it("is false for the faso38 fixture, which never imports the task's page", () => {
    expect(testUsesTaskFiles(PAGE_TEST, FASO38_SOURCE, ["src/routes/+page.svelte"])).toBe(false);
  });

  it("is true for an attempt-2/3 style test that imports the page", () => {
    expect(testUsesTaskFiles(PAGE_TEST, IMPORTS_PAGE_SOURCE, ["src/routes/+page.svelte"])).toBe(true);
  });

  it("resolves ../src/greet.ts from tests/greet.test.ts to src/greet.ts", () => {
    const source = `import { greet } from "../src/greet.ts";\n`;
    expect(testUsesTaskFiles("tests/greet.test.ts", source, ["src/greet.ts"])).toBe(true);
  });

  it("resolves ../src/greet (no extension) from tests/greet.test.ts to src/greet.ts", () => {
    const source = `import { greet } from "../src/greet";\n`;
    expect(testUsesTaskFiles("tests/greet.test.ts", source, ["src/greet.ts"])).toBe(true);
  });

  it("resolves ./greet from src/greet.test.ts to src/greet.ts", () => {
    const source = `import { greet } from "./greet";\n`;
    expect(testUsesTaskFiles("src/greet.test.ts", source, ["src/greet.ts"])).toBe(true);
  });

  it("counts require(\"./greet\") and import(\"./greet.ts\")", () => {
    expect(testUsesTaskFiles("src/greet.test.ts", `const g = require("./greet");\n`, ["src/greet.ts"])).toBe(true);
    expect(testUsesTaskFiles("src/greet.test.ts", `const g = await import("./greet.ts");\n`, ["src/greet.ts"])).toBe(true);
  });

  it("counts a string literal equal to the candidate path", () => {
    const source = `const path = "src/greet.ts";\n`;
    expect(testUsesTaskFiles("src/greet.test.ts", source, ["src/greet.ts"])).toBe(true);
  });

  it("ignores a leading ./ on the candidate path", () => {
    const source = `import { greet } from "./greet";\n`;
    expect(testUsesTaskFiles("src/greet.test.ts", source, ["./src/greet.ts"])).toBe(true);
  });

  it("is false when the test imports only an unrelated module", () => {
    const source = `import { other } from "./other";\n`;
    expect(testUsesTaskFiles("src/greet.test.ts", source, ["src/greet.ts"])).toBe(false);
  });

  it("is true when every task file is config-only (no candidates)", () => {
    expect(testUsesTaskFiles("src/greet.test.ts", `import { x } from "./other";\n`, ["package.json"])).toBe(true);
  });

  it("ignores the test file itself and other test files as candidates", () => {
    expect(testUsesTaskFiles("src/greet.test.ts", `describe("x", () => {});\n`, ["src/greet.test.ts"])).toBe(true);
    expect(testUsesTaskFiles("src/greet.test.ts", `describe("x", () => {});\n`, ["tests/other.test.ts"])).toBe(true);
  });

  it("does not mutate its inputs", () => {
    const files = ["src/greet.ts", "package.json"];
    const copy = [...files];
    testUsesTaskFiles("src/greet.test.ts", `import { g } from "./greet";\n`, files);
    expect(files).toEqual(copy);
  });
});

describe("onlyFixedValueChecks (FR181 (2), AC180(b))", () => {
  it("is true for expect(1).toBe(2) alone", () => {
    expect(onlyFixedValueChecks(`expect(1).toBe(2);`)).toBe(true);
  });

  it("is true for expect(false).toBe(true)", () => {
    expect(onlyFixedValueChecks(`expect(false).toBe(true);`)).toBe(true);
  });

  it("accepts null, undefined, negative and decimal numbers, and quoted strings", () => {
    expect(onlyFixedValueChecks(`expect(null).toBe(1);`)).toBe(true);
    expect(onlyFixedValueChecks(`expect(undefined).toBe(1);`)).toBe(true);
    expect(onlyFixedValueChecks(`expect(-2).toBe(1);`)).toBe(true);
    expect(onlyFixedValueChecks(`expect(3.5).toBe(1);`)).toBe(true);
    expect(onlyFixedValueChecks(`expect("a").toBe(1);`)).toBe(true);
    expect(onlyFixedValueChecks(`expect('a').toBe(1);`)).toBe(true);
    expect(onlyFixedValueChecks("expect(`a`).toBe(1);")).toBe(true);
  });

  it("is true for a quoted string containing a close paren", () => {
    expect(onlyFixedValueChecks(`expect(")").toBe(1);`)).toBe(true);
  });

  it("is false when an argument is a call", () => {
    expect(onlyFixedValueChecks(`expect(greet("a")).toBe("A");`)).toBe(false);
  });

  it("is false when an argument is a template literal with an interpolation", () => {
    expect(onlyFixedValueChecks("expect(`a${b}`).toBe(1);")).toBe(false);
  });

  it("is false when an argument is an expression", () => {
    expect(onlyFixedValueChecks(`expect(a + 1).toBe(2);`)).toBe(false);
    expect(onlyFixedValueChecks(`expect((1)).toBe(1);`)).toBe(false);
  });

  it("is false when any one expect call is not literal (mixed checks)", () => {
    expect(onlyFixedValueChecks(`expect(1).toBe(1);\nexpect(greet(2)).toBe(2);`)).toBe(false);
  });

  it("is false when there is no expect call", () => {
    expect(onlyFixedValueChecks(`const x = 1;\n`)).toBe(false);
  });

  it("does not count .expect( or xexpect( as an expect call", () => {
    expect(onlyFixedValueChecks(`obj.expect(1);\nxexpect(2);`)).toBe(false);
    expect(onlyFixedValueChecks(`obj.expect(1);\nexpect(greet(2)).toBe(2);`)).toBe(false);
  });
});

describe("reason builders (FR181 (1))", () => {
  it("gives the exact no-task-file reason with the candidate files joined in input order", () => {
    expect(usesNoTaskFileReason(PAGE_TEST, ["src/routes/+page.svelte", "src/lib/x.ts"])).toBe(
      "Red stage: src/routes/+page.test.ts does not use src/routes/+page.svelte, src/lib/x.ts, so it cannot fail because that code is missing. Import the code under test in the test file.",
    );
  });

  it("gives the exact fixed-values reason", () => {
    expect(fixedValuesReason(PAGE_TEST)).toBe(
      "Red stage: every check in src/routes/+page.test.ts compares fixed values, so it can never pass. Check what the task's code does.",
    );
  });

  it("lists the candidate task files, dropping the test file, config-only files and test files", () => {
    expect(
      taskCodeFiles(PAGE_TEST, ["src/routes/+page.svelte", "package.json", PAGE_TEST, "src/routes/other.test.ts"]),
    ).toEqual(["src/routes/+page.svelte"]);
  });
});

// Run 2026-11-09T18-33-53-308Z-tbjuyo's package.test.ts (job ab1b6ec1, task 1), copied verbatim (FR182).
// It reads vite.config.ts and src/main.tsx, which that task may not create.
const TBJUYO_PACKAGE_TEST = String.raw`import { describe, it, expect } from "bun:test";
import { readFileSync } from "fs";

describe("React dependencies", () => {
  it("should have react in devDependencies", () => {
    const packageJson = JSON.parse(readFileSync("package.json", "utf-8"));
    expect(packageJson.devDependencies).toHaveProperty("react");
  });

  it("should have @vitejs/plugin-react in devDependencies", () => {
    const packageJson = JSON.parse(readFileSync("package.json", "utf-8"));
    expect(packageJson.devDependencies).toHaveProperty("@vitejs/plugin-react");
  });

  it("should have react-dom in devDependencies", () => {
    const packageJson = JSON.parse(readFileSync("package.json", "utf-8"));
    expect(packageJson.devDependencies).toHaveProperty("react-dom");
  });
});

describe("Entry point files", () => {
  it("should have index.html", () => {
    const html = readFileSync("index.html", "utf-8");
    expect(html.length).toBeGreaterThan(0);
    expect(html).toContain("<div id=\"root\"></div>");
  });

  it("should have vite.config.ts", () => {
    const config = readFileSync("vite.config.ts", "utf-8");
    expect(config.length).toBeGreaterThan(0);
    expect(config).toContain("react()");
  });

  it("should have src/main.tsx", () => {
    const main = readFileSync("src/main.tsx", "utf-8");
    expect(main.length).toBeGreaterThan(0);
    expect(main).toContain("ReactDOM.createRoot");
  });
});
`;

describe("outOfTaskPaths (FR182 (1), AC181(a))", () => {
  it("flags the out-of-task files the tbjuyo red test reads, in order of first appearance", () => {
    expect(outOfTaskPaths("package.test.ts", TBJUYO_PACKAGE_TEST, ["package.json", "index.html"], () => false)).toEqual([
      "vite.config.ts",
      "src/main.tsx",
    ]);
  });

  it("returns nothing once the two out-of-task checks are removed from the tbjuyo test", () => {
    const withoutChecks = TBJUYO_PACKAGE_TEST.replace(/  it\("should have vite\.config\.ts"[\s\S]*?\n  \}\);\n/, "").replace(
      /  it\("should have src\/main\.tsx"[\s\S]*?\n  \}\);\n/,
      "",
    );
    expect(withoutChecks).not.toContain("vite.config.ts");
    expect(withoutChecks).not.toContain("src/main.tsx");
    expect(outOfTaskPaths("package.test.ts", withoutChecks, ["package.json", "index.html"], () => false)).toEqual([]);
  });

  it("flags only src/main.tsx when vite.config.ts exists", () => {
    const exists = (path: string) => path === "vite.config.ts";
    expect(outOfTaskPaths("package.test.ts", TBJUYO_PACKAGE_TEST, ["package.json", "index.html"], exists)).toEqual([
      "src/main.tsx",
    ]);
  });

  it("does not flag the task's own files or the test file", () => {
    const source = `readFileSync("package.json");\nreadFileSync("index.html");\nreadFileSync("./package.test.ts");\n`;
    expect(outOfTaskPaths("package.test.ts", source, ["package.json", "index.html"], () => false)).toEqual([]);
  });

  it("does not flag packages, builtins, URLs, HTML, calls or code names", () => {
    const source = String.raw`import React from "react";
import { test } from "bun:test";
import fs from "node:fs";
import { readFile } from "fs";
import plugin from "@vitejs/plugin-react";
const url = "https://example.com/a.js";
const type = "text/html";
const html = "<div id=\"root\"></div>";
const call = "react()";
const name = "ReactDOM.createRoot";
`;
    expect(outOfTaskPaths("package.test.ts", source, ["package.json"], () => false)).toEqual([]);
  });

  it("does not flag an extensionless relative import that resolves to an existing file", () => {
    const source = `import { greet } from "./greet";\n`;
    expect(outOfTaskPaths("src/greet.test.ts", source, [], (p) => p === "src/greet.ts")).toEqual([]);
    expect(outOfTaskPaths("src/greet.test.ts", source, [], (p) => p === "src/greet/index.ts")).toEqual([]);
  });

  it("flags an extensionless relative import as the bare path when nothing exists", () => {
    const source = `import { greet } from "./greet";\n`;
    expect(outOfTaskPaths("src/greet.test.ts", source, ["package.json"], () => false)).toEqual(["src/greet"]);
  });

  it("does not flag an extensionless relative import when its .ts file is a task file", () => {
    const source = `import { greet } from "./greet";\n`;
    expect(outOfTaskPaths("src/greet.test.ts", source, ["src/greet.ts"], () => false)).toEqual([]);
  });

  it("does not flag a .js import specifier whose .ts file is a task file", () => {
    const source = `import x from "../src/a.js";\n`;
    expect(outOfTaskPaths("tests/a.test.ts", source, ["src/a.ts"], () => false)).toEqual([]);
  });

  it("lists a repeated path once, in order of first appearance", () => {
    const source = `import { a } from "./lib/a.ts";\nreadFileSync("src/main.tsx");\nreadFileSync("vite.config.ts");\nreadFileSync("src/main.tsx");\n`;
    expect(outOfTaskPaths("package.test.ts", source, ["package.json"], () => false)).toEqual([
      "lib/a.ts",
      "src/main.tsx",
      "vite.config.ts",
    ]);
  });

  it("does not mutate its inputs", () => {
    const taskFiles = ["package.json", "index.html"];
    const copy = [...taskFiles];
    outOfTaskPaths("package.test.ts", TBJUYO_PACKAGE_TEST, taskFiles, () => false);
    expect(taskFiles).toEqual(copy);
  });
});

describe("outOfTaskReason (FR182 (2))", () => {
  const TASK_FILES = ["package.json", "index.html", "package.test.ts"];

  it("names the paths and their owner tasks", () => {
    const owners = new Map([
      ["vite.config.ts", 2],
      ["src/main.tsx", 3],
    ]);
    expect(outOfTaskReason("package.test.ts", ["vite.config.ts", "src/main.tsx"], TASK_FILES, owners)).toBe(
      "Red stage: package.test.ts reads vite.config.ts, src/main.tsx, which this task may not create (they belong to task 2, task 3). Test only this task's files: package.json, index.html.",
    );
  });

  it("names one owner task when only one path has an owner", () => {
    const owners = new Map([["vite.config.ts", 2]]);
    expect(outOfTaskReason("package.test.ts", ["vite.config.ts", "src/main.tsx"], TASK_FILES, owners)).toBe(
      "Red stage: package.test.ts reads vite.config.ts, src/main.tsx, which this task may not create (they belong to task 2). Test only this task's files: package.json, index.html.",
    );
  });

  it("lists a shared owner task once", () => {
    const owners = new Map([
      ["vite.config.ts", 2],
      ["src/main.tsx", 2],
    ]);
    expect(outOfTaskReason("package.test.ts", ["vite.config.ts", "src/main.tsx"], TASK_FILES, owners)).toBe(
      "Red stage: package.test.ts reads vite.config.ts, src/main.tsx, which this task may not create (they belong to task 2). Test only this task's files: package.json, index.html.",
    );
  });

  it("has no owner bracket without an owners map", () => {
    expect(outOfTaskReason("package.test.ts", ["vite.config.ts", "src/main.tsx"], TASK_FILES)).toBe(
      "Red stage: package.test.ts reads vite.config.ts, src/main.tsx, which this task may not create. Test only this task's files: package.json, index.html.",
    );
  });

  it("has no owner bracket when the owners map names none of the paths", () => {
    const owners = new Map([["other.ts", 4]]);
    expect(outOfTaskReason("package.test.ts", ["vite.config.ts", "src/main.tsx"], TASK_FILES, owners)).toBe(
      "Red stage: package.test.ts reads vite.config.ts, src/main.tsx, which this task may not create. Test only this task's files: package.json, index.html.",
    );
  });

  it("leaves the test file out of the task file list", () => {
    expect(outOfTaskReason("package.test.ts", ["vite.config.ts"], ["package.test.ts", "./package.json"])).toBe(
      "Red stage: package.test.ts reads vite.config.ts, which this task may not create. Test only this task's files: ./package.json.",
    );
  });
});
