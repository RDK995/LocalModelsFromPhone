import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { collectImportedFiles, readPreJobStepFiles } from "./stepReview";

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

describe("M51x: readPreJobStepFiles", () => {
  const git = (cwd: string, ...args: string[]) => {
    const r = Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd });
    return new TextDecoder().decode(r.stdout).trim();
  };

  it("M51x-AC1: a step file changed or added after the base commit is read in its base-commit form or left out; other extensions and folders are left out", () => {
    const root = join(base, "preJob");
    mkdirSync(root, { recursive: true });
    git(root, "init", "-q");
    put(root, "features/steps/a.steps.ts", "ORIGINAL-A\n");
    put(root, "features/steps/sub/b.steps.ts", "ORIGINAL-B\n");
    put(root, "features/steps/notes.md", "not code\n");
    put(root, "features/steps/c_steps.py", "# python\n");
    put(root, "src/other.ts", "not a step file\n");
    git(root, "add", "-A");
    git(root, "commit", "-q", "-m", "base");
    const baseCommit = git(root, "rev-parse", "HEAD");
    put(root, "features/steps/a.steps.ts", "CHANGED-A\n");
    put(root, "features/steps/new.steps.ts", "ADDED\n");
    expect(readPreJobStepFiles(root, "typescript", baseCommit)).toEqual([
      { path: "features/steps/a.steps.ts", content: "ORIGINAL-A\n" },
      { path: "features/steps/sub/b.steps.ts", content: "ORIGINAL-B\n" },
    ]);
    expect(readPreJobStepFiles(root, "python", baseCommit)).toEqual([{ path: "features/steps/c_steps.py", content: "# python\n" }]);
  });

  it("M51x-AC3: no step files at the base commit, or an unknown commit, gives an empty list", () => {
    const root = join(base, "preJobNone");
    mkdirSync(root, { recursive: true });
    git(root, "init", "-q");
    put(root, "README.md", "x\n");
    git(root, "add", "-A");
    git(root, "commit", "-q", "-m", "base");
    expect(readPreJobStepFiles(root, "typescript", git(root, "rev-parse", "HEAD"))).toEqual([]);
    expect(readPreJobStepFiles(root, "typescript", "0".repeat(40))).toEqual([]);
  });
});
