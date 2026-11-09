import { describe, it, expect } from "bun:test";
import {
  fixedValuesReason,
  onlyFixedValueChecks,
  taskCodeFiles,
  testUsesTaskFiles,
  usesNoTaskFileReason,
} from "./redTestShape";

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
