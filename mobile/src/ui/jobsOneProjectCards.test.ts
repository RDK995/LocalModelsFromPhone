/**
 * M63g-AC3 (FR111, FR109): feature cards never name a project; the rest of
 * the card content is unchanged. Pure content; no react-native.
 */

import { describe, it, expect } from "bun:test";
import type { FeatureView, JobState, JobView, Project } from "@shared/api";
import { toFeatureCards } from "./featureCards";

const ready = (name: string): Project => ({ name, folder: `/work/${name}`, language: "typescript", state: "ready" });
const projects = [ready("a"), ready("b")];

const planJobs = [
  { title: "First", request: "do first", builds_on: [] as number[] },
  { title: "Second", request: "do second", builds_on: [1] },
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
  progress: "job 2 of 2",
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

describe("M63g-AC3: feature cards never name a project (FR111)", () => {
  it("M63g-AC3: no card has a projectLabel key under All or under a project", () => {
    const features = [feature({ id: "old" }), feature({ id: "new", project: "b", created_at: "2026-10-27T12:00:00Z" })];
    for (const filter of [null, "a", "b"]) {
      const cards = toFeatureCards(features, [], filter, projects);
      expect(cards.length).toBeGreaterThan(0);
      for (const card of cards) {
        expect("projectLabel" in card).toBe(false);
      }
    }
  });

  it("M63g-AC3: the card keeps its title, request, bar, state, checks, waiting line and job rows", () => {
    const f = feature({ id: "f1", project: "b" });
    const [card] = toFeatureCards([f], [job("j1", "running")], null, projects);
    expect(card).toBeDefined();
    expect(Object.keys(card!).sort()).toEqual(
      ["bar", "checksWords", "id", "jobs", "request", "stateWords", "title", "waitingWords"].sort(),
    );
    expect(card!.title).toBe("Feature one");
    expect(card!.request).toBe("a feature");
    expect(card!.bar.length).toBe(2);
    expect(card!.jobs.length).toBe(2);
  });
});
