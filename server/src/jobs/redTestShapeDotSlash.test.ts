import { describe, expect, it } from "bun:test";
import { readFileSync } from "fs";
import { join } from "path";
import { outOfTaskPaths, splitOutOfTaskPaths } from "./redTestShape";
import { outOfTaskDecision } from "./redRules";

const TASKS = ["src/App.css", "src/App.tsx"];
const none = () => false;
const wrap = (body: string) =>
  `import { describe, it, expect } from "bun:test";\nimport App from "./App";\n${body}\nit("renders", () => { expect(App).toBeDefined(); });\n`;

// FR195 (1): a "./" or "../" literal is read from the test file's folder.
describe("outOfTaskPaths reads ./ and ../ literals from the test file's folder (FR195 (1), AC194(a))", () => {
  it("does not flag a ./App.css assigned to a variable", () => {
    expect(outOfTaskPaths("src/App.test.ts", wrap(`const cssPath = "./App.css";`), TASKS, none)).toEqual([]);
  });

  it("does not flag a ./App.css in vi.mock", () => {
    expect(outOfTaskPaths("src/App.test.ts", wrap(`vi.mock('./App.css', () => ({}));`), TASKS, none)).toEqual([]);
  });

  it("does not flag a ./App.css in mock.module", () => {
    expect(outOfTaskPaths("src/App.test.ts", wrap(`mock.module("./App.css", () => ({}));`), TASKS, none)).toEqual([]);
  });

  it("flags ./Other.css as src/Other.css", () => {
    expect(outOfTaskPaths("src/App.test.ts", wrap(`const p = "./Other.css";`), TASKS, none)).toEqual(["src/Other.css"]);
  });

  it("does not flag ../App.css from src/components", () => {
    const source = `const p = "../App.css";\nit("x", () => { expect(p.length).toBeGreaterThan(0); });\n`;
    expect(outOfTaskPaths("src/components/App.test.ts", source, ["src/App.css"], none)).toEqual([]);
  });
});

describe("outOfTaskPaths reads literals without ./ or ../ as before (AC194(b))", () => {
  it("flags src/Other.css", () => {
    expect(outOfTaskPaths("src/App.test.ts", wrap(`const p = "src/Other.css";`), TASKS, none)).toEqual(["src/Other.css"]);
  });

  it("does not flag src/App.css", () => {
    expect(outOfTaskPaths("src/App.test.ts", wrap(`const p = "src/App.css";`), TASKS, none)).toEqual([]);
  });

  it("flags a bare Other.css", () => {
    expect(outOfTaskPaths("src/App.test.ts", wrap(`const p = "Other.css";`), TASKS, none)).toEqual(["Other.css"]);
  });
});

// FR195 (2): backstop.
describe("outOfTaskDecision drops a root-relative path that is a task file next to the test (FR195 (2), AC194(c))", () => {
  it("drops App.css and carries on", () => {
    expect(outOfTaskDecision("src/App.test.ts", ["App.css"], TASKS)).toEqual({ reason: null, dropped: ["App.css"] });
  });

  it("names only src/Other.css when both are flagged", () => {
    const { reason, dropped } = outOfTaskDecision("src/App.test.ts", ["App.css", "src/Other.css"], TASKS);
    expect(dropped).toEqual(["App.css"]);
    expect(reason).toContain("src/Other.css");
    expect(reason).not.toContain("reads App.css");
  });

  it("splitOutOfTaskPaths keeps its existing behaviour", () => {
    expect(splitOutOfTaskPaths(["App.css"], ["src/App.css"])).toEqual({ kept: ["App.css"], dropped: [] });
  });
});

describe("replay of the q4z53o red tests (AC194(c))", () => {
  for (const attempt of ["a1", "a2"]) {
    it(`flags nothing out of task for 0005d750 t0-${attempt}`, () => {
      const file = join(import.meta.dir, "../../fixtures/red-tests/tests", `2026-11-10T09-50-36-124Z-q4z53o__0005d750__t0-${attempt}.json`);
      const fixture = JSON.parse(readFileSync(file, "utf8"));
      const taskFiles: string[] = fixture.task_files ?? TASKS;
      const existing = new Set<string>(Array.isArray(fixture.files) ? fixture.files : []);
      expect(outOfTaskPaths(fixture.test_file, fixture.text, taskFiles, (p) => existing.has(p))).toEqual([]);
    });
  }
});
