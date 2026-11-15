import { describe, it, expect } from "bun:test";
import { planNoTestFileStopReason } from "./planNoTestFileStop";

const none = (n: number) => `Task ${n} has no test_file. Give task ${n} a test_file: the unit test file for its change, separate from its files.`;
const reply = JSON.stringify({ tasks: [{ goal: "g", files: ["src/App.tsx", "src/App.test.tsx"], scenarios: [] }] });

describe("planNoTestFileStopReason (FR238 (2))", () => {
  it("names the task and its files when every reason is a missing test_file", () => {
    expect(planNoTestFileStopReason([none(1)], reply)).toBe(
      "The server could not work out a test file for task 1 (files: src/App.tsx, src/App.test.tsx), and the model's plan form cannot carry one, so the plan was not sent back."
    );
  });
  it("says unknown when the files cannot be read from the reply", () => {
    expect(planNoTestFileStopReason([none(2)], "not json")).toContain("(files: unknown)");
  });
  it("returns null for a mix or another reason", () => {
    expect(planNoTestFileStopReason([none(1), "Task 1 lists 3 files"], reply)).toBeNull();
    expect(planNoTestFileStopReason(["The plan is not JSON"], reply)).toBeNull();
    expect(planNoTestFileStopReason([], reply)).toBeNull();
  });
});
