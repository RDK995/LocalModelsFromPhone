import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { JEST_DOM_TYPES_FILE, JEST_DOM_TYPES_SOURCE, needsDomTestPreload, needsJestDomTypes, setJestDomTypes } from "./domTestPreload";

/** FR188 (1), (2), (4) and AC187 (a), (b), (c): the jest-dom matcher types set-up and its detection. */

const base = mkdtempSync(join(tmpdir(), "jest-dom-types-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));
let n = 0;

function worktreeWith(files: Record<string, string> = {}): string {
  const dir = join(base, `w${n++}`);
  mkdirSync(dir, { recursive: true });
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  return dir;
}
const read = (dir: string, name: string) => readFileSync(join(dir, name), "utf-8");
const SERVER_DIR = join(import.meta.dir, "../..");
const TSC = join(SERVER_DIR, "node_modules/typescript/bin/tsc");
const JEST_DOM_RESOLVABLE = (() => {
  try {
    Bun.resolveSync("@testing-library/jest-dom/matchers", SERVER_DIR);
    return true;
  } catch {
    return false;
  }
})();

describe("M63zzzr-AC1: setJestDomTypes", () => {
  it("M63zzzr-AC1: include [\"src\"] is covered: writes src/jest-dom.d.ts and leaves tsconfig.json byte-unchanged", () => {
    const tsconfig = '{\n  "compilerOptions": { "strict": true },\n  "include": ["src"]\n}\n';
    const dir = worktreeWith({ "tsconfig.json": tsconfig });
    expect(setJestDomTypes(dir)).toEqual({ kind: "set", set: ["src/jest-dom.d.ts"] });
    expect(read(dir, JEST_DOM_TYPES_FILE)).toBe(JEST_DOM_TYPES_SOURCE);
    expect(read(dir, "tsconfig.json")).toBe(tsconfig);
  });

  it("M63zzzr-AC1: include [\"src/**/*\"] is covered: writes src/jest-dom.d.ts and leaves tsconfig.json byte-unchanged", () => {
    const tsconfig = '{"include":["src/**/*"]}\n';
    const dir = worktreeWith({ "tsconfig.json": tsconfig });
    expect(setJestDomTypes(dir)).toEqual({ kind: "set", set: ["src/jest-dom.d.ts"] });
    expect(read(dir, JEST_DOM_TYPES_FILE)).toBe(JEST_DOM_TYPES_SOURCE);
    expect(read(dir, "tsconfig.json")).toBe(tsconfig);
  });

  it("M63zzzr-AC1: include [\"app\"] is not covered: appends src/jest-dom.d.ts to include and keeps every other key", () => {
    const compilerOptions = { strict: true, jsx: "react-jsx" };
    const dir = worktreeWith({ "tsconfig.json": JSON.stringify({ compilerOptions, include: ["app"] }, null, 2) + "\n" });
    const result = setJestDomTypes(dir);
    expect(result.kind).toBe("set");
    if (result.kind === "set") expect(result.set).toContain("tsconfig.json");
    const parsed = JSON.parse(read(dir, "tsconfig.json"));
    expect(parsed.include).toEqual(["app", "src/jest-dom.d.ts"]);
    expect(parsed.compilerOptions).toEqual(compilerOptions);
    expect(read(dir, JEST_DOM_TYPES_FILE)).toBe(JEST_DOM_TYPES_SOURCE);
  });

  it("M63zzzr-AC1: a second call after an include change returns unchanged and changes no byte", () => {
    const dir = worktreeWith({ "tsconfig.json": '{"include":["app"]}\n' });
    expect(setJestDomTypes(dir).kind).toBe("set");
    const tsconfig = read(dir, "tsconfig.json");
    const helper = read(dir, JEST_DOM_TYPES_FILE);
    expect(setJestDomTypes(dir)).toEqual({ kind: "unchanged" });
    expect(read(dir, "tsconfig.json")).toBe(tsconfig);
    expect(read(dir, JEST_DOM_TYPES_FILE)).toBe(helper);
  });

  it("M63zzzr-AC1: a tsconfig with no include covers everything: writes the file and leaves tsconfig.json unchanged", () => {
    const tsconfig = '{"compilerOptions":{"strict":true}}\n';
    const dir = worktreeWith({ "tsconfig.json": tsconfig });
    expect(setJestDomTypes(dir)).toEqual({ kind: "set", set: ["src/jest-dom.d.ts"] });
    expect(read(dir, JEST_DOM_TYPES_FILE)).toBe(JEST_DOM_TYPES_SOURCE);
    expect(read(dir, "tsconfig.json")).toBe(tsconfig);
  });

  it("M63zzzr-AC1: a tsconfig with a comment is not plain JSON: not_set, and no file is written", () => {
    const tsconfig = '// x\n{"include":["app"]}\n';
    const dir = worktreeWith({ "tsconfig.json": tsconfig });
    const result = setJestDomTypes(dir);
    expect(result.kind).toBe("not_set");
    if (result.kind === "not_set") expect(result.reason).toContain("plain JSON");
    expect(read(dir, "tsconfig.json")).toBe(tsconfig);
    expect(existsSync(join(dir, JEST_DOM_TYPES_FILE))).toBe(false);
  });

  it("M63zzzr-AC1: a missing tsconfig.json is not_set, and no file is written", () => {
    const dir = worktreeWith();
    const result = setJestDomTypes(dir);
    expect(result).toEqual({ kind: "not_set", reason: "tsconfig.json is missing" });
    expect(existsSync(join(dir, JEST_DOM_TYPES_FILE))).toBe(false);
  });

  it("M63zzzr-AC1: a non-array include is not_set, and no file is written", () => {
    const tsconfig = '{"include":"src"}\n';
    const dir = worktreeWith({ "tsconfig.json": tsconfig });
    const result = setJestDomTypes(dir);
    expect(result.kind).toBe("not_set");
    expect(read(dir, "tsconfig.json")).toBe(tsconfig);
    expect(existsSync(join(dir, JEST_DOM_TYPES_FILE))).toBe(false);
  });

  it("M63zzzr-AC1: an existing src/jest-dom.d.ts with the same content is left alone", () => {
    const dir = worktreeWith({ "tsconfig.json": '{"include":["src"]}\n', [JEST_DOM_TYPES_FILE]: JEST_DOM_TYPES_SOURCE });
    expect(setJestDomTypes(dir)).toEqual({ kind: "unchanged" });
    expect(read(dir, JEST_DOM_TYPES_FILE)).toBe(JEST_DOM_TYPES_SOURCE);
  });

  it("M63zzzr-AC1: an existing src/jest-dom.d.ts with other content is never overwritten and not counted as set", () => {
    const own = "// the project's own matcher types\n";
    const dir = worktreeWith({ "tsconfig.json": '{"include":["src"]}\n', [JEST_DOM_TYPES_FILE]: own });
    expect(setJestDomTypes(dir)).toEqual({ kind: "unchanged" });
    expect(read(dir, JEST_DOM_TYPES_FILE)).toBe(own);
  });
});

describe("M63zzzr-AC1: needsJestDomTypes", () => {
  const trueCases = [
    "import '@testing-library/jest-dom';",
    'import "@testing-library/jest-dom/vitest";',
    'import { toBeInTheDocument } from "@testing-library/jest-dom/matchers";',
    'await import("@testing-library/jest-dom")',
    'require("@testing-library/jest-dom")',
  ];
  for (const source of trueCases) {
    it(`M63zzzr-AC1: true for ${source}`, () => {
      expect(needsJestDomTypes(source)).toBe(true);
    });
  }

  const falseCases = [
    "// import '@testing-library/jest-dom';",
    '/* import "@testing-library/jest-dom" */',
    'const s = "@testing-library/jest-dom";',
    'import { render } from "@testing-library/react";',
    "@testing-library/jest-domx",
    'import x from "@testing-library/jest-domx";',
    "",
  ];
  for (const source of falseCases) {
    it(`M63zzzr-AC1: false for ${JSON.stringify(source)}`, () => {
      expect(needsJestDomTypes(source)).toBe(false);
    });
  }

  it("M63zzzr-AC1: does not change its input", () => {
    const source = 'import "@testing-library/jest-dom";\n';
    const before = source;
    needsJestDomTypes(source);
    expect(source).toBe(before);
  });

  it("M63zzzr-AC1: needsDomTestPreload still matches Testing Library imports and ignores comments after the refactor", () => {
    expect(needsDomTestPreload('import { render } from "@testing-library/react";')).toBe(true);
    expect(needsDomTestPreload('// import { render } from "@testing-library/react";')).toBe(false);
  });
});

describe("M63zzzr-AC2: jest-dom matcher types reach the type checker", () => {
  const TSCONFIG = {
    compilerOptions: {
      strict: true,
      noEmit: true,
      target: "ES2022",
      module: "ESNext",
      moduleResolution: "bundler",
      jsx: "react-jsx",
      lib: ["ES2022", "DOM"],
      types: ["bun-types"],
      skipLibCheck: true,
    },
    include: ["src"],
  };
  // Measured on run 6n0h3r's shape: a test that imports jest-dom and calls toBeInTheDocument.
  const TEST_SOURCE = `import { describe, it, expect } from "bun:test";
import '@testing-library/jest-dom';
describe("App", () => { it("shows", () => { const el = document.createElement("div"); document.body.appendChild(el); expect(el).toBeInTheDocument(); }); });
`;

  function fixture(testSource: string): string {
    const dir = join(base, `fixture${n++}`);
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "package.json"), '{"type":"module"}\n');
    writeFileSync(join(dir, "tsconfig.json"), JSON.stringify(TSCONFIG, null, 2) + "\n");
    writeFileSync(join(dir, "src/App.test.tsx"), testSource);
    symlinkSync(join(SERVER_DIR, "node_modules"), join(dir, "node_modules"));
    return dir;
  }
  function runTsc(dir: string) {
    const proc = Bun.spawnSync([process.execPath, TSC, "--noEmit", "-p", dir], { cwd: dir, timeout: 120000, stdout: "pipe", stderr: "pipe" });
    return { exitCode: proc.exitCode, output: proc.stdout.toString() + proc.stderr.toString() };
  }

  const tscIt = JEST_DOM_RESOLVABLE ? it : it.skip;
  tscIt("M63zzzr-AC2: before the set-up tsc reports TS2339 for toBeInTheDocument", () => {
    const dir = fixture(TEST_SOURCE);
    const { output, exitCode } = runTsc(dir);
    expect(exitCode).not.toBe(0);
    expect(output).toContain("TS2339");
    expect(output).toContain("toBeInTheDocument");
  }, 180000);

  tscIt("M63zzzr-AC2: after the set-up tsc reports no TS2339 and exits 0", () => {
    const dir = fixture(TEST_SOURCE);
    expect(needsJestDomTypes(TEST_SOURCE)).toBe(true);
    expect(setJestDomTypes(dir).kind).toBe("set");
    const { output, exitCode } = runTsc(dir);
    expect(output).not.toContain("TS2339");
    expect(exitCode).toBe(0);
  }, 180000);

  it("M63zzzr-AC2: a test source without a jest-dom import is not detected, so no types file is written", () => {
    const source = 'import { describe, it, expect } from "bun:test";\ndescribe("x", () => { it("y", () => { expect(1).toBe(1); }); });\n';
    const dir = worktreeWith({ "tsconfig.json": '{"include":["src"]}\n', "src/App.test.tsx": source });
    expect(needsJestDomTypes(source)).toBe(false);
    expect(existsSync(join(dir, JEST_DOM_TYPES_FILE))).toBe(false);
  });
});
