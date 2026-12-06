import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { JEST_DOM_MATCHERS, JEST_DOM_PRELOAD_FILE, JEST_DOM_PRELOAD_SOURCE, setDomTestPreload, setJestDomPreload, setJestDomTypes, usesJestDomMatchers } from "./domTestPreload";

/** FR203 (1), (4), (5) and AC202 (a)-(c): detecting jest-dom matcher use, and registering the matchers under bun test. */

const base = mkdtempSync(join(tmpdir(), "jest-dom-matchers-"));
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
const FIXTURE = join(SERVER_DIR, "fixtures/red-tests/tests/2026-11-11T03-20-52-773Z-66jqk4__f85b01c3__t0-a4.json");

describe("usesJestDomMatchers (FR203 (1))", () => {
  it("lists the jest-dom matcher names", () => {
    expect(JEST_DOM_MATCHERS).toContain("toBeInTheDocument");
    expect(JEST_DOM_MATCHERS).toContain("toHaveSelection");
    expect(JEST_DOM_MATCHERS.length).toBe(25);
  });
  it("is true for a jest-dom import with no matcher call", () => {
    expect(usesJestDomMatchers('import "@testing-library/jest-dom";\n')).toBe(true);
  });
  it("is true for a matcher call with no import", () => {
    expect(usesJestDomMatchers('expect(screen.getByText("x")).toBeInTheDocument();')).toBe(true);
  });
  it("is true for a negated matcher call", () => {
    expect(usesJestDomMatchers("expect(el).not.toBeVisible();")).toBe(true);
  });
  it("is true for the 66jqk4 t0-a4 red test", () => {
    const text = JSON.parse(readFileSync(FIXTURE, "utf-8")).text as string;
    expect(usesJestDomMatchers(text)).toBe(true);
  });
  it("is false when matcher names appear only in comments and strings", () => {
    const source = [
      "// expect(a).toBeInTheDocument();",
      "/* expect(a).toHaveValue(1); */",
      "const a = 'x.toBeVisible()';",
      'const b = "y.toBeDisabled()";',
      "const c = `z.toHaveClass()`;",
      "expect(1).toBe(1);",
    ].join("\n");
    expect(usesJestDomMatchers(source)).toBe(false);
  });
  it("is false for a plain bun test", () => {
    expect(usesJestDomMatchers('import { expect } from "bun:test";\nexpect(1).toBe(1);\nexpect([1]).toEqual([1]);\n')).toBe(false);
  });
  it("is false for a matcher name used as a bare identifier or without a call", () => {
    expect(usesJestDomMatchers("const toBeInTheDocument = 1; toBeInTheDocument(); ")).toBe(false);
    expect(usesJestDomMatchers("const f = obj.toBeInTheDocument;")).toBe(false);
  });
});

describe("setJestDomPreload (FR203 (1))", () => {
  const BUNFIG_NEW = '[test]\npreload = ["./test/jest-dom.ts"]\n';

  it("(i) with no bunfig creates it and the preload file", () => {
    const dir = worktreeWith();
    expect(setJestDomPreload(dir)).toEqual({ kind: "set", set: ["bunfig.toml", JEST_DOM_PRELOAD_FILE] });
    expect(read(dir, "bunfig.toml")).toBe(BUNFIG_NEW);
    expect(read(dir, JEST_DOM_PRELOAD_FILE)).toBe(JEST_DOM_PRELOAD_SOURCE);
    expect(JEST_DOM_PRELOAD_SOURCE).toBe(
      'import { expect } from "bun:test";\nimport * as matchers from "@testing-library/jest-dom/matchers";\nexpect.extend(matchers);\n',
    );
  });
  it("(ii) after setDomTestPreload the new entry follows happydom", () => {
    const dir = worktreeWith();
    setDomTestPreload(dir);
    expect(setJestDomPreload(dir).kind).toBe("set");
    expect(read(dir, "bunfig.toml")).toContain('preload = ["./test/happydom.ts", "./test/jest-dom.ts"]');
  });
  it("(iii) inserts right after happydom, before later entries", () => {
    const dir = worktreeWith({ "bunfig.toml": '[test]\npreload = ["./a.ts", "./test/happydom.ts", "./b.ts"]\n' });
    expect(setJestDomPreload(dir).kind).toBe("set");
    expect(read(dir, "bunfig.toml")).toBe('[test]\npreload = ["./a.ts", "./test/happydom.ts", "./test/jest-dom.ts", "./b.ts"]\n');
  });
  it("appends at the end when happydom is not listed, and adds a missing preload line", () => {
    const a = worktreeWith({ "bunfig.toml": '[test]\npreload = ["./a.ts"]\n' });
    setJestDomPreload(a);
    expect(read(a, "bunfig.toml")).toBe('[test]\npreload = ["./a.ts", "./test/jest-dom.ts"]\n');
    const b = worktreeWith({ "bunfig.toml": "[install]\nx = 1\n" });
    setJestDomPreload(b);
    expect(read(b, "bunfig.toml")).toBe('[install]\nx = 1\n\n[test]\npreload = ["./test/jest-dom.ts"]\n');
    const c = worktreeWith({ "bunfig.toml": "[test]\ncoverage = true\n" });
    setJestDomPreload(c);
    expect(read(c, "bunfig.toml")).toBe('[test]\npreload = ["./test/jest-dom.ts"]\ncoverage = true\n');
  });
  it("(iv) running twice leaves the second run unchanged", () => {
    const dir = worktreeWith();
    setJestDomPreload(dir);
    const before = read(dir, "bunfig.toml");
    expect(setJestDomPreload(dir)).toEqual({ kind: "unchanged" });
    expect(read(dir, "bunfig.toml")).toBe(before);
    const other = worktreeWith({ "bunfig.toml": '[test]\npreload = ["test/jest-dom.ts"]\n', [JEST_DOM_PRELOAD_FILE]: "// mine\n" });
    expect(setJestDomPreload(other)).toEqual({ kind: "unchanged" });
    expect(read(other, JEST_DOM_PRELOAD_FILE)).toBe("// mine\n");
  });
  it("(v) refuses the shapes planBunfig refuses, with the same reasons, writing nothing", () => {
    const shapes: Array<[string, string]> = [
      ['test.preload = ["./x.ts"]\n', "bunfig.toml sets test options with dotted keys (test.preload ...)"],
      ["[test]\na = 1\n[test]\nb = 2\n", "bunfig.toml has more than one [test] table"],
      ['[test]\npreload = [\n  "./x.ts",\n]\n', "bunfig.toml's [test] preload is not a plain one-line list"],
    ];
    for (const [text, reason] of shapes) {
      const dir = worktreeWith({ "bunfig.toml": text });
      expect(setJestDomPreload(dir)).toEqual({ kind: "not_set", reason });
      expect(existsSync(join(dir, JEST_DOM_PRELOAD_FILE))).toBe(false);
      expect(read(dir, "bunfig.toml")).toBe(text);
      expect(setDomTestPreload(dir)).toEqual({ kind: "not_set", reason });
    }
  });
  it("(vi) setDomTestPreload results are unchanged (regression; domTestPreload.test.ts also passes unmodified)", () => {
    const dir = worktreeWith({ "bunfig.toml": '[test]\npreload = ["./a.ts",]\n' });
    expect(setDomTestPreload(dir)).toEqual({ kind: "set", set: ["bunfig.toml", "test/happydom.ts"] });
    expect(read(dir, "bunfig.toml")).toBe('[test]\npreload = ["./a.ts", "./test/happydom.ts"]\n');
    expect(setDomTestPreload(dir)).toEqual({ kind: "unchanged" });
  });
});

describe("real bun test run (FR203 (5), AC202 (c))", () => {
  it("a test using toBeInTheDocument and toHaveValue with no jest-dom import passes after the set-up", () => {
    const dir = worktreeWith({
      "package.json": '{"name":"p","type":"module"}\n',
      "tsconfig.json": JSON.stringify({ compilerOptions: { target: "ES2022", module: "ESNext", moduleResolution: "bundler", jsx: "react-jsx", lib: ["ES2022", "DOM"], types: ["bun-types"], skipLibCheck: true }, include: ["src"] }) + "\n",
      "src/App.tsx":
        'export default function App() {\n  return (\n    <div>\n      <h1>Welcome</h1>\n      <input type="text" defaultValue="" />\n      <button>Submit</button>\n    </div>\n  );\n}\n',
    });
    // The t0-a4 fixture's test source, unmodified: it runs offline against this minimal App.
    const text = JSON.parse(readFileSync(FIXTURE, "utf-8")).text as string;
    expect(usesJestDomMatchers(text)).toBe(true);
    writeFileSync(join(dir, "src/App.test.tsx"), text);
    symlinkSync(join(SERVER_DIR, "node_modules"), join(dir, "node_modules"));
    expect(setDomTestPreload(dir).kind).toBe("set");
    expect(setJestDomPreload(dir).kind).toBe("set");
    expect(setJestDomTypes(dir).kind).toBe("set");
    const proc = Bun.spawnSync([process.execPath, "test", "src/App.test.tsx"], { cwd: dir, timeout: 120000, stdout: "pipe", stderr: "pipe" });
    const output = proc.stdout.toString() + proc.stderr.toString();
    expect(output).toContain("4 pass");
    expect(output).toContain("0 fail");
    expect(proc.exitCode).toBe(0);
  }, 180000);
});
