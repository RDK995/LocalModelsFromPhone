import { describe, it, expect } from "bun:test";
import { carriableTaskOptions, isMoreContextOption } from "./taskQuestionOptions";
import { meansStop } from "./meansStop";

/**
 * M63zzzzzzz-AC3 / FR262 (3), (5): a task-question option asking for more context or more information is dropped (the server cannot
 * carry it out); "abandon / give up ... and report it as failed" and "report / mark as failed" mean stop, as "Stop the job" does.
 */
describe("task-question options that ask for more context (FR262 (3))", () => {
  it("drops this run's more-context option and keeps the rest, with the stop options meaning stop", () => {
    const options = ["Retry with a simpler implementation", "Ask for more context about the errors", "Abandon and report as failed", "Stop the job"];
    const kept = carriableTaskOptions(options, false);
    expect(kept).toEqual(["Retry with a simpler implementation", "Abandon and report as failed", "Stop the job"]);
    expect(kept.filter((x) => meansStop(x))).toEqual(["Abandon and report as failed", "Stop the job"]);
    expect(meansStop("Retry with a simpler implementation")).toBe(false);
  });

  it("recognises each more-context phrasing", () => {
    for (const o of ["Ask for more context about the errors", "Request more information about the failure", "Ask for more details about the task", "Get more context"]) {
      expect(isMoreContextOption(o)).toBe(true);
    }
  });

  it("drops more-context and more-information variants", () => {
    const options = ["Gather more information about the failing test", "Give me more context", "Request more details about the task", "Look up more info about the errors"];
    expect(carriableTaskOptions(options, false)).toEqual([]);
  });

  it("keeps options that are not requests for more context", () => {
    for (const o of ["Retry with a simpler implementation", "Try a different approach", "Stop the job", "Split this task into smaller tasks", "Try once more with a note"]) {
      expect(isMoreContextOption(o)).toBe(false);
    }
  });
});

describe("abandon / give up / report or mark as failed means stop (FR262 (3))", () => {
  it("matches the four new phrasings", () => {
    for (const o of ["Abandon and report as failed", "Give up and report it as failed", "Report as failed", "Mark as failed"]) {
      expect(meansStop(o)).toBe(true);
    }
  });

  it("matches the object-carrying and punctuated variants", () => {
    for (const o of ["Abandon the task and report it as failed.", "  give up this job and report as failed!  ", "Report the job as failed", "Mark this task as failed"]) {
      expect(meansStop(o)).toBe(true);
    }
  });

  it("does not match options that only mention failure", () => {
    for (const o of ["Report the failure to the owner", "Retry and mark the test as failed", "Abandon the approach and try another"]) {
      expect(meansStop(o)).toBe(false);
    }
  });
});
