import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { redContentCheck } from "./redContent";
import { importsCorrectedDetail } from "./redMissingImport";
import { outOfTaskPaths, testUsesTaskFiles } from "./redTestShape";

// FR211 (1), (5)(c): an import specifier matches, by stripping its ending, only an importable task file.
const none = () => false;
const WC_TEST = "features/word_count.test.ts";
const WC_SOURCE = `import { expect, it } from "bun:test";
it("counts", async () => {
  const m = await import("./word_count");
  expect(m.countWords("a b")).toBe(2);
});
`;
const FEATURE_TASKS = ["features/word_count.feature", "package.json"];

describe("import specifiers match only importable task files (FR211 (1))", () => {
  it("still matches ./word_count against features/word_count.ts", () => {
    const tasks = ["features/word_count.ts", WC_TEST];
    expect(outOfTaskPaths(WC_TEST, WC_SOURCE, tasks, none)).toEqual([]);
    expect(testUsesTaskFiles(WC_TEST, WC_SOURCE, tasks)).toBe(true);
  });

  it("still matches ./+page.svelte and ./App", () => {
    const page = `import P from "./+page.svelte";\nexpect(P).toBeDefined();\n`;
    const pageTasks = ["src/routes/+page.svelte", "src/routes/page.test.ts"];
    expect(outOfTaskPaths("src/routes/page.test.ts", page, pageTasks, none)).toEqual([]);
    expect(testUsesTaskFiles("src/routes/page.test.ts", page, pageTasks)).toBe(true);
    const app = `import App from "./App";\nexpect(App).toBeDefined();\n`;
    const appTasks = ["src/App.tsx", "src/app.test.tsx"];
    expect(outOfTaskPaths("src/app.test.tsx", app, appTasks, none)).toEqual([]);
    expect(testUsesTaskFiles("src/app.test.tsx", app, appTasks)).toBe(true);
  });

  it("does not count ./word_count as using features/word_count.feature", () => {
    expect(testUsesTaskFiles(WC_TEST, WC_SOURCE, FEATURE_TASKS)).toBe(false);
  });

  it("counts a non-specifier read of the .feature file as using it", () => {
    expect(testUsesTaskFiles(WC_TEST, `${WC_SOURCE}const f = "./word_count.feature";\n`, FEATURE_TASKS)).toBe(true);
    expect(testUsesTaskFiles(WC_TEST, `${WC_SOURCE}const f = "features/word_count.feature";\n`, FEATURE_TASKS)).toBe(true);
  });

  it("flags features/word_count when only a .feature task file exists", () => {
    expect(outOfTaskPaths(WC_TEST, WC_SOURCE, FEATURE_TASKS, none)).toContain("features/word_count");
  });

  it("does not flag an exact specifier match such as ./styles.css", () => {
    const source = `import "./styles.css";\nexpect(1).toBe(1);\n`;
    expect(outOfTaskPaths("src/s.test.ts", source, ["src/styles.css", "src/s.test.ts"], none)).toEqual([]);
  });
});

// FR211 (2), (3): a missing imported module is corrected when certain, otherwise sent back at red.
const fixture = (name: string): string =>
  (JSON.parse(readFileSync(new URL(`../../fixtures/red-tests/tests/2026-11-11T23-41-14-309Z-7ucvha__eefe21e4__${name}.json`, import.meta.url), "utf8")) as { text: string }).text;
const onlyFeature = (p: string) => p === "features/word_count.feature";
const run = (source: string, existingFiles?: ReadonlyMap<string, string>, exists: (p: string) => boolean = onlyFeature) =>
  redContentCheck({ testFile: WC_TEST, source, taskFiles: FEATURE_TASKS, exists, outOfTask: "certain_only", existingFiles });
const COUNTER = "export function countWords(text: string): number { return text.split(/\\s+/).length; }";

describe("missing imported module (FR211 (2), (3))", () => {
  it("turns down t1-a1 (names read by key) with or without existing files, and never corrects it", () => {
    const start = "Red stage: features/word_count.test.ts imports ./word_count, which does not exist and which this task may not create.";
    for (const existing of [undefined, new Map([["src/word-counter.ts", COUNTER]])]) {
      const r = run(fixture("t1-a1"), existing, () => false);
      expect(r.reason?.startsWith(start)).toBe(true);
      expect(r.reason).toContain("Test only this task's files: features/word_count.feature, package.json.");
      expect(r.reason).not.toContain("exported by");
      expect(r.importsCorrected).toBeUndefined();
    }
    expect(run(fixture("t1-a1"), undefined, onlyFeature).reason).not.toBeNull();
  });

  it("corrects t0-a2 to the one file that exports countWords", () => {
    const r = run(fixture("t0-a2"), new Map([["src/word-counter.ts", COUNTER], ["src/other.ts", "export const x = 1;"]]));
    expect(r.source).toContain('import { countWords } from "../src/word-counter.ts";');
    expect(r.importsCorrected).toEqual([{ before: "../src/word_count.ts", after: "../src/word-counter.ts" }]);
    expect(r.reason).toBeNull();
  });

  it("turns t0-a2 down naming both files when two export countWords", () => {
    const r = run(fixture("t0-a2"), new Map([["src/word-counter.ts", COUNTER], ["src/count.ts", "export const countWords = () => 1;"]]));
    expect(r.importsCorrected).toBeUndefined();
    expect(r.reason).toContain("imports ../src/word_count.ts, which does not exist");
    expect(r.reason).toContain("countWords are exported by src/count.ts, src/word-counter.ts; import from there.");
  });

  it("turns t0-a2 down without existing files", () => {
    const r = run(fixture("t0-a2"));
    expect(r.reason).toContain("../src/word_count.ts");
    expect(r.reason).not.toContain("exported by");
  });

  it("corrects an extensionless specifier without adding an ending", () => {
    const source = fixture("t0-a2").replace("../src/word_count.ts", "../src/word_count");
    const r = run(source, new Map([["src/word-counter.ts", COUNTER]]));
    expect(r.source).toContain('from "../src/word-counter";');
    expect(r.importsCorrected).toEqual([{ before: "../src/word_count", after: "../src/word-counter" }]);
    expect(r.reason).toBeNull();
  });

  it("reads renamed, default and destructured names and ignores test files", () => {
    const files = new Map([
      ["src/a.ts", "export default function main() {}\nexport { helper as tool };"],
      ["src/a.test.ts", "export default 1; export const tool = 1;"],
    ]);
    const source = `import { it, expect } from "bun:test";
import main, { tool as t } from "../src/gone";
const { tool } = await import("../src/gone");
it("x", () => { expect(main(t, tool)).toBe(1); readFileSync("features/word_count.feature"); });
`;
    const r = run(source, files);
    expect(r.importsCorrected).toEqual([{ before: "../src/gone", after: "../src/a" }]);
    expect(r.source.match(/\.\.\/src\/a"/g)?.length).toBe(2);
  });

  it("does not turn down a specifier that resolves to an importable task file", () => {
    const source = `import { it, expect } from "bun:test";
import { countWords } from "./word_count";
it("x", () => { expect(countWords("a")).toBe(1); });
`;
    const r = redContentCheck({ testFile: WC_TEST, source, taskFiles: ["features/word_count.ts", WC_TEST], exists: none, outOfTask: "certain_only" });
    expect(r.reason).toBeNull();
  });

  it("keeps a missing non-specifier literal as a warning only", () => {
    const source = `import { it, expect } from "bun:test";
import { countWords } from "./word_count.feature";
it("x", () => { expect(readFileSync("data/missing.txt")).toBe(countWords); });
`;
    const r = run(source);
    expect(r.reason).toBeNull();
    expect(r.outOfTaskWarnings).toEqual(["data/missing.txt"]);
  });
});

// FR211 (2): the event text for corrected imports.
describe("importsCorrectedDetail (FR211 (2))", () => {
  it("names the task, the test file and each specifier before and after", () => {
    expect(importsCorrectedDetail(1, "src/count.test.ts", [{ before: "./word_count", after: "./word-counter" }])).toBe('task 1: src/count.test.ts: "./word_count" -> "./word-counter"');
    expect(
      importsCorrectedDetail(2, "a.test.ts", [
        { before: "./a", after: "./b" },
        { before: "./c", after: "./d" },
      ]),
    ).toBe('task 2: a.test.ts: "./a" -> "./b"; "./c" -> "./d"');
  });
});
