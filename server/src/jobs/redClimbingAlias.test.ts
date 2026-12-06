import { describe, it, expect } from "bun:test";
import { correctClimbingPaths } from "./redRules";

const TASK = ["index.html", "src/main.tsx"];
const none = (): boolean => false;

function check(lines: string, opts: { taskFiles?: string[]; exists?: (p: string) => boolean } = {}) {
  const source = `import { readFileSync } from "fs";
import { join, resolve } from "path";
${lines}
`;
  return {
    source,
    result: correctClimbingPaths({
      testFile: "index.test.ts",
      source,
      taskFiles: opts.taskFiles ?? TASK,
      exists: opts.exists ?? none,
    }),
  };
}

describe("FR204 (1): a folder alias at the top level of the red test is followed", () => {
  const aliases: [string, string][] = [
    ["const alias of import.meta.dir", "const root = import.meta.dir;"],
    ["let alias of import.meta.dir", "let root = import.meta.dir;"],
    ["var alias of import.meta.dir", "var root = import.meta.dir;"],
    ["alias of import.meta.dirname", "const root = import.meta.dirname;"],
    ["alias of __dirname", "const root = __dirname;"],
    ["alias of dirname(fileURLToPath(import.meta.url))", "const root = dirname(fileURLToPath(import.meta.url));"],
    ["alias of path.dirname(fileURLToPath(import.meta.url))", "const root = path.dirname(fileURLToPath(import.meta.url));"],
  ];
  for (const [name, decl] of aliases) {
    it(`corrects a climb from a ${name} to a task file`, () => {
      const { source, result } = check(`${decl}
const html = readFileSync(join(root, "../index.html"), "utf-8");`);
      expect(result.reason).toBeNull();
      expect(result.corrections).toEqual([{ before: 'join(root, "../index.html")', after: 'join(root, "index.html")' }]);
      expect(result.source).toBe(source.replace('join(root, "../index.html")', 'join(root, "index.html")'));
    });
  }

  it("corrects a climb to a file that is not a task file but exists", () => {
    const { result } = check(`const root = import.meta.dir;
const pkg = readFileSync(join(root, "../package.json"), "utf-8");`, { exists: (p) => p === "package.json" });
    expect(result.reason).toBeNull();
    expect(result.corrections).toEqual([{ before: 'join(root, "../package.json")', after: 'join(root, "package.json")' }]);
  });

  it("gives today's plain reason when the file is neither a task file nor exists", () => {
    const { result } = check(`const root = import.meta.dir;
const pkg = readFileSync(join(root, "../package.json"), "utf-8");`);
    expect(result.reason).not.toBeNull();
    expect(result.reason!.startsWith("Red stage:")).toBe(true);
    expect(result.reason!).toContain("points outside the project");
    expect(result.reason!).toContain("join(root, 'package.json')");
    expect(result.corrections).toEqual([]);
  });

  it("leaves a name that is reassigned with = alone", () => {
    const { source, result } = check(`let root = import.meta.dir; root = "/tmp";
const html = readFileSync(join(root, "../index.html"), "utf-8");`);
    expect(result.reason).toBeNull();
    expect(result.corrections).toEqual([]);
    expect(result.source).toBe(source);
  });

  it("leaves a name that is reassigned with += alone", () => {
    const { source, result } = check(`let root = import.meta.dir;
root += "/x";
const html = readFileSync(join(root, "../index.html"), "utf-8");`);
    expect(result.reason).toBeNull();
    expect(result.corrections).toEqual([]);
    expect(result.source).toBe(source);
  });

  it("leaves an alias that does not climb above the root alone", () => {
    const { source, result } = check(`const root = import.meta.dir;
const html = readFileSync(join(root, "index.html"), "utf-8");`);
    expect(result.reason).toBeNull();
    expect(result.corrections).toEqual([]);
    expect(result.source).toBe(source);
  });

  it("leaves an alias declared inside a function body alone", () => {
    const { source, result } = check(`function load() {
  const root = import.meta.dir;
  return readFileSync(join(root, "../index.html"), "utf-8");
}`);
    expect(result.reason).toBeNull();
    expect(result.corrections).toEqual([]);
    expect(result.source).toBe(source);
  });

  it("leaves an alias declared inside a describe callback alone", () => {
    const { source, result } = check(`describe("x", () => {
  const root = import.meta.dir;
  it("reads", () => { readFileSync(join(root, "../index.html"), "utf-8"); });
});`);
    expect(result.reason).toBeNull();
    expect(result.corrections).toEqual([]);
    expect(result.source).toBe(source);
  });

  it("ignores an alias written only inside a comment", () => {
    const { source, result } = check(`// const root = import.meta.dir;
const root = "/tmp";
const html = readFileSync(join(root, "../index.html"), "utf-8");`);
    expect(result.reason).toBeNull();
    expect(result.corrections).toEqual([]);
    expect(result.source).toBe(source);
  });
});
