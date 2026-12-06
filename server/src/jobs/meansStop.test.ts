import { describe, it, expect } from "bun:test";
import { meansStop } from "./meansStop";

/** M63zzzzzzh-AC2 / FR245 (2): a task-question option that means "stop the job" is recognised by a fixed rule. */
describe("meansStop", () => {
  it("matches options that mean stop", () => {
    for (const o of ["Cancel the task for now", "Give up", "Abort the job", "Stop the job", "Stop", "  stop THE job.  ", "Quit it now!", "End this work entirely", "Halt the attempt", "Abandon the task"]) {
      expect(meansStop(o)).toBe(true);
    }
  });
  it("does not match options that only start with a stop word", () => {
    for (const o of ["Stop using the test file", "End the loop guard early by rewriting", "Restart with simpler test expectations", "Skip the test file and only modify App.tsx", "Manually review the current code first", ""]) {
      expect(meansStop(o)).toBe(false);
    }
  });
});
