import { describe, it, expect } from "bun:test";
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
