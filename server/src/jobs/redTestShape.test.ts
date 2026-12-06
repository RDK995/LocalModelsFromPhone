import { describe, it, expect } from "bun:test";
import {
  onlyFixedValueChecks,
  taskCodeFiles,
  testUsesTaskFiles,
} from "./redTestShape";
import {
  fixedValuesReason,
  usesNoTaskFileReason,
} from "./redRules";
import { outOfTaskPaths, splitOutOfTaskPaths } from "./redTestShape";
import { outOfTaskDecision, outOfTaskReason } from "./redRules";
import { alwaysThrowingTests, hasNoChecks } from "./redTestShape";
import { alwaysThrowsReason, noChecksReason } from "./redRules";
import { createHash } from "crypto";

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

// Run 2026-11-09T19-44-39-431Z-rbu9pd, job 30a7f91b, task 3: the red test src/main.test.tsx, copied verbatim (FR183).
// Its only check is an unconditional throw, so the red gate must turn it down. Source: .harness/tasks/M63zzzm-rbu9pd-main.test.tsx.txt.
const RBU9PD_MAIN_TEST = String.raw`import { describe, it } from "bun:test";
import { expect } from "bun:test";

// This test verifies that src/main.tsx exists and references App.
// Since main.tsx does not exist yet, this test should fail with a module resolution error.
describe("src/main.tsx", () => {
  it("should import the App component and render it into #root", async () => {
    const mod = await import("./main");
    // If we reach here, main.tsx exists. We expect it to not exist yet for this red stage.
    throw new Error("src/main.tsx should not exist yet in the red stage");
  });
});
`;

const RBU9PD_THROW = 'throw new Error("src/main.tsx should not exist yet in the red stage");';
const RBU9PD_EXPECT = 'expect(await import("./main")).toBeDefined();';

describe("hasNoChecks (FR183 (1), AC182(a))", () => {
  it("is true for the rbu9pd red test, whose only throw is unconditional", () => {
    expect(hasNoChecks(RBU9PD_MAIN_TEST)).toBe(true);
  });

  it("is false when the rbu9pd test body has an expect call in place of the throw", () => {
    expect(hasNoChecks(RBU9PD_MAIN_TEST.replace(RBU9PD_THROW, RBU9PD_EXPECT))).toBe(false);
  });

  it("is true when expect is only imported", () => {
    expect(hasNoChecks(`import { expect } from "bun:test";\n`)).toBe(true);
  });

  it("is true when expect, assert, matchers and throw appear only in comments and string literals", () => {
    const source = `import { describe, it } from "bun:test";
// expect(x).toBe(1) and assert(ok) and throw new Error("no")
/* expect(1).toBe(2); assert.equal(a, b); */
it("expect(x).toBe(1)", () => { const s = "throw new Error()"; const t = 'assert(ok)'; const u = "x.toEqual(1)"; });
`;
    expect(hasNoChecks(source)).toBe(true);
  });

  it("is false for an expect call with an expression argument", () => {
    expect(hasNoChecks(`expect(1 + f()).toBe(2);`)).toBe(false);
  });

  it("is false for assert(ok)", () => {
    expect(hasNoChecks(`assert(ok);`)).toBe(false);
  });

  it("is false for assert.equal(a, b)", () => {
    expect(hasNoChecks(`assert.equal(a, b);`)).toBe(false);
  });

  it("is false for expectTypeOf(x)", () => {
    expect(hasNoChecks(`expectTypeOf(x);`)).toBe(false);
  });

  it("is false for a matcher alone, such as p.rejects or x.toStrictEqual(y)", () => {
    expect(hasNoChecks(`const q = p.rejects;`)).toBe(false);
    expect(hasNoChecks(`x.toStrictEqual(y);`)).toBe(false);
  });

  it("is false for a throw inside an if block", () => {
    expect(hasNoChecks(`if (f() !== 2) { throw new Error("bad"); }`)).toBe(false);
  });

  it("is false for a braceless if throw", () => {
    expect(hasNoChecks(`if (!ok) throw new Error("bad");`)).toBe(false);
  });

  it("is false for a throw inside an else block", () => {
    expect(hasNoChecks(`if (a) { g(); } else { throw new Error("bad"); }`)).toBe(false);
  });

  it("is false for a throw inside a catch block", () => {
    expect(hasNoChecks(`try { g(); } catch (e) { throw e; }`)).toBe(false);
  });

  it("is true for obj.expect(1) only", () => {
    expect(hasNoChecks(`obj.expect(1);`)).toBe(true);
  });

  it("is true for a top-level unconditional throw only", () => {
    expect(hasNoChecks(`it("x", () => { throw new Error("x"); });`)).toBe(true);
  });
});

describe("alwaysThrowingTests (FR183 (2), AC182(b))", () => {
  it("names the rbu9pd test, whose body throws at top level", () => {
    expect(alwaysThrowingTests(RBU9PD_MAIN_TEST)).toEqual(["should import the App component and render it into #root"]);
  });

  it("names nothing once the rbu9pd throw is replaced by an expect call", () => {
    expect(alwaysThrowingTests(RBU9PD_MAIN_TEST.replace(RBU9PD_THROW, RBU9PD_EXPECT))).toEqual([]);
  });

  it("names nothing for a throw inside an if block", () => {
    expect(alwaysThrowingTests(`it("a", () => { if (x) { throw new Error("x"); } });`)).toEqual([]);
  });

  it("names nothing for a braceless if throw", () => {
    expect(alwaysThrowingTests(`it("a", () => { if (x) throw new Error("x"); });`)).toEqual([]);
  });

  it("names nothing for a throw inside a catch block", () => {
    expect(alwaysThrowingTests(`it("a", () => { try { f(); } catch (e) { throw e; } });`)).toEqual([]);
  });

  it("names nothing for a throw inside a try block", () => {
    expect(alwaysThrowingTests(`it("a", () => { try { throw new Error("x"); } catch (e) {} });`)).toEqual([]);
  });

  it("names nothing for a throw inside a for loop", () => {
    expect(alwaysThrowingTests(`it("a", () => { for (const x of xs) { throw new Error("x"); } });`)).toEqual([]);
  });

  it("names nothing for a throw inside a switch case", () => {
    expect(alwaysThrowingTests(`it("a", () => { switch (n) { case 1: throw new Error("x"); } });`)).toEqual([]);
  });

  it("names nothing for a throw inside a nested arrow function", () => {
    expect(alwaysThrowingTests(`it("a", () => { const f = () => { throw new Error("x"); }; });`)).toEqual([]);
  });

  it("names nothing for a throw that appears only in a comment or a string", () => {
    const source = `it("a", () => { // throw new Error("x")\n const s = "throw new Error('x')"; /* throw e; */ });`;
    expect(alwaysThrowingTests(source)).toEqual([]);
  });

  it("names two tests that both throw at top level, in source order, skipping a test that does not throw", () => {
    const source = `it("first", () => { throw new Error("1"); });
it("skipped", () => { expect(1).toBe(1); });
test.only("third", () => { throw new Error("3"); });
`;
    expect(alwaysThrowingTests(source)).toEqual(["first", "third"]);
  });

  it("counts function () {} callbacks, async and single-parameter callbacks", () => {
    const source = `it("f", function () { throw new Error("x"); });
it("g", async function () { throw new Error("x"); });
test("h", (done) => { throw new Error("x"); });
`;
    expect(alwaysThrowingTests(source)).toEqual(["f", "g", "h"]);
  });

  it("names a test that throws twice once", () => {
    expect(alwaysThrowingTests(`it("twice", () => { throw new Error("a"); throw new Error("b"); });`)).toEqual(["twice"]);
  });

  it("does not treat describe, obj.it or fit as test calls", () => {
    const source = `describe("d", () => { throw new Error("x"); });
obj.it("o", () => { throw new Error("x"); });
fit("f", () => { throw new Error("x"); });
`;
    expect(alwaysThrowingTests(source)).toEqual([]);
  });

  it("uses the trimmed raw text of a first argument that is not a string literal", () => {
    expect(alwaysThrowingTests(`const name = "n";\nit(name, () => { throw new Error("x"); });`)).toEqual(["name"]);
  });

  it("is not changed by the source it reads (inputs are not mutated)", () => {
    const source = RBU9PD_MAIN_TEST;
    const copy = `${source}`;
    alwaysThrowingTests(source);
    hasNoChecks(source);
    expect(source).toEqual(copy);
  });
});

describe("noChecksReason and alwaysThrowsReason (FR183 (3), (4))", () => {
  it("gives the exact no-checks reason", () => {
    expect(noChecksReason("src/main.test.tsx")).toBe(
      "Red stage: src/main.test.tsx has no checks, so it can never pass. Check what the task's code does with expect(...).",
    );
  });

  it("gives the exact always-throws reason for one name", () => {
    expect(alwaysThrowsReason("x.test.ts", ["a"])).toBe(
      'Red stage: x.test.ts always throws in "a", so it can never pass. Check what the task\'s code does with expect(...).',
    );
  });

  it("gives the exact always-throws reason for two names, in the order given", () => {
    expect(alwaysThrowsReason("x.test.ts", ["a", "b"])).toBe(
      'Red stage: x.test.ts always throws in "a", "b", so it can never pass. Check what the task\'s code does with expect(...).',
    );
  });

  it("does not mutate the names it is given", () => {
    const names = ["a", "b"];
    const copy = [...names];
    alwaysThrowsReason("x.test.ts", names);
    expect(names).toEqual(copy);
  });
});

describe("RBU9PD_MAIN_TEST fixture (FR183 (1), (2))", () => {
  it("is byte-identical to the verbatim red test (sha256 of the protected test in job 30a7f91b)", () => {
    const hash = createHash("sha256").update(RBU9PD_MAIN_TEST).digest("hex");
    expect(hash).toBe("673afa108165fab717b68c08a270d9f3e012dc1f20843643514855ddf697811c");
  });
});

// Run 2026-11-09T21-48-31-247Z-c0sinu, task 1: the red test src/routes/+page.test.ts for src/routes/+page.svelte (FR185 (2)).
// Its describe title is '+page.svelte', which must not be read as the project-root path +page.svelte.
const C0SINU_PAGE_TEST = String.raw`import { describe, it, expect } from "bun:test";
import { render } from "@testing-library/svelte";
import Page from "./+page.svelte";

describe('+page.svelte', () => {
  test('renders', () => {
    const { container } = render(Page);
    expect(container).toBeDefined();
  });
});
`;
const C0SINU_TASKS = ["src/routes/+page.svelte", "src/routes/+page.test.ts"];

describe("outOfTaskPaths (FR185 (2), AC184(a))", () => {
  it("names nothing for the c0sinu red test, whose describe title is a file name", () => {
    expect(outOfTaskPaths("src/routes/+page.test.ts", C0SINU_PAGE_TEST, C0SINU_TASKS, () => false)).toEqual([]);
  });

  it("names nothing for a describe, it, test title that is a file name, with or without .only/.skip/.todo/.each", () => {
    const source = `describe('+page.svelte', () => {});
describe.only("src/lib/other.ts", () => {});
it.skip('other.ts', () => {});
test.todo("src/lib/more.ts");
test.each(["a"])("src/lib/each.ts", () => {});
`;
    expect(outOfTaskPaths("src/routes/+page.test.ts", source, C0SINU_TASKS, () => false)).toEqual([]);
  });

  it("still flags a missing non-task file with a slash read by readFileSync", () => {
    const source = `import { readFileSync } from "fs";\nreadFileSync('src/lib/other.ts');\n`;
    expect(outOfTaskPaths("src/routes/+page.test.ts", source, C0SINU_TASKS, () => false)).toEqual(["src/lib/other.ts"]);
  });

  it("still flags a bare missing non-task file read by a root-level test", () => {
    const source = `readFileSync('vite.config.ts');\n`;
    expect(outOfTaskPaths("app.test.ts", source, ["app.ts", "app.test.ts"], () => false)).toEqual(["vite.config.ts"]);
  });

  it("does not flag a bare name whose base name equals a task file's base name", () => {
    const source = `readFileSync('+page.svelte');\n`;
    expect(outOfTaskPaths("src/routes/+page.test.ts", source, C0SINU_TASKS, () => false)).toEqual([]);
  });

  it("does not flag a bare name that resolves next to the test file to an existing file", () => {
    const source = `readFileSync('helper.ts');\n`;
    const exists = (path: string) => path === "src/routes/helper.ts";
    expect(outOfTaskPaths("src/routes/+page.test.ts", source, C0SINU_TASKS, exists)).toEqual([]);
  });

  it("still flags a slash literal whose base name is a task file's base name", () => {
    const source = `readFileSync('lib/+page.svelte');\n`;
    expect(outOfTaskPaths("src/routes/+page.test.ts", source, C0SINU_TASKS, () => false)).toEqual(["lib/+page.svelte"]);
  });

  it("still flags a file-like literal that is not a test title or a specifier", () => {
    const source = `const text = foo("vite.config.ts");\n`;
    expect(outOfTaskPaths("app.test.ts", source, ["app.ts"], () => false)).toEqual(["vite.config.ts"]);
  });

  it("does not mutate a frozen taskFiles array", () => {
    const taskFiles = Object.freeze([...C0SINU_TASKS]);
    expect(outOfTaskPaths("src/routes/+page.test.ts", C0SINU_PAGE_TEST, taskFiles, () => false)).toEqual([]);
    expect(taskFiles).toEqual(C0SINU_TASKS);
  });
});

describe("splitOutOfTaskPaths (FR185 (3))", () => {
  it("drops a task path, with or without ./, and keeps the others in order", () => {
    const paths = ["src/a.ts", "./src/b.ts", "src/other.ts", "lib/z.ts"];
    const r = splitOutOfTaskPaths(paths, ["./src/a.ts", "src/b.ts"]);
    expect(r.dropped).toEqual(["src/a.ts", "./src/b.ts"]);
    expect(r.kept).toEqual(["src/other.ts", "lib/z.ts"]);
  });

  it("keeps everything when no path is a task file", () => {
    const r = splitOutOfTaskPaths(["x.ts", "y.ts"], ["src/a.ts"]);
    expect(r).toEqual({ kept: ["x.ts", "y.ts"], dropped: [] });
  });

  it("does not mutate its inputs", () => {
    const paths = ["src/a.ts", "x.ts"];
    const files = ["./src/a.ts"];
    splitOutOfTaskPaths(paths, files);
    expect(paths).toEqual(["src/a.ts", "x.ts"]);
    expect(files).toEqual(["./src/a.ts"]);
  });
});

describe("outOfTaskDecision (FR185 (3), AC184 (b))", () => {
  const TEST = "src/routes/+page.test.ts";
  const TASKS = ["src/routes/+page.svelte", "./src/lib/count.ts", TEST];
  // The "reads ..., which" part of the rejection: the paths the worker is told are out of task.
  const named = (reason: string): string => reason.slice(reason.indexOf(" reads ") + 7, reason.indexOf(", which this task may not create"));

  it("a mixed list is turned down naming only the non-task path, never a task file (with or without ./)", () => {
    const r = outOfTaskDecision(TEST, ["./src/routes/+page.svelte", "src/other.ts", "src/lib/count.ts"], TASKS);
    expect(r.reason).not.toBeNull();
    expect(named(r.reason!)).toBe("src/other.ts");
    expect(r.reason!).toContain("reads src/other.ts, which this task may not create");
    expect(r.dropped).toEqual(["./src/routes/+page.svelte", "src/lib/count.ts"]);
  });

  it("names the owner task of a kept path, as outOfTaskReason does", () => {
    const owners = new Map([["src/other.ts", 3]]);
    const r = outOfTaskDecision(TEST, ["src/other.ts", "src/lib/count.ts"], TASKS, owners);
    expect(r.reason).toBe(outOfTaskReason(TEST, ["src/other.ts"], TASKS, owners));
  });

  it("an all-task list is not turned down and every path is dropped", () => {
    const r = outOfTaskDecision(TEST, ["src/routes/+page.svelte", "./src/lib/count.ts"], TASKS);
    expect(r).toEqual({ reason: null, dropped: ["src/routes/+page.svelte", "./src/lib/count.ts"] });
  });

  it("an empty list is not turned down and drops nothing", () => {
    expect(outOfTaskDecision(TEST, [], TASKS)).toEqual({ reason: null, dropped: [] });
  });

  it("does not mutate its inputs", () => {
    const flagged = ["src/lib/count.ts", "x.ts"];
    const tasks = [...TASKS];
    const owners = new Map([["x.ts", 2]]);
    outOfTaskDecision(TEST, flagged, tasks, owners);
    expect(flagged).toEqual(["src/lib/count.ts", "x.ts"]);
    expect(tasks).toEqual(TASKS);
    expect([...owners]).toEqual([["x.ts", 2]]);
  });
});
