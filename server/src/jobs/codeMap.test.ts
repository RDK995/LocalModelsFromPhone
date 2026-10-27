import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join, dirname } from "path";
import { CODE_MAP_MAX_CHARS, buildCodeMap, listScenarioNames } from "./codeMap";

const root = mkdtempSync(join(tmpdir(), "code-map-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

let counter = 0;
/** Writes files (relative path -> text) into a fresh folder and returns its path. */
function project(files: Record<string, string>): string {
  const dir = join(root, `p${counter++}`);
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), text);
  }
  return dir;
}

describe("CODE_MAP_MAX_CHARS", () => {
  it("is 12000", () => {
    expect(CODE_MAP_MAX_CHARS).toBe(12000);
  });
});

describe("buildCodeMap", () => {
  it("names functions, classes and exported items in TypeScript and Python files", async () => {
    const dir = project({
      "src/a.ts": [
        "export const answer = 42;",
        "function helper() {}",
        "export function run() {}",
        "class Store {}",
        "export default function main() {}",
        "export interface Shape {}",
        "export type Id = string;",
        "export enum Mode { A }",
        "const hidden = 1;",
      ].join("\n"),
      "tools/b.py": ["def hello():", "    pass", "", "class Greeter:", "    def inner(self):", "        pass"].join("\n"),
    });
    const map = await buildCodeMap(dir);
    expect(map.split("\n")).toEqual([
      "src/a.ts: answer, helper, run, Store, main, Shape, Id, Mode",
      "tools/b.py: hello, Greeter",
    ]);
  });

  it("skips the excluded and dot directories", async () => {
    const dir = project({
      "ok.md": "# ok",
      "node_modules/pkg/index.ts": "export const x = 1;",
      ".git/config": "x",
      ".venv/lib/a.py": "def a(): pass",
      "venv/lib/b.py": "def b(): pass",
      "__pycache__/c.py": "def c(): pass",
      "dist/d.js": "function d() {}",
      "build/e.js": "function e() {}",
      ".ken-code/f.md": "x",
      ".hidden/g.md": "x",
    });
    const map = await buildCodeMap(dir);
    expect(map).toBe("ok.md");
    for (const name of ["node_modules", ".git", ".venv", "venv", "__pycache__", "dist", "build", ".ken-code", ".hidden"]) {
      expect(map.includes(name)).toBe(false);
    }
  });

  it("lists non-source files by path only", async () => {
    const dir = project({
      "docs/notes.md": "function notHere() {}",
      "data.json": '{"function": 1}',
      "src/c.tsx": "export const View = () => null;",
    });
    const lines = (await buildCodeMap(dir)).split("\n");
    expect(lines).toEqual(["data.json", "docs/notes.md", "src/c.tsx: View"]);
  });

  it("lists files in sorted path order with forward slashes", async () => {
    const dir = project({
      "b.md": "x",
      "a/z.md": "x",
      "a.md": "x",
      "a/b/c.md": "x",
    });
    expect((await buildCodeMap(dir)).split("\n")).toEqual(["a.md", "a/b/c.md", "a/z.md", "b.md"]);
  });

  it("returns the whole listing when it fits", async () => {
    const dir = project({ "a.md": "x", "b.md": "x" });
    expect(await buildCodeMap(dir, 100)).toBe("a.md\nb.md");
  });

  it("stops at the cap, stays within it and ends with the more-files line", async () => {
    const files: Record<string, string> = {};
    for (let i = 0; i < 60; i++) files[`module-${String(i).padStart(2, "0")}/file-with-a-long-name.ts`] = "export const value = 1;";
    const dir = project(files);
    const map = await buildCodeMap(dir, 400);
    expect(map.length).toBeLessThanOrEqual(400);
    const lines = map.split("\n");
    const last = lines[lines.length - 1];
    const match = /^\.\.\. \((\d+) more files not shown\)$/.exec(last);
    expect(match).not.toBeNull();
    const shown = lines.length - 1;
    expect(shown + Number(match![1])).toBe(60);
    expect(lines[0]).toBe("module-00/file-with-a-long-name.ts: value");
  });

  it("returns an empty string for a missing folder", async () => {
    expect(await buildCodeMap(join(root, "does-not-exist"))).toBe("");
  });
});

describe("listScenarioNames", () => {
  it("returns Scenario and Scenario Outline names in file then line order", async () => {
    const dir = project({
      "a.feature": ["Feature: one", "  Scenario: first  ", "  Scenario Outline: second", "Scenario: third"].join("\n"),
      "sub/b.feature": "Feature: two\nScenario Outline: fourth\n",
      "sub/notes.md": "Scenario: not a feature file",
    });
    expect(await listScenarioNames(dir)).toEqual(["first", "second", "third", "fourth"]);
  });

  it("returns an empty list for a missing folder", async () => {
    expect(await listScenarioNames(join(root, "does-not-exist"))).toEqual([]);
  });
});
