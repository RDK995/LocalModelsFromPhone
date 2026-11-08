import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { setTsconfigForReact } from "./reactTsconfig";

/** FR162 (2): setting a worktree's tsconfig.json up for React after a react-dom install. */

const base = mkdtempSync(join(tmpdir(), "react-tsconfig-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
function worktreeWith(text: string | null): string {
  const dir = join(base, `w${n++}`);
  Bun.spawnSync(["mkdir", "-p", dir]);
  if (text !== null) writeFileSync(join(dir, "tsconfig.json"), text);
  return dir;
}
const text = (dir: string) => readFileSync(join(dir, "tsconfig.json"), "utf-8");

describe("setTsconfigForReact (FR162 (2))", () => {
  it("adds jsx react-jsx and DOM to lib, leaving the rest and the key order unchanged", () => {
    const dir = worktreeWith(JSON.stringify({ compilerOptions: { target: "ES2022", lib: ["ES2022"], strict: true }, include: ["src"] }, null, 2) + "\n");
    const result = setTsconfigForReact(dir);
    expect(result.kind).toBe("set");
    if (result.kind === "set") expect(result.set).toEqual(['compilerOptions.jsx "react-jsx"', 'compilerOptions.lib +"DOM"']);
    const parsed = JSON.parse(text(dir));
    expect(parsed.compilerOptions.jsx).toBe("react-jsx");
    expect(parsed.compilerOptions.lib).toEqual(["ES2022", "DOM"]);
    expect(Object.keys(parsed.compilerOptions)).toEqual(["target", "lib", "strict", "jsx"]);
    expect(parsed.compilerOptions.target).toBe("ES2022");
    expect(parsed.compilerOptions.strict).toBe(true);
    expect(parsed.include).toEqual(["src"]);
  });

  it("is unchanged, and the file bytes identical, when jsx is set and lib already has dom in any case", () => {
    const original = '{"compilerOptions":{"jsx":"preserve","lib":["es2022","dom"]}}';
    const dir = worktreeWith(original);
    expect(setTsconfigForReact(dir)).toEqual({ kind: "unchanged" });
    expect(text(dir)).toBe(original);
  });

  it("keeps a jsx value that is already set to something else", () => {
    const dir = worktreeWith(JSON.stringify({ compilerOptions: { jsx: "preserve", lib: ["ES2022"] } }));
    const result = setTsconfigForReact(dir);
    expect(result).toEqual({ kind: "set", set: ['compilerOptions.lib +"DOM"'] });
    expect(JSON.parse(text(dir)).compilerOptions).toEqual({ jsx: "preserve", lib: ["ES2022", "DOM"] });
  });

  it("leaves lib alone when it is absent, and only adds jsx", () => {
    const dir = worktreeWith(JSON.stringify({ compilerOptions: { strict: true } }));
    expect(setTsconfigForReact(dir)).toEqual({ kind: "set", set: ['compilerOptions.jsx "react-jsx"'] });
    expect(JSON.parse(text(dir)).compilerOptions).toEqual({ strict: true, jsx: "react-jsx" });
  });

  it("creates compilerOptions when it is absent", () => {
    const dir = worktreeWith('{"include":["src"]}');
    expect(setTsconfigForReact(dir).kind).toBe("set");
    expect(JSON.parse(text(dir))).toEqual({ include: ["src"], compilerOptions: { jsx: "react-jsx" } });
  });

  it("is not_set when tsconfig.json is missing", () => {
    const result = setTsconfigForReact(worktreeWith(null));
    expect(result).toEqual({ kind: "not_set", reason: "tsconfig.json is missing" });
  });

  it("is not_set, file bytes identical, when tsconfig.json has comments", () => {
    const original = '{\n  // a comment\n  "compilerOptions": {}\n}\n';
    const dir = worktreeWith(original);
    const result = setTsconfigForReact(dir);
    expect(result.kind).toBe("not_set");
    if (result.kind === "not_set") expect(result.reason).toContain("plain JSON");
    expect(text(dir)).toBe(original);
  });

  it("is not_set when compilerOptions is not an object", () => {
    const original = '{"compilerOptions":[1]}';
    const dir = worktreeWith(original);
    expect(setTsconfigForReact(dir).kind).toBe("not_set");
    expect(text(dir)).toBe(original);
  });

  it("keeps four-space indentation and the trailing newline", () => {
    const dir = worktreeWith(JSON.stringify({ compilerOptions: { lib: ["ES2022"] } }, null, 4) + "\n");
    setTsconfigForReact(dir);
    expect(text(dir)).toBe(JSON.stringify({ compilerOptions: { lib: ["ES2022", "DOM"], jsx: "react-jsx" } }, null, 4) + "\n");
  });

  it("keeps tab indentation and no trailing newline when there was none", () => {
    const dir = worktreeWith(JSON.stringify({ compilerOptions: {} }, null, "\t"));
    setTsconfigForReact(dir);
    expect(text(dir)).toBe(JSON.stringify({ compilerOptions: { jsx: "react-jsx" } }, null, "\t"));
  });
});
