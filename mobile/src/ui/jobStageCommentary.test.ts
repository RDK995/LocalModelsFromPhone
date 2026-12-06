/**
 * M63q-AC3 (mobile part): the running commentary names each red/green/refactor stage of a task (FR93, FR118),
 * built from the record's task_stages.
 */

import { describe, it, expect } from "bun:test";
import type { JobView } from "@shared/api";
import { jobCommentary } from "./jobProgress";

const job = (extra: Partial<JobView> = {}): JobView => ({
  id: "j1", project: "demo", request: "shout", state: "running", waiting_for: null,
  created_at: "2026-10-25T10:00:00.000Z", updated_at: "2026-10-25T10:20:00.000Z",
  questions: [], answers: [], proposals: [], plan: null, queued_at: null, stage: null, current_task: null, checks: [],
  ...extra,
});

type Stage = { at: string; task: number; attempt: number; stage: "red" | "green" | "refactor"; result: "passed" | "failed" | "kept" | "thrown_away" | "unchanged"; detail: string };

const stage = (extra: Partial<Stage>): Stage => ({
  at: "2026-10-25T10:05:00.000Z", task: 1, attempt: 1, stage: "red", result: "passed", detail: "", ...extra,
});

describe("stage commentary (FR118, M63q-AC3)", () => {
  it("M63q-AC3: each of the seven stage results gets its exact sentence, naming the task as task + 1", () => {
    const lines = jobCommentary(
      job({
        task_stages: [
          stage({ at: "2026-10-25T10:01:00.000Z", task: 1, stage: "red", result: "passed" }),
          stage({ at: "2026-10-25T10:02:00.000Z", task: 1, stage: "red", result: "failed", detail: "the test did not fail" }),
          stage({ at: "2026-10-25T10:03:00.000Z", task: 1, stage: "green", result: "passed" }),
          stage({ at: "2026-10-25T10:04:00.000Z", task: 1, stage: "green", result: "failed", detail: "lint failed" }),
          stage({ at: "2026-10-25T10:05:00.000Z", task: 1, stage: "refactor", result: "kept" }),
          stage({ at: "2026-10-25T10:06:00.000Z", task: 1, stage: "refactor", result: "thrown_away" }),
          stage({ at: "2026-10-25T10:07:00.000Z", task: 1, stage: "refactor", result: "unchanged" }),
        ],
      })
    );
    const texts = lines.map((l) => l.text);
    expect(texts).toContain("Task 2: red, the new test fails as expected.");
    expect(texts).toContain("Task 2: red, sent back - the test did not fail.");
    expect(texts).toContain("Task 2: green, the checks pass and the task is committed.");
    expect(texts).toContain("Task 2: green, sent back - lint failed.");
    expect(texts).toContain("Task 2: refactor, the tidy-up passed every check and was kept.");
    expect(texts).toContain("Task 2: refactor, the tidy-up failed a check and was thrown away; the green commit stands.");
    expect(texts).toContain("Task 2: refactor, nothing to tidy.");
    expect(lines.length).toBe(7);
  });

  it("M63q-AC3: the example sentence for task 1 red passed, with the stage line at its own time", () => {
    const lines = jobCommentary(
      job({ task_stages: [stage({ at: "2026-10-25T10:05:00.000Z", task: 1, stage: "red", result: "passed" })] })
    );
    expect(lines).toEqual([{ at: "2026-10-25T10:05:00.000Z", text: "Task 2: red, the new test fails as expected." }]);
  });

  it("M63q-AC3: stage lines sit in the newest-first commentary with the rest of the record", () => {
    const lines = jobCommentary(
      job({
        events: [
          { at: "2026-10-25T10:00:00.000Z", kind: "created" },
          { at: "2026-10-25T10:09:00.000Z", kind: "task_committed", detail: "task 2" },
        ],
        task_stages: [
          stage({ at: "2026-10-25T10:03:00.000Z", task: 0, stage: "red", result: "passed" }),
          stage({ at: "2026-10-25T10:08:00.000Z", task: 1, stage: "green", result: "passed" }),
        ],
      })
    );
    expect(lines.map((l) => l.at)).toEqual([
      "2026-10-25T10:09:00.000Z",
      "2026-10-25T10:08:00.000Z",
      "2026-10-25T10:03:00.000Z",
      "2026-10-25T10:00:00.000Z",
    ]);
    expect(lines[0].text).toBe("Task 2 was finished and saved.");
    expect(lines[1].text).toBe("Task 2: green, the checks pass and the task is committed.");
    expect(lines[2].text).toBe("Task 1: red, the new test fails as expected.");
  });

  it("M63q-AC3: a record without task_stages gives exactly the same commentary as before", () => {
    const base = job({
      events: [
        { at: "2026-10-25T10:00:00.000Z", kind: "created" },
        { at: "2026-10-25T10:02:00.000Z", kind: "answered" },
      ],
    });
    const withEmpty = job({
      events: base.events,
      task_stages: [],
    });
    expect(jobCommentary(withEmpty)).toEqual(jobCommentary(base));
    expect(jobCommentary(base).map((l) => l.text)).toEqual([
      "Your answers were sent.",
      "The job was created.",
    ]);
  });
});
