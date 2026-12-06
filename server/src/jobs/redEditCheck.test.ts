import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { filterRedTypecheck, redEditRepairs } from "./redEditCheck";
import { runFileChecks } from "./workerActions";

// The red check adds names only to an existing bun:test import, so the drafts import `test` and use bare describe/it/expect.
// FR213 (4) (a), (b): the in-memory edit-time repair and the per-edit typecheck filter.
const root = mkdtempSync(join(tmpdir(), "red-edit-check-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const TEST = "src/index.test.ts";
const draft = (spec: string): string => `import { test } from "bun:test";\nimport { countWords } from "${spec}";\n\ndescribe("index", () => {\n  it("re-exports countWords", () => {\n    expect(typeof countWords).toBe("function");\n  });\n});\n`;
const input = (source: string, packageName?: string) => ({ testFile: TEST, source, taskFiles: ["src/index.ts", "package.json"], exists: () => false, packageName });

describe("redEditRepairs (FR213 (1))", () => {
  it("names the bun:test names to add and no rewrite for the attempt-2 draft, and writes nothing", () => {
    const dir = join(root, "a");
    mkdirSync(join(dir, "src"), { recursive: true });
    const source = draft("./index");
    writeFileSync(join(dir, TEST), source);
    const red = redEditRepairs(input(source, "kit-typescript"));
    expect(red.testFile).toBe(TEST);
    expect(red.namesAdded).toEqual(["describe", "it", "expect"]);
    expect(red.rewrites).toEqual([]);
    expect(readFileSync(join(dir, TEST), "utf8")).toBe(source);
  });
  it.each(["@kit-typescript", "kit-typescript"])("names the rewrite of %s to ./index", (spec) => {
    const red = redEditRepairs(input(draft(spec), "kit-typescript"));
    expect(red.rewrites).toEqual([{ before: spec, after: "./index" }]);
  });
  it("taskCodeFileFor finds the missing task code file by specifier, with or without an ending", () => {
    const red = redEditRepairs(input(draft("./index")));
    expect(red.taskCodeFileFor("./index")).toBe("src/index.ts");
    expect(red.taskCodeFileFor("./index.ts")).toBe("src/index.ts");
    expect(red.taskCodeFileFor("./index.js")).toBe("src/index.ts");
    expect(red.taskCodeFileFor("./other")).toBeNull();
    expect(red.taskCodeFileFor("./package.json")).toBeNull();
    expect(red.taskCodeFileFor("bun:test")).toBeNull();
  });
  it("taskCodeFileFor is null when the task file already exists", () => {
    const red = redEditRepairs({ ...input(draft("./index")), exists: (p) => p === "src/index.ts" });
    expect(red.taskCodeFileFor("./index")).toBeNull();
  });
});

const TSC = [
  "src/index.test.ts(1,28): error TS2307: Cannot find module './index' or its corresponding type declarations.",
  "src/index.test.ts(3,1): error TS2593: Cannot find name 'it'. Do you need to install type definitions for a test runner?",
  "src/index.test.ts(4,3): error TS2304: Cannot find name 'expect'.",
  "src/other.ts(1,1): error TS2304: Cannot find name 'it'.",
];

describe("filterRedTypecheck (FR213 (2))", () => {
  const red = redEditRepairs(input(draft("./index")));
  it("removes handled lines and words one clause per kind", () => {
    const r = filterRedTypecheck(TSC.join("\n"), red);
    expect(r.remaining).toEqual([]);
    expect(r.handledLine).toBe(
      'The typecheck check of src/index.test.ts found only what the red check handles: the server adds it, expect to the bun:test import; "./index" is src/index.ts, the code the green stage writes, so keep the import.',
    );
  });
  it("keeps other lines and does not say 'found only'", () => {
    const deno = "src/index.test.ts(5,3): error TS2304: Cannot find name 'Deno'.";
    const r = filterRedTypecheck([...TSC, deno].join("\n"), red);
    expect(r.remaining).toEqual([deno]);
    expect(r.handledLine).not.toContain("found only");
    expect(r.handledLine).toContain("The red check also handles");
  });
  it("handles a rewritten specifier", () => {
    const rw = redEditRepairs(input(draft("@kit-typescript"), "kit-typescript"));
    const line = "src/index.test.ts(1,28): error TS2307: Cannot find module '@kit-typescript' or its corresponding type declarations.";
    const r = filterRedTypecheck(line, rw);
    expect(r.remaining).toEqual([]);
    expect(r.handledLine).toContain('the server rewrites "@kit-typescript" to "./index"');
  });
  it("is null when nothing was handled", () => {
    const r = filterRedTypecheck("src/index.test.ts(5,3): error TS2304: Cannot find name 'Deno'.", red);
    expect(r.handledLine).toBeNull();
    expect(r.remaining).toHaveLength(1);
  });
});

function script(name: string, lines: string[], code: number): string {
  const dir = join(root, "bin");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, name);
  writeFileSync(file, `${lines.map((l) => `echo "${l}"`).join("\n")}\nexit ${code}\n`);
  return `sh ${file}`;
}

describe("runFileChecks with the red input (FR213 (2), (3))", () => {
  const wt = join(root, "wt");
  mkdirSync(wt, { recursive: true });
  const red = redEditRepairs(input(draft("./index")));
  const lint = script("lint.sh", [], 0);
  const failing = (lines: string[]) => ({ lint_file: lint, typecheck_file: script("tc.sh", lines, 2) });
  const FAILED = /check of .* (failed \(|did not finish)/;

  it("does not fail an edit whose only test-file lines are handled", async () => {
    const out = await runFileChecks(wt, failing(TSC), TEST, 10_000, red);
    expect(out).not.toContain("failed (");
    expect(out).not.toContain("fix it");
    expect(out).not.toMatch(FAILED);
    expect(out).toContain("The lint check of src/index.test.ts passed.");
    expect(out).toContain("adds it, expect to the bun:test import");
    expect(out).toContain('"./index" is src/index.ts, the code the green stage writes');
  });
  it("still fails with only the remaining line plus the handled line", async () => {
    const deno = "src/index.test.ts(5,3): error TS2304: Cannot find name 'Deno'.";
    const out = await runFileChecks(wt, failing([...TSC, deno]), TEST, 10_000, red);
    expect(out).toContain("The edit stays applied; fix it.");
    expect(out).toContain("Cannot find name 'Deno'");
    expect(out).not.toContain("TS2307");
    expect(out).not.toContain("TS2593");
    expect(out).toContain("The red check also handles");
  });
  it("is byte-for-byte as before without the red input, or for another edited path", async () => {
    const commands = failing(TSC);
    const cmd = commands.typecheck_file;
    const lintLine = "The lint check of src/index.test.ts passed.";
    const plain = await runFileChecks(wt, commands, TEST, 10_000);
    const body = TSC.filter((l) => l.includes(TEST)).join("\n");
    expect(plain.startsWith(`${lintLine}\nThe typecheck check of ${TEST} failed (${cmd}, exit 2). The edit stays applied; fix it.\n`)).toBe(true);
    expect(plain).toContain(body);
    expect(await runFileChecks(wt, commands, TEST, 10_000, undefined)).toBe(plain);
    const other = await runFileChecks(wt, commands, "src/other.ts", 10_000, red);
    expect(other).toBe(await runFileChecks(wt, commands, "src/other.ts", 10_000));
    expect(other).toContain("failed (");
  });
});

// FR213 (1)-(3), owner Option A 2026-11-12: the run's real attempt-2 draft has no bun:test import, so the red check adds
// nothing, but bun test supplies describe/it/expect as globals and the red check accepts the draft.
const realDraft = `import { countWords } from "./index";\n\ndescribe("index", () => {\n  it("re-exports countWords", () => {\n    expect(typeof countWords).toBe("function");\n  });\n});\n`;
const REAL_TSC = [
  "src/index.test.ts(1,28): error TS2307: Cannot find module './index' or its corresponding type declarations.",
  "src/index.test.ts(3,1): error TS2582: Cannot find name 'describe'. Do you need to install type definitions for a test runner?",
  "src/index.test.ts(4,3): error TS2593: Cannot find name 'it'. Do you need to install type definitions for a test runner?",
  "src/index.test.ts(5,5): error TS2304: Cannot find name 'expect'.",
];
const realInput = { testFile: TEST, source: realDraft, taskFiles: ["src/index.ts", "package.json"], exists: () => false, existingFiles: new Map([["src/countWords.ts", "export const countWords = () => 0;\n"]]), packageName: "kit-typescript" };

describe("Option A: bun:test globals supplied by bun test (FR213, owner 2026-11-12)", () => {
  const dir = join(root, "real");
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, TEST), realDraft);
  const red = redEditRepairs(realInput);
  it("names the called bun:test names to add, supplies no globals and no rewrite for the real draft, and writes nothing", () => {
    expect(red.namesAdded).toEqual(["describe", "it", "expect"]);
    expect(red.rewrites).toEqual([]);
    expect(red.globalsSupplied).toEqual([]);
    expect(readFileSync(join(dir, TEST), "utf8")).toBe(realDraft);
  });
  it("supplies no globals when the draft imports from bun:test", () => {
    expect(redEditRepairs(input(draft("./index"))).globalsSupplied).toEqual([]);
  });
  it("handles the describe/it/expect lines and says the server adds them to the bun:test import", () => {
    const r = filterRedTypecheck(REAL_TSC.join("\n"), red);
    expect(r.remaining).toEqual([]);
    expect(r.handledLine).toBe(
      'The typecheck check of src/index.test.ts found only what the red check handles: the server adds describe, it, expect to the bun:test import; "./index" is src/index.ts, the code the green stage writes, so keep the import.',
    );
  });
  it("does not fail the edit in runFileChecks", async () => {
    const wt = join(root, "wt-real");
    mkdirSync(wt, { recursive: true });
    const lint = script("lint-real.sh", [], 0);
    const out = await runFileChecks(wt, { lint_file: lint, typecheck_file: script("tc-real.sh", REAL_TSC, 2) }, TEST, 10_000, red);
    expect(out).not.toContain("fix it");
    expect(out).not.toMatch(/check of .* (failed \(|did not finish)/);
    expect(out).toContain("the server adds describe, it, expect to the bun:test import");
    expect(out).toContain('"./index" is src/index.ts');
  });
  it("still fails when a line is not a bun:test global (Deno)", async () => {
    const wt = join(root, "wt-real2");
    mkdirSync(wt, { recursive: true });
    const lint = script("lint-real2.sh", [], 0);
    const deno = "src/index.test.ts(6,3): error TS2304: Cannot find name 'Deno'.";
    const out = await runFileChecks(wt, { lint_file: lint, typecheck_file: script("tc-real2.sh", [...REAL_TSC, deno], 2) }, TEST, 10_000, red);
    expect(out).toContain("The edit stays applied; fix it.");
    expect(out).toContain("Cannot find name 'Deno'");
  });
});
