import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { collectImportedFiles } from "./stepReview";

const base = mkdtempSync(join(tmpdir(), "step-review-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));
const put = (root: string, rel: string, text: string) => {
  mkdirSync(join(root, rel, ".."), { recursive: true });
  writeFileSync(join(root, rel), text);
};

describe("M51q: collectImportedFiles", () => {
  it("TypeScript: a relative import resolves inside the project; packages and files outside are skipped; each file once", () => {
    const root = join(base, "ts");
    put(root, "src/helper.ts", "export const helper = 1;\n");
    put(root, "src/util/index.ts", "export const util = 2;\n");
    put(base, "outside.ts", "export const outside = 3;\n");
    const step = [
      'import { Then } from "@cucumber/cucumber";',
      'import assert from "node:assert/strict";',
      'import { helper } from "../../src/helper.js";',
      'import { helper as again } from "../../src/helper";',
      'import { util } from "../../src/util";',
      'import { outside } from "../../../outside";',
      'const m = require("../../src/missing");',
    ].join("\n");
    const files = collectImportedFiles(root, "typescript", [{ path: "features/steps/a.steps.ts", content: step }]);
    expect(files.map((f) => f.path).sort()).toEqual(["src/helper.ts", "src/util/index.ts"]);
    expect(files.find((f) => f.path === "src/helper.ts")?.content).toContain("export const helper");
  });

  it("Python: modules that resolve to a file in the project are included; packages are skipped", () => {
    const root = join(base, "py");
    put(root, "greeter.py", "def greet():\n    return 'hi'\n");
    put(root, "pkg/__init__.py", "VALUE = 1\n");
    put(root, "pkg/tools.py", "TOOL = 2\n");
    put(root, "features/steps/local.py", "LOCAL = 3\n");
    const step = [
      "from behave import then",
      "from typing import Any",
      "import greeter",
      "from pkg import tools",
      "from .local import LOCAL",
    ].join("\n");
    const files = collectImportedFiles(root, "python", [{ path: "features/steps/a_steps.py", content: step }]);
    expect(files.map((f) => f.path).sort()).toEqual(["features/steps/local.py", "greeter.py", "pkg/__init__.py", "pkg/tools.py"].sort());
  });

  it("a long file is clipped with a visible marker", () => {
    const root = join(base, "long");
    put(root, "src/big.ts", "x".repeat(500));
    const files = collectImportedFiles(root, "typescript", [{ path: "features/steps/a.steps.ts", content: 'import "../../src/big";' }], 100);
    expect(files).toHaveLength(1);
    expect(files[0].content.startsWith("x".repeat(100))).toBe(true);
    expect(files[0].content).toContain("[clipped: 400 more characters]");
  });
});
