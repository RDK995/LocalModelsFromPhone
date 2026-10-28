/**
 * M63c (FR109): pure feature-card content for the Features tab; no react-native.
 */

import { describe, it, expect } from "bun:test";
import type { FeatureView, JobState, JobView, Project } from "@shared/api";
import { INITIAL_OPEN_CARDS, toFeatureCards, toggleOpenCard } from "./featureCards";

const ready = (name: string): Project => ({ name, folder: `/work/${name}`, language: "typescript", state: "ready" });
const projects = [ready("a"), ready("b")];

const planJobs = [
  { title: "First", request: "do first", builds_on: [] as number[] },
  { title: "Second", request: "do second", builds_on: [1] },
  { title: "Third", request: "do third", builds_on: [1, 2] },
];

const feature = (over: Partial<FeatureView> = {}): FeatureView => ({
  id: "f1",
  project: "a",
  language: "typescript",
  description: "a feature",
  title: "Feature one",
  state: "running",
  plan: { too_big: false, title: "Feature one", jobs: planJobs, checks_text: "checks" } as unknown as FeatureView["plan"],
  plan_approved_at: "2026-10-27T10:00:00Z",
  current_job: 2,
  progress: "job 2 of 3",
  created_at: "2026-10-27T10:00:00Z",
  updated_at: "2026-10-27T10:00:00Z",
  ...over,
});

const job = (id: string, state: JobState): JobView =>
  ({
    id,
    project: "a",
    request: "r",
    state,
    waiting_for: null,
    created_at: "2026-10-27T10:00:00Z",
    updated_at: "2026-10-27T10:00:00Z",
    questions: [],
    answers: [],
    proposals: [],
    plan: null,
    queued_at: null,
    stage: null,
    current_task: null,
    checks: [],
  }) as JobView;

const run = (passed: number, total: number) => ({
  at: "2026-10-27T11:00:00Z",
  after_job: 1,
  commit: "abc",
  results: [],
  passed,
  total,
  summary: `${passed} of ${total} feature checks pass`,
});

describe("M63c-AC1: closed card content", () => {
  it("M63c-AC1 orders newest first and never names a project (FR111)", () => {
    const older = feature({ id: "old", created_at: "2026-10-26T10:00:00Z" });
    const newer = feature({ id: "new", created_at: "2026-10-27T12:00:00Z", project: "b" });
    const all = toFeatureCards([older, newer], [], null, projects);
    expect(all.map((c) => c.id)).toEqual(["new", "old"]);
    expect(all.every((c) => !("projectLabel" in c))).toBe(true);
    const filtered = toFeatureCards([older, newer], [], "a", projects);
    expect(filtered.map((c) => c.id)).toEqual(["old"]);
    expect(filtered.every((c) => !("projectLabel" in c))).toBe(true);
  });

  it("M63c-AC1 uses the description when the title is empty", () => {
    const [c] = toFeatureCards([feature({ title: "" })], [], null, projects);
    expect(c!.title).toBe("a feature");
  });

  it("M63c-AC1 bar has one part per planned job: done, running, not_started", () => {
    const f = feature({ jobs: [{ id: "j1", title: "First", outcome: "approved" }, { id: "j2", title: "Second" }] });
    const [c] = toFeatureCards([f], [], null, projects);
    expect(c!.bar).toEqual(["done", "running", "not_started"]);
  });

  it("M63c-AC1 has no bar before the plan is approved", () => {
    const [c] = toFeatureCards([feature({ plan_approved_at: undefined, state: "waiting_for_plan_approval", current_job: undefined })], [], null, projects);
    expect(c!.bar).toEqual([]);
    expect(c!.jobs).toEqual([]);
  });

  it("M63c-AC1 state words include the job number while running", () => {
    const [c] = toFeatureCards([feature()], [], null, projects);
    expect(c!.stateWords).toBe("Running, job 2 of 3");
  });

  it("M63c-AC1 checks words come from the latest run, null before any run", () => {
    const [none] = toFeatureCards([feature()], [], null, projects);
    expect(none!.checksWords).toBeNull();
    const [c] = toFeatureCards([feature({ check_runs: [run(0, 3), run(1, 3)] })], [], null, projects);
    expect(c!.checksWords).toBe("1 of 3 checks pass");
  });

  it("M63c-AC1 says waiting for you when the current job waits for the owner", () => {
    const f = feature({ jobs: [{ id: "j1", title: "First", outcome: "approved" }, { id: "j2", title: "Second" }] });
    for (const state of ["waiting_for_you", "ready_for_sign_off"] as JobState[]) {
      const [c] = toFeatureCards([f], [job("j2", state)], null, projects);
      expect(c!.waitingWords).toBe("Job 2 of 3: waiting for you");
    }
  });

  it("M63c-AC1 has no waiting line for a running current job, a missing job or no attempt", () => {
    const f = feature({ jobs: [{ id: "j1", title: "First", outcome: "approved" }, { id: "j2", title: "Second" }] });
    expect(toFeatureCards([f], [job("j2", "running")], null, projects)[0]!.waitingWords).toBeNull();
    expect(toFeatureCards([f], [], null, projects)[0]!.waitingWords).toBeNull();
    expect(toFeatureCards([feature()], [job("j2", "waiting_for_you")], null, projects)[0]!.waitingWords).toBeNull();
  });

  it("M63c-AC1 every card starts closed", () => {
    expect(INITIAL_OPEN_CARDS.size).toBe(0);
  });
});

describe("M63c-AC2: open card rows and toggling", () => {
  it("M63c-AC2 toggleOpenCard opens then closes, without changing the old set", () => {
    const opened = toggleOpenCard(INITIAL_OPEN_CARDS, "f1");
    expect(opened.has("f1")).toBe(true);
    expect(INITIAL_OPEN_CARDS.size).toBe(0);
    const closed = toggleOpenCard(opened, "f1");
    expect(closed.has("f1")).toBe(false);
  });

  it("M63c-AC2 rows follow plan order with state words and a job target for started jobs", () => {
    const f = feature({ jobs: [{ id: "j1", title: "First", outcome: "approved" }, { id: "j2", title: "Second" }] });
    const [c] = toFeatureCards([f], [job("j2", "running")], null, projects);
    expect(c!.jobs.map((r) => r.number)).toEqual([1, 2, 3]);
    expect(c!.jobs.map((r) => r.title)).toEqual(["First", "Second", "Third"]);
    expect(c!.jobs[0]).toEqual({ number: 1, title: "First", stateWords: "Approved", target: { kind: "job", jobId: "j1" } });
    expect(c!.jobs[1]!.stateWords).toBe("Running");
    expect(c!.jobs[1]!.target).toEqual({ kind: "job", jobId: "j2" });
  });

  it("M63c-AC2 a re-tried planned job targets its latest attempt", () => {
    const f = feature({
      jobs: [
        { id: "j1a", title: "First", index: 1, outcome: "stuck" },
        { id: "j1b", title: "First", index: 1 },
      ],
    });
    const [c] = toFeatureCards([f], [job("j1b", "running")], null, projects);
    expect(c!.jobs[0]!.target).toEqual({ kind: "job", jobId: "j1b" });
    expect(c!.bar[0]).toBe("running");
  });

  it("M63c-AC2 a started job missing from the polled list falls back to outcome words", () => {
    const f = feature({ jobs: [{ id: "j1", title: "First", outcome: "stuck" }, { id: "j2", title: "Second" }] });
    const [c] = toFeatureCards([f], [], null, projects);
    expect(c!.jobs[0]!.stateWords).toBe("Stuck");
    expect(c!.jobs[1]!.stateWords).toBe("Started");
  });

  it("M63c-AC2 a not-started job targets its planned request and what it builds on", () => {
    const f = feature({ jobs: [{ id: "j1", title: "First", outcome: "approved" }] });
    const [c] = toFeatureCards([f], [], null, projects);
    expect(c!.jobs[1]).toEqual({
      number: 2,
      title: "Second",
      stateWords: "Not started",
      target: { kind: "planned", request: "do second", buildsOn: "Builds on: Job 1" },
    });
    const f0 = feature({ jobs: [] });
    const [c0] = toFeatureCards([f0], [], null, projects);
    expect(c0!.jobs[0]!.target).toEqual({ kind: "planned", request: "do first", buildsOn: "Builds on: nothing" });
    expect(c0!.jobs[2]!.target).toEqual({ kind: "planned", request: "do third", buildsOn: "Builds on: Job 1, Job 2" });
  });
});
