/**
 * M51zzzg-T1: the progress pop-up's button rule and running commentary (FR93), as pure logic.
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "fs";
import { join } from "path";
import type { JobState, JobView } from "@shared/api";
import { jobCommentary, progressButtonShown } from "./jobProgress";

const ALL_STATES: JobState[] = [
  "clarifying", "waiting_for_you", "queued", "running", "stuck", "ready_for_sign_off",
  "approved", "stopped", "interrupted", "not_agreed", "thrown_away",
];

const job = (extra: Partial<JobView> = {}): JobView => ({
  id: "j1", project: "demo", request: "shout", state: "running", waiting_for: null,
  created_at: "2026-10-25T10:00:00.000Z", updated_at: "2026-10-25T10:20:00.000Z",
  questions: [], answers: [], proposals: [], plan: null, queued_at: null, stage: null, current_task: null, checks: [],
  ...extra,
});

const fixture = (): JobView =>
  job({
    stage: "working",
    current_task: 1,
    plan: { at: "2026-10-25T10:05:00.000Z", tasks: [{}, {}, {}] },
    questions: [{ text: "Which?", options: [] }],
    events: [
      { at: "2026-10-25T10:00:00.000Z", kind: "created" },
      { at: "2026-10-25T10:01:00.000Z", kind: "questions_asked", detail: "2 question(s)" },
      { at: "2026-10-25T10:02:00.000Z", kind: "answered" },
      { at: "2026-10-25T10:03:00.000Z", kind: "some_new_kind", detail: "extra detail" },
      { at: "2026-10-25T10:12:00.000Z", kind: "task_retry", detail: "task 2: trying again" },
    ],
    checks: [
      { at: "2026-10-25T10:10:00.000Z", task: 1, check: "unit_tests", command: "bun test", exit_status: 1, output: "BIG OUTPUT" },
      { at: "2026-10-25T10:15:00.000Z", task: 1, check: "unit_tests", command: "bun test", exit_status: 0, output: "ok" },
    ],
  });

describe("progress button rule (FR93)", () => {
  it("M51zzzg-AC1: the state line is a button only while clarifying or running", () => {
    expect(ALL_STATES.length).toBe(11);
    for (const s of ALL_STATES) expect(progressButtonShown(s)).toBe(s === "clarifying" || s === "running");
  });
});

describe("running commentary (FR93)", () => {
  it("M51zzzg-AC2: plain sentences, newest first, with exact texts", () => {
    const lines = jobCommentary(fixture());
    expect(lines.map((l) => l.at)).toEqual([
      "2026-10-25T10:20:00.000Z",
      "2026-10-25T10:15:00.000Z",
      "2026-10-25T10:12:00.000Z",
      "2026-10-25T10:10:00.000Z",
      "2026-10-25T10:03:00.000Z",
      "2026-10-25T10:02:00.000Z",
      "2026-10-25T10:01:00.000Z",
      "2026-10-25T10:00:00.000Z",
    ]);
    expect(lines[0].text).toBe("Now: working on task 2 of 3.");
    expect(lines[1].text).toBe("Task 2: ran the unit tests (bun test) — passed.");
    expect(lines[2].text).toBe("Trying the task again: task 2: trying again.");
    expect(lines[3].text).toBe("Task 2: ran the unit tests (bun test) — failed (exit 1).");
    expect(lines[4].text).toBe("Some new kind: extra detail.");
    expect(lines[6].text).toBe("The AI asked you 2 questions.");
    for (const l of lines) {
      expect(l.text).toMatch(/^[A-Z].*\.$/s);
      expect(l.text).not.toContain("_");
      expect(l.text).not.toContain("BIG OUTPUT");
    }
  });

  it("M51zzzg-AC2: reading the commentary leaves the job unchanged", () => {
    const j = fixture();
    const before = structuredClone(j);
    jobCommentary(j);
    expect(j).toEqual(before);
  });

  it("M51zzzg-AC2: no model call, no network, no client in the source", () => {
    const src = readFileSync(join(import.meta.dir, "jobProgress.ts"), "utf8");
    expect(src).not.toContain("fetch(");
    expect(src).not.toContain("api/client");
    expect(src.toLowerCase()).not.toContain("ollama");
  });

  it("M51zzzg-AC2: an older record with no optional fields gives a result without throwing", () => {
    const lines = jobCommentary(job());
    expect(Array.isArray(lines)).toBe(true);
  });

  it("M51zzzg-AC2: record sections tell what no event tells, once", () => {
    const lines = jobCommentary(
      job({
        decisions: [{ kind: "send_back", at: "2026-10-25T10:30:00.000Z", note: "fix it" }],
        task_splits: [{ at: "2026-10-25T10:25:00.000Z", task: 0, original: {}, into: [{}, {}] }],
        locked_check_send_backs: [{ at: "2026-10-25T10:26:00.000Z", task: 0, scenario: "s", reason: "bad", output: "", worker_reason: "", replaced_files: [], discarded_commits: [] }],
      })
    );
    expect(lines.map((l) => l.text)).toEqual([
      "You sent the job back for changes: fix it.",
      "The locked check code for task 1 was sent back to be rewritten: bad.",
      "Task 1 was split into 2 smaller tasks.",
    ]);
  });
});

describe("automatically added packages (FR255)", () => {
  const autoRequest = {
    n: 1, at: "2026-10-25T10:05:00.000Z", task: 0, registry: "npm" as const, package: "left-pad", version: "1.3.0",
    reason: "pads strings", decision: { kind: "auto_allowed" as const, at: "2026-10-25T10:06:00.000Z" }, install: null,
  };

  it("the event line says the package was added automatically, with its detail", () => {
    const lines = jobCommentary(
      job({ events: [{ at: "2026-10-25T10:06:00.000Z", kind: "package_auto_allowed", detail: "left-pad 1.3.0" }] })
    );
    expect(lines.map((l) => l.text)).toEqual(["The package was added automatically: left-pad 1.3.0."]);
  });

  it("the fallback line for an auto-allowed request says it was added automatically, not left unanswered", () => {
    const lines = jobCommentary(job({ package_requests: [autoRequest] }));
    const texts = lines.map((l) => l.text);
    expect(texts).toContain("The package left-pad was added automatically.");
    expect(texts.some((t) => t.includes("left unanswered"))).toBe(false);
  });
});

describe("task question answered (FR256)", () => {
  it("the answered event line names the chosen option in its detail", () => {
    const lines = jobCommentary(
      job({ events: [{ at: "2026-10-25T10:07:00.000Z", kind: "task_question_answered", detail: "task 2: Tailwind v3" }] })
    );
    expect(lines.some((l) => l.text.includes("Tailwind v3"))).toBe(true);
  });
});

describe("carried on without an answer (FR257)", () => {
  it("the event line says the owner carried on without an answer", () => {
    const lines = jobCommentary(
      job({ events: [{ at: "2026-10-25T10:08:00.000Z", kind: "carried_on_without_answer", detail: "package" }] })
    );
    expect(lines.some((l) => l.text.includes("You carried on without an answer"))).toBe(true);
  });
});
