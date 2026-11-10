import { describe, it, expect } from "bun:test";
import { redContentCheck } from "./redContent";

const TASK = ["vite.config.ts", "index.html"];

function body(call1: string, call2 = "resolve(import.meta.dir, '..', 'index.html')"): string {
  return `import { describe, it, expect } from 'bun:test';
import { readFileSync } from 'fs';
import { resolve, join } from 'path';
import path from 'path';
describe('config', () => {
  it('has a plugin', () => {
    const config = readFileSync(${call1}, 'utf8');
    const html = readFileSync(${call2}, 'utf8');
    expect(config).toContain('react');
    expect(html).toContain('root');
  });
});
`;
}

const none = (): boolean => false;

describe("climbing paths in the red content check (FR189 (1), (2))", () => {
  const forms: [string, string, string][] = [
    ["resolve + import.meta.dir", "resolve(import.meta.dir, '..', 'vite.config.ts')", "resolve(import.meta.dir, 'vite.config.ts')"],
    ["join + import.meta.dir", "join(import.meta.dir, '..', 'vite.config.ts')", "join(import.meta.dir, 'vite.config.ts')"],
    ["path.resolve + import.meta.dirname", "path.resolve(import.meta.dirname, '..', 'vite.config.ts')", "path.resolve(import.meta.dirname, 'vite.config.ts')"],
    ["path.join + __dirname", 'path.join(__dirname, "..", "vite.config.ts")', 'path.join(__dirname, "vite.config.ts")'],
    ["path.posix.join", "path.posix.join(import.meta.dir, '..', 'vite.config.ts')", "path.posix.join(import.meta.dir, 'vite.config.ts')"],
    ["posix.resolve", "posix.resolve(import.meta.dir, '..', 'vite.config.ts')", "posix.resolve(import.meta.dir, 'vite.config.ts')"],
    ["climb inside a literal", "resolve(import.meta.dir, '../vite.config.ts')", "resolve(import.meta.dir, 'vite.config.ts')"],
    ["template literal", "resolve(import.meta.dir, `..`, `vite.config.ts`)", "resolve(import.meta.dir, `vite.config.ts`)"],
  ];
  for (const [name, before, after] of forms) {
    it(`corrects ${name}`, () => {
      const r = redContentCheck({ testFile: "vite.config.test.ts", source: body(before), taskFiles: TASK, exists: none });
      expect(r.reason).toBeNull();
      expect(r.source).toBe(body(after, "resolve(import.meta.dir, 'index.html')"));
      expect(r.pathsCorrected).toEqual([
        { before, after },
        { before: "resolve(import.meta.dir, '..', 'index.html')", after: "resolve(import.meta.dir, 'index.html')" },
      ]);
    });
  }

  it("corrects a file that is not a task file but exists", () => {
    const r = redContentCheck({
      testFile: "vite.config.test.ts",
      source: body("resolve(import.meta.dir, '..', 'vite.config.ts')", "resolve(import.meta.dir, '..', 'package.json')"),
      taskFiles: ["vite.config.ts"],
      exists: (p) => p === "package.json",
    });
    expect(r.reason).toBeNull();
    expect(r.pathsCorrected?.[1]).toEqual({ before: "resolve(import.meta.dir, '..', 'package.json')", after: "resolve(import.meta.dir, 'package.json')" });
    expect(r.source).toContain("resolve(import.meta.dir, 'package.json')");
  });

  it("leaves a test in src/ alone because the climb stays inside the project", () => {
    const source = body("resolve(import.meta.dir, '..', 'vite.config.ts')");
    const r = redContentCheck({ testFile: "src/vite.config.test.ts", source, taskFiles: TASK, exists: none });
    expect(r.source).toBe(source);
    expect(r.pathsCorrected).toBeUndefined();
    expect("pathsCorrected" in r).toBe(false);
  });

  it("removes only the surplus climb in a nested test folder", () => {
    const source = body("resolve(import.meta.dir, '..', '..', '..', 'vite.config.ts')");
    const r = redContentCheck({ testFile: "src/a.test.ts", source, taskFiles: TASK, exists: none });
    expect(r.pathsCorrected?.[0].after).toBe("resolve(import.meta.dir, '..', 'vite.config.ts')");
  });

  it("ignores the same words in a comment or a plain string", () => {
    const source = `import { describe, it, expect } from 'bun:test';
import { readFileSync } from 'fs';
// resolve(import.meta.dir, '..', 'vite.config.ts')
describe('x', () => {
  it('reads', () => {
    const note = "resolve(import.meta.dir, '..', 'vite.config.ts')";
    expect(readFileSync('vite.config.ts', 'utf8')).toContain(note);
  });
});
`;
    const r = redContentCheck({ testFile: "vite.config.test.ts", source, taskFiles: ["vite.config.ts"], exists: none });
    expect(r.source).toBe(source);
    expect(r.pathsCorrected).toBeUndefined();
    expect(r.reason).toBeNull();
  });

  it("leaves a call with a non-literal argument alone", () => {
    const source = body("resolve(import.meta.dir, '..', name)", "join(import.meta.dir, name)");
    const r = redContentCheck({ testFile: "vite.config.test.ts", source, taskFiles: TASK, exists: none });
    expect(r.pathsCorrected).toBeUndefined();
    expect(r.source).toBe(source);
  });

  it("turns down a climbing path to a file that is neither a task file nor existing", () => {
    const call = "resolve(import.meta.dir, '..', 'missing.config.ts')";
    const r = redContentCheck({ testFile: "vite.config.test.ts", source: body(call), taskFiles: TASK, exists: none });
    expect(r.reason).not.toBeNull();
    expect(r.reason).toStartWith("Red stage:");
    expect(r.reason).toContain("vite.config.test.ts");
    expect(r.reason).toContain(call);
    expect(r.reason).toContain("outside the project");
    expect(r.reason).toContain("resolve(import.meta.dir, 'missing.config.ts')");
  });

  it("does not mutate its inputs", () => {
    const taskFiles = Object.freeze([...TASK]);
    const source = body("resolve(import.meta.dir, '..', 'vite.config.ts')");
    const copy = [...taskFiles];
    const r = redContentCheck({ testFile: "vite.config.test.ts", source, taskFiles, exists: none });
    expect(r.pathsCorrected?.length).toBe(2);
    expect([...taskFiles]).toEqual(copy);
    expect(source).toBe(body("resolve(import.meta.dir, '..', 'vite.config.ts')"));
  });
});
