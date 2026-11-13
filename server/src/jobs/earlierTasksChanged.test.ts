import { describe, expect, test } from "bun:test";
import { earlierTaskListsFile, earlierTasksChangedFile } from "./redRules";

describe("already-done trigger widened (FR224)", () => {
  test("a file changed by earlier commits that is one of the task's files counts, listed or not", () => {
    expect(earlierTasksChangedFile(["src/b.ts", "src/a.ts"], ["./src/b.ts"])).toBe(true);
  });
  test("no changed file among the task's files does not count", () => {
    expect(earlierTasksChangedFile(["src/a.ts"], ["src/b.ts"])).toBe(false);
    expect(earlierTasksChangedFile([], ["src/b.ts"])).toBe(false);
  });
  test("earlierTaskListsFile keeps its listed-file meaning", () => {
    const tasks = [{ files: ["src/a.ts"] }, { files: ["src/b.ts"] }];
    expect(earlierTaskListsFile(tasks, 1)).toBe(false);
  });
});
