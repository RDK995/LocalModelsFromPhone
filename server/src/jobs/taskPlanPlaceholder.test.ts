import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import type { PlannedTask } from "./taskPlan";
import {
  KIT_PLACEHOLDER_TEST,
  setPlaceholderTestFiles,
  addTsconfigForTsx,
  testFileSetDetail,
  tsconfigAddedDetail,
} from "./taskPlanPlaceholder";

const task = (files: string[], test_file: string, over: Partial<PlannedTask> = {}): PlannedTask => ({
  goal: "g",
  files,
  unit_test_command: "bun test",
  scenarios: [],
  test_file,
  ...over,
});

const tempDirs: string[] = [];
const worktreeWith = (tsconfig: string | null): string => {
  const dir = mkdtempSync(join(tmpdir(), "taskPlanPlaceholder-"));
  tempDirs.push(dir);
  if (tsconfig !== null) writeFileSync(join(dir, "tsconfig.json"), tsconfig);
  return dir;
};
const emptyWorktree = (): string => {
  const dir = mkdtempSync(join(tmpdir(), "taskPlanPlaceholder-"));
  tempDirs.push(dir);
  mkdirSync(dir, { recursive: true });
  return dir;
};

afterAll(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
});

describe("KIT_PLACEHOLDER_TEST (FR173)", () => {
  it("is the kit placeholder test file name", () => {
    expect(KIT_PLACEHOLDER_TEST).toBe("kit-placeholder.test.ts");
  });
});

describe("setPlaceholderTestFiles (FR173 (1), AC172(a))", () => {
  it("renames the placeholder to index.test.ts for an html file", () => {
    const out = setPlaceholderTestFiles([task(["index.html"], "kit-placeholder.test.ts")]);
    expect(out.tasks[0].test_file).toBe("index.test.ts");
    expect(out.tasks[0].unit_test_command).toBe("bun test index.test.ts");
    expect(out.changed).toEqual([{ index: 0, from: "kit-placeholder.test.ts", to: "index.test.ts" }]);
  });

  it("inserts .test before a .tsx extension", () => {
    const out = setPlaceholderTestFiles([task(["src/main.tsx"], "kit-placeholder.test.ts")]);
    expect(out.tasks[0].test_file).toBe("src/main.test.tsx");
    expect(out.tasks[0].unit_test_command).toBe("bun test src/main.test.tsx");
    expect(out.changed).toEqual([{ index: 0, from: "kit-placeholder.test.ts", to: "src/main.test.tsx" }]);
  });

  it("inserts .test before .ts, .js, .jsx, .mjs and .cjs extensions", () => {
    for (const ext of ["ts", "js", "jsx", "mjs", "cjs"]) {
      const out = setPlaceholderTestFiles([task([`src/a.${ext}`], "kit-placeholder.test.ts")]);
      expect(out.tasks[0].test_file).toBe(`src/a.test.${ext}`);
    }
  });

  it("treats a leading ./ on the placeholder the same way", () => {
    const out = setPlaceholderTestFiles([task(["src/main.tsx"], "./kit-placeholder.test.ts")]);
    expect(out.tasks[0].test_file).toBe("src/main.test.tsx");
    expect(out.tasks[0].unit_test_command).toBe("bun test src/main.test.tsx");
    expect(out.changed).toEqual([{ index: 0, from: "./kit-placeholder.test.ts", to: "src/main.test.tsx" }]);
  });

  it("strips a leading ./ from the first non-test file before naming", () => {
    const out = setPlaceholderTestFiles([task(["./src/main.tsx"], "kit-placeholder.test.ts")]);
    expect(out.tasks[0].test_file).toBe("src/main.test.tsx");
  });

  it("removes the last extension of other files and adds .test.ts", () => {
    const svg = setPlaceholderTestFiles([task(["public/x.svg"], "kit-placeholder.test.ts")]);
    expect(svg.tasks[0].test_file).toBe("public/x.test.ts");
    const make = setPlaceholderTestFiles([task(["Makefile"], "kit-placeholder.test.ts")]);
    expect(make.tasks[0].test_file).toBe("Makefile.test.ts");
    expect(make.tasks[0].unit_test_command).toBe("bun test Makefile.test.ts");
  });

  it("names after the FIRST non-test file when the task has several", () => {
    const out = setPlaceholderTestFiles([task(["src/a.test.ts", "src/main.tsx", "src/b.ts"], "kit-placeholder.test.ts")]);
    expect(out.tasks[0].test_file).toBe("src/main.test.tsx");
  });

  it("leaves a config-only task with the placeholder unchanged", () => {
    const input = [task(["package.json"], "kit-placeholder.test.ts")];
    const out = setPlaceholderTestFiles(input);
    expect(out.tasks).toEqual(input);
    expect(out.changed).toEqual([]);
  });

  it("leaves a task whose test_file is another test file unchanged", () => {
    const input = [task(["src/main.tsx"], "src/a.test.ts")];
    const out = setPlaceholderTestFiles(input);
    expect(out.tasks).toEqual(input);
    expect(out.changed).toEqual([]);
  });

  it("leaves a task with only test files and the placeholder unchanged", () => {
    const input = [task(["src/a.test.ts"], "kit-placeholder.test.ts")];
    const out = setPlaceholderTestFiles(input);
    expect(out.tasks).toEqual(input);
    expect(out.changed).toEqual([]);
  });

  it("reports the 0-based index of each changed task and leaves the others in place", () => {
    const input = [
      task(["src/a.test.ts"], "src/a.test.ts"),
      task(["index.html"], "kit-placeholder.test.ts"),
      task(["package.json"], "kit-placeholder.test.ts"),
    ];
    const out = setPlaceholderTestFiles(input);
    expect(out.tasks[0]).toEqual(input[0]);
    expect(out.tasks[1].test_file).toBe("index.test.ts");
    expect(out.tasks[2]).toEqual(input[2]);
    expect(out.changed).toEqual([{ index: 1, from: "kit-placeholder.test.ts", to: "index.test.ts" }]);
  });

  it("does not mutate the input array or its task objects", () => {
    const input = [task(["src/main.tsx"], "kit-placeholder.test.ts")];
    const snapshot = JSON.parse(JSON.stringify(input));
    const out = setPlaceholderTestFiles(input);
    expect(input).toEqual(snapshot);
    expect(out.tasks).not.toBe(input);
    expect(out.tasks[0]).not.toBe(input[0]);
  });
});

describe("addTsconfigForTsx (FR173 (2), AC172(b))", () => {
  it("adds tsconfig.json once to a task with a .tsx file when jsx is missing", () => {
    const dir = worktreeWith(JSON.stringify({ compilerOptions: { lib: ["ES2022", "DOM"] } }));
    const input = [task(["src/main.tsx"], "src/main.test.tsx")];
    const out = addTsconfigForTsx(input, dir);
    expect(out.tasks[0].files).toEqual(["src/main.tsx", "tsconfig.json"]);
    expect(out.added).toEqual([0]);
  });

  it("adds tsconfig.json when jsx is set but lib lacks dom", () => {
    const dir = worktreeWith(JSON.stringify({ compilerOptions: { jsx: "react-jsx", lib: ["ES2022"] } }));
    const out = addTsconfigForTsx([task(["src/main.tsx"], "src/main.test.tsx")], dir);
    expect(out.tasks[0].files).toEqual(["src/main.tsx", "tsconfig.json"]);
    expect(out.added).toEqual([0]);
  });

  it("does not add a second copy when the task already lists tsconfig.json", () => {
    const dir = worktreeWith("{}");
    const input = [task(["src/main.tsx", "tsconfig.json"], "src/main.test.tsx")];
    const out = addTsconfigForTsx(input, dir);
    expect(out.tasks[0].files).toEqual(["src/main.tsx", "tsconfig.json"]);
    expect(out.added).toEqual([]);
  });

  it("does not add tsconfig.json to a task without a .tsx file", () => {
    const dir = worktreeWith("{}");
    const input = [task(["src/a.ts"], "src/a.test.ts")];
    const out = addTsconfigForTsx(input, dir);
    expect(out.tasks).toEqual(input);
    expect(out.added).toEqual([]);
  });

  it("adds to each task with a .tsx file and reports their 0-based indexes", () => {
    const dir = worktreeWith("{}");
    const input = [
      task(["src/a.ts"], "src/a.test.ts"),
      task(["src/main.tsx"], "src/main.test.tsx"),
      task(["src/b.ts"], "src/b.test.ts"),
      task(["src/App.tsx"], "src/App.test.tsx"),
    ];
    const out = addTsconfigForTsx(input, dir);
    expect(out.added).toEqual([1, 3]);
    expect(out.tasks[0]).toEqual(input[0]);
    expect(out.tasks[2]).toEqual(input[2]);
  });

  it("only inspects files, not test_file, when looking for a .tsx file", () => {
    const dir = worktreeWith("{}");
    const input = [task(["src/a.ts"], "src/main.test.tsx")];
    const out = addTsconfigForTsx(input, dir);
    expect(out.added).toEqual([]);
  });

  it("returns the tasks unchanged when tsconfig.json is missing", () => {
    const dir = emptyWorktree();
    const input = [task(["src/main.tsx"], "src/main.test.tsx")];
    const out = addTsconfigForTsx(input, dir);
    expect(out.tasks).toEqual(input);
    expect(out.added).toEqual([]);
  });

  it("returns the tasks unchanged when tsconfig.json cannot be parsed", () => {
    const dir = worktreeWith("{ // comment");
    const input = [task(["src/main.tsx"], "src/main.test.tsx")];
    const out = addTsconfigForTsx(input, dir);
    expect(out.tasks).toEqual(input);
    expect(out.added).toEqual([]);
  });

  it("returns the tasks unchanged when tsconfig.json is not a plain object", () => {
    for (const body of ["null", "[]", "42", '"text"']) {
      const dir = worktreeWith(body);
      const input = [task(["src/main.tsx"], "src/main.test.tsx")];
      const out = addTsconfigForTsx(input, dir);
      expect(out.tasks).toEqual(input);
      expect(out.added).toEqual([]);
    }
  });

  it("adds nothing when jsx and lib with DOM are both set", () => {
    const dir = worktreeWith(JSON.stringify({ compilerOptions: { jsx: "react-jsx", lib: ["ES2022", "DOM"] } }));
    const input = [task(["src/main.tsx"], "src/main.test.tsx")];
    const out = addTsconfigForTsx(input, dir);
    expect(out.tasks).toEqual(input);
    expect(out.added).toEqual([]);
  });

  it("adds nothing when jsx is set and lib is absent", () => {
    const dir = worktreeWith(JSON.stringify({ compilerOptions: { jsx: "react-jsx" } }));
    const input = [task(["src/main.tsx"], "src/main.test.tsx")];
    const out = addTsconfigForTsx(input, dir);
    expect(out.tasks).toEqual(input);
    expect(out.added).toEqual([]);
  });

  it("does not mutate the input array or its task objects", () => {
    const dir = worktreeWith("{}");
    const input = [task(["src/main.tsx"], "src/main.test.tsx")];
    const snapshot = JSON.parse(JSON.stringify(input));
    const out = addTsconfigForTsx(input, dir);
    expect(input).toEqual(snapshot);
    expect(out.tasks).not.toBe(input);
    expect(out.tasks[0]).not.toBe(input[0]);
  });
});

describe("detail formatters (FR173)", () => {
  it("testFileSetDetail gives one 1-based clause per change, joined by '; '", () => {
    expect(
      testFileSetDetail([
        { index: 0, from: "kit-placeholder.test.ts", to: "src/main.test.tsx" },
        { index: 2, from: "./kit-placeholder.test.ts", to: "index.test.ts" },
      ]),
    ).toBe("task 1: kit-placeholder.test.ts -> src/main.test.tsx; task 3: ./kit-placeholder.test.ts -> index.test.ts");
  });

  it("tsconfigAddedDetail gives 1-based task numbers", () => {
    expect(tsconfigAddedDetail([0, 2])).toBe("tsconfig.json added to task 1, task 3");
  });
});
