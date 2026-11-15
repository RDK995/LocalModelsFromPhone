import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { htmlOnlyTaskFile, setTsconfigDom, setTsconfigForReact } from "./reactTsconfig";

/** FR240 (1) and (3), AC239: a plain TypeScript browser job gets "DOM" in its tsconfig.json lib. */

const base = mkdtempSync(join(tmpdir(), "tsconfig-dom-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
function worktreeWith(text: string | null): string {
  const dir = join(base, `w${n++}`);
  Bun.spawnSync(["mkdir", "-p", dir]);
  if (text !== null) writeFileSync(join(dir, "tsconfig.json"), text);
  return dir;
}
const text = (dir: string) => readFileSync(join(dir, "tsconfig.json"), "utf-8");

describe("setTsconfigDom (FR240 (1))", () => {
  it("adds DOM to lib and changes nothing else, with two-space indent and trailing newline kept", () => {
    const dir = worktreeWith(JSON.stringify({ compilerOptions: { lib: ["ES2022"] } }, null, 2) + "\n");
    const result = setTsconfigDom(dir);
    expect(result).toEqual({ kind: "set", set: ['compilerOptions.lib +"DOM"'] });
    expect(text(dir)).toBe(JSON.stringify({ compilerOptions: { lib: ["ES2022", "DOM"] } }, null, 2) + "\n");
    expect(JSON.parse(text(dir)).compilerOptions.jsx).toBeUndefined();
  });

  it("keeps tab indentation", () => {
    const dir = worktreeWith(JSON.stringify({ compilerOptions: { lib: ["ES2022"] } }, null, "\t") + "\n");
    expect(setTsconfigDom(dir).kind).toBe("set");
    expect(text(dir)).toBe(JSON.stringify({ compilerOptions: { lib: ["ES2022", "DOM"] } }, null, "\t") + "\n");
  });

  it("is unchanged, file bytes identical, when lib already has dom in lower case", () => {
    const original = '{"compilerOptions":{"lib":["ES2022","dom"]}}';
    const dir = worktreeWith(original);
    expect(setTsconfigDom(dir)).toEqual({ kind: "unchanged" });
    expect(text(dir)).toBe(original);
  });

  it("is unchanged, file bytes identical, when lib has Dom in mixed case", () => {
    const original = '{"compilerOptions":{"lib":["ES2022","Dom"]}}';
    const dir = worktreeWith(original);
    expect(setTsconfigDom(dir)).toEqual({ kind: "unchanged" });
    expect(text(dir)).toBe(original);
  });

  it("is unchanged, file bytes identical, when lib is absent", () => {
    const original = '{"compilerOptions":{"target":"ES2022"}}';
    const dir = worktreeWith(original);
    expect(setTsconfigDom(dir)).toEqual({ kind: "unchanged" });
    expect(text(dir)).toBe(original);
  });

  it("is unchanged, file bytes identical, when there is no compilerOptions", () => {
    const original = '{"include":["src"]}';
    const dir = worktreeWith(original);
    expect(setTsconfigDom(dir)).toEqual({ kind: "unchanged" });
    expect(text(dir)).toBe(original);
  });

  it("is unchanged, file bytes identical, when lib has a non-string entry", () => {
    const original = '{"compilerOptions":{"lib":["ES2022",5]}}';
    const dir = worktreeWith(original);
    expect(setTsconfigDom(dir)).toEqual({ kind: "unchanged" });
    expect(text(dir)).toBe(original);
  });

  it("is not_set, file bytes identical, when tsconfig.json has comments", () => {
    const original = '{\n  // a comment\n  "compilerOptions": {"lib":["ES2022"]}\n}\n';
    const dir = worktreeWith(original);
    const result = setTsconfigDom(dir);
    expect(result.kind).toBe("not_set");
    if (result.kind === "not_set") expect(result.reason).toContain("plain JSON");
    expect(text(dir)).toBe(original);
  });

  it("is not_set when tsconfig.json is missing", () => {
    expect(setTsconfigDom(worktreeWith(null))).toEqual({ kind: "not_set", reason: "tsconfig.json is missing" });
  });

  it("is not_set, file bytes identical, when tsconfig.json is a JSON array", () => {
    const original = '[{"compilerOptions":{"lib":["ES2022"]}}]';
    const dir = worktreeWith(original);
    expect(setTsconfigDom(dir)).toEqual({ kind: "not_set", reason: "tsconfig.json is not a JSON object" });
    expect(text(dir)).toBe(original);
  });
});

describe("setTsconfigForReact after the shared-helper refactor (FR240 (3))", () => {
  it("still adds both jsx and DOM to lib", () => {
    const dir = worktreeWith(JSON.stringify({ compilerOptions: { lib: ["ES2022"] } }));
    expect(setTsconfigForReact(dir)).toEqual({ kind: "set", set: ['compilerOptions.jsx "react-jsx"', 'compilerOptions.lib +"DOM"'] });
    expect(JSON.parse(text(dir)).compilerOptions).toEqual({ lib: ["ES2022", "DOM"], jsx: "react-jsx" });
  });
});

describe("htmlOnlyTaskFile (FR240 (1) (b))", () => {
  it("names the .html file of a task with no .tsx file, else null", () => {
    expect(htmlOnlyTaskFile(["src/index.html", "src/index.ts"])).toBe("src/index.html");
    expect(htmlOnlyTaskFile(["src/index.ts"])).toBeNull();
    expect(htmlOnlyTaskFile(["index.html", "src/App.tsx"])).toBeNull();
  });
});
