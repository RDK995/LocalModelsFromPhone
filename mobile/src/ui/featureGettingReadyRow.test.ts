/**
 * M63zzzzzzzc (FR263 (1), AC262): a feature whose current job is getting_ready
 * shows "Getting ready" on its job row (feature screen, Features tab card) and
 * on the Jobs tab line.
 */

import { describe, it, expect } from "bun:test";
import type { FeatureView, JobView } from "@shared/api";
import { featureJobRows } from "./featurePlan";
import { toFeatureCards } from "./featureCards";
import { toJobRows } from "./jobsScreen";

const feat = (jobs: unknown[]): FeatureView =>
  ({
    id: "f1",
    project: "a",
    language: "typescript",
    description: "a feature",
    title: "Feature one",
    state: "running",
    plan: { too_big: false, title: "Feature one", jobs: [{ title: "First", request: "do first", builds_on: [] }], checks_text: "checks" },
    plan_approved_at: "2026-10-27T10:00:00Z",
    current_job: 1,
    progress: "job 1 of 1",
    jobs,
    created_at: "2026-10-27T10:00:00Z",
    updated_at: "2026-10-27T10:00:00Z",
  }) as unknown as FeatureView;

const gettingReady = (id: string): JobView =>
  ({ id, project: "a", request: "r", state: "getting_ready", waiting_for: null, created_at: "2026-10-27T10:00:00Z", updated_at: "2026-10-27T10:00:00Z", questions: [], answers: [], proposals: [], plan: null, queued_at: null, stage: null, current_task: null, checks: [] }) as unknown as JobView;

describe("getting_ready job label (FR263 (1))", () => {
  it("feature screen row says Getting ready when the polled job is getting_ready", () => {
    const f = feat([{ id: "j1", title: "First", index: 1 }]);
    const rows = featureJobRows(f, new Map([["j1", gettingReady("j1")]]));
    expect(rows[0]!.state).toBe("Getting ready");
    expect(rows[0]!.label).toBe("Job 1: First — Getting ready");
  });

  it("Features tab card job row says Getting ready", () => {
    const f = feat([{ id: "j1", title: "First", index: 1 }]);
    const cards = toFeatureCards([f], [gettingReady("j1")], null, []);
    expect(cards[0]!.jobs[0]!.stateWords).toBe("Getting ready");
  });

  it("Jobs tab line says Getting ready", () => {
    expect(toJobRows([gettingReady("j1")])[0]!.stateLabel).toBe("Getting ready");
  });

  it("before any polled job and with no outcome, the feature screen row says In progress", () => {
    const f = feat([{ id: "j1", title: "First", index: 1 }]);
    expect(featureJobRows(f)[0]!.state).toBe("In progress");
  });
});
