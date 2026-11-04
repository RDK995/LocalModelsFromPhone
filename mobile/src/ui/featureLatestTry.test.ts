/**
 * M63zh (FR133): each planned job shows once, as its latest try; earlier tries
 * are listed under it; a job screen can say it is an earlier try. Pure logic.
 */

import { describe, it, expect } from "bun:test";
import type { FeatureView, JobState, JobView } from "@shared/api";
import { earlierTryOf, featureJobRows } from "./featurePlan";
import { toFeatureCards } from "./featureCards";

const planJobs = [
  { title: "First", request: "do first", builds_on: [] as number[] },
  { title: "Second", request: "do second", builds_on: [1] },
  { title: "Third", request: "do third", builds_on: [1, 2] },
];

const feat = (over: Partial<FeatureView> = {}): FeatureView =>
  ({
    id: "f1",
    project: "a",
    language: "typescript",
    description: "a feature",
    title: "Feature one",
    state: "running",
    plan: { too_big: false, title: "Feature one", jobs: planJobs, checks_text: "checks" },
    plan_approved_at: "2026-10-27T10:00:00Z",
    current_job: 1,
    progress: "job 1 of 3",
    created_at: "2026-10-27T10:00:00Z",
    updated_at: "2026-10-27T10:00:00Z",
    ...over,
  }) as unknown as FeatureView;

const job = (id: string, state: JobState): JobView =>
  ({ id, project: "a", request: "r", state, waiting_for: null, created_at: "2026-10-27T10:00:00Z", updated_at: "2026-10-27T10:00:00Z", questions: [], answers: [], proposals: [], plan: null, queued_at: null, stage: null, current_task: null, checks: [] }) as JobView;

const req = (index: number, job_id: string, at: string) =>
  ({ index, job_id, planned_request: "p", request_rewrite: { outcome: "rewritten" }, handoff_note: "", at }) as const;

const twoTries = () =>
  feat({
    jobs: [
      { id: "j1a", title: "First", index: 1, outcome: "stuck", stopped_reason: "Stuck: the build failed.", ended_at: "2026-10-27T10:30:00Z" },
      { id: "j1b", title: "First", index: 1 },
    ],
    job_requests: [req(1, "j1a", "2026-10-27T10:05:00Z"), req(1, "j1b", "2026-10-27T11:00:00Z")],
    check_runs: [
      { at: "a", after_job: 1, commit: "c", results: [], passed: 1, total: 4, summary: "" },
      { at: "b", after_job: 1, commit: "c", results: [], passed: 3, total: 4, summary: "" },
    ],
  } as Partial<FeatureView>);

describe("M63zh-AC1: one row per planned job", () => {
  it("M63zh-AC1 shows job 1 once as its latest try with the live state and no earlier keys when single", () => {
    const polled = new Map([["j1b", job("j1b", "running")]]);
    const rows = featureJobRows(twoTries(), polled);
    expect(rows.length).toBe(1);
    expect(rows[0]!.id).toBe("j1b");
    expect(rows[0]!.state).toBe("Running");
    expect(rows[0]!.label).toBe("Job 1: First — Running");
    const single = featureJobRows(feat({ jobs: [{ id: "x", title: "X" }] }));
    expect("earlier" in single[0]!).toBe(false);
    expect("earlierLine" in single[0]!).toBe(false);
    expect(single[0]!.state).toBe("In progress");
  });

  it("M63zh-AC1 orders rows by number and uses outcome words when not polled", () => {
    const f = feat({
      jobs: [
        { id: "a", title: "A", index: 2, outcome: "approved" },
        { id: "b", title: "B", index: 1, outcome: "stuck" },
      ],
    });
    expect(featureJobRows(f).map((r) => [r.number, r.id, r.state])).toEqual([
      [1, "b", "Stuck"],
      [2, "a", "Approved"],
    ]);
  });

  it("M63zh-AC1 card has one row for job 1 from the running second try, bar counts it once, counts from the last run", () => {
    const polled = [job("j1b", "running")];
    const [c] = toFeatureCards([twoTries()], polled, null, [{ name: "a", folder: "/w/a", language: "typescript", state: "ready" }]);
    expect(c!.jobs.filter((r) => r.number === 1).length).toBe(1);
    expect(c!.jobs[0]!.stateWords).toBe("Running");
    expect(c!.jobs[0]!.stateWords).not.toBe("Stuck");
    expect(c!.jobs[0]!.target).toEqual({ kind: "job", jobId: "j1b" });
    expect(c!.bar).toEqual(["running", "not_started", "not_started"]);
    expect(c!.checksWords).toBe("3 of 4 checks pass");
  });

  it("M63zh-AC1 waiting words use the plan length", () => {
    const polled = [job("j1b", "waiting_for_you")];
    const [c] = toFeatureCards([twoTries()], polled, null, [{ name: "a", folder: "/w/a", language: "typescript", state: "ready" }]);
    expect(c!.waitingWords).toBe("Job 1 of 3: waiting for you");
  });
});

describe("M63zh-AC2: earlier tries list", () => {
  it("M63zh-AC2 one earlier try: singular line, state, when, why, id", () => {
    const [row] = featureJobRows(twoTries());
    expect(row!.earlierLine).toBe("1 earlier try");
    expect(row!.earlier).toEqual([
      { id: "j1a", state: "Stuck", when: "Ran 2026-10-27 10:05", why: "Stuck: the build failed." },
    ]);
  });

  it("M63zh-AC2 several earlier tries: plural line, oldest first, live state, fallbacks", () => {
    const f = feat({
      jobs: [
        { id: "a", title: "A", index: 1, outcome: "thrown_away", ended_at: "2026-10-27T12:00:00Z" },
        { id: "b", title: "A", index: 1, outcome: "stuck" },
        { id: "c", title: "A", index: 1 },
        { id: "d", title: "A", index: 1 },
      ],
      job_requests: [req(1, "b", "2026-10-27T13:00:00Z")],
    } as Partial<FeatureView>);
    const [row] = featureJobRows(f, new Map([["c", job("c", "interrupted")]]));
    expect(row!.id).toBe("d");
    expect(row!.earlierLine).toBe("3 earlier tries");
    expect(row!.earlier).toEqual([
      { id: "a", state: "Thrown away", when: "Ended 2026-10-27 12:00", why: "Thrown away." },
      { id: "b", state: "Stuck", when: "Ran 2026-10-27 13:00", why: "Stuck." },
      { id: "c", state: "Interrupted", when: "", why: "" },
    ]);
  });
});

describe("M63zh-AC3: an earlier try says so", () => {
  it("M63zh-AC3 is null for the latest try and for an unknown id", () => {
    expect(earlierTryOf(twoTries(), "j1b")).toBeNull();
    expect(earlierTryOf(twoTries(), "nope")).toBeNull();
  });

  it("M63zh-AC3 gives the line, latest id and latest state for an earlier try", () => {
    expect(earlierTryOf(twoTries(), "j1a")).toEqual({ line: "An earlier try of job 1", latestId: "j1b", latestState: "In progress" });
    const polled = new Map([["j1b", job("j1b", "running")]]);
    expect(earlierTryOf(twoTries(), "j1a", polled)?.latestState).toBe("Running");
  });
});
