import { describe, it, expect } from "bun:test";
import { importedPackages } from "./importedPackages";

/** M63zzzzzr-T2 (FR234 (2)): the package names a source file imports, for the package-list guard before a task commit. */
describe("importedPackages (FR234 (2))", () => {
  it("collects import-from, side-effect, export-from, dynamic import and require specifiers", () => {
    const source = [
      'import React from "react";',
      "import { render, screen } from '@testing-library/react';",
      'import type { Options } from "left-pad";',
      'import "zod";',
      'export { thing } from "lodash";',
      'export * from "ramda";',
      'const later = await import("chalk");',
      'const old = require("express");',
      "import {\n  a,\n  b,\n} from \"multi-line\";",
    ].join("\n");
    expect(importedPackages(source)).toEqual(["@testing-library/react", "chalk", "express", "left-pad", "lodash", "multi-line", "ramda", "react", "zod"]);
  });

  it("reduces sub-paths to the package name", () => {
    const source = 'import x from "@scope/name/sub/path";\nimport y from "lodash/fp";\nimport "@testing-library/jest-dom/vitest";\n';
    expect(importedPackages(source)).toEqual(["@scope/name", "@testing-library/jest-dom", "lodash"]);
  });

  it("skips relative, absolute, node:, bun:, bun itself and Node built-ins with their sub-paths", () => {
    const source = [
      'import { greet } from "./greet.ts";',
      'import up from "../up";',
      'import abs from "/abs/path";',
      'import { readFileSync } from "node:fs";',
      'import { expect, test } from "bun:test";',
      'import { $ } from "bun";',
      'import { join } from "path";',
      'import { readFile } from "fs/promises";',
      'import assert from "assert/strict";',
      'const os = require("os");',
      'import inner from "#internal";',
    ].join("\n");
    expect(importedPackages(source)).toEqual([]);
  });

  it("ignores imports inside line and block comments but not inside code after them", () => {
    const source = [
      '// import gone from "commented-out";',
      '/* import alsoGone from "block-comment";\n   require("still-gone"); */',
      'import kept from "kept"; // trailing "note"',
      'const s = "a // not a comment"; import other from "other";',
    ].join("\n");
    expect(importedPackages(source)).toEqual(["kept", "other"]);
  });

  it("returns each package once", () => {
    expect(importedPackages('import a from "react";\nimport { b } from "react";\nimport c from "react/jsx-runtime";\n')).toEqual(["react"]);
  });
});
