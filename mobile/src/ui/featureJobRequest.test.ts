/**
 * M62-T3: the planned request line on a feature job's screen (FR105). Shown
 * beneath the rewritten request only when the job's questions or scenarios
 * reach the owner, and only when the planned text differs from the request.
 */

import { describe, it, expect } from "bun:test";
import type { JobView } from "@shared/api";
import { plannedRequestLine } from "@/ui/featureJobRequest";

const featureJob = (over: Partial<JobView> = {}): JobView =>
  ({
    id: "j1",
    project: "demo",
    request: "Rewritten: add a footer with the year",
    planned_request: "Add a footer showing the current year",
    feature: { id: "f1", index: 2, total: 3, branch: "feature/footer" },
    ...over,
  }) as JobView;

describe("M62-AC4: plannedRequestLine", () => {
  it("returns the planned line for a feature job with a different planned request when the owner is reached", () => {
    expect(plannedRequestLine(featureJob(), true)).toBe(
      "Planned: Add a footer showing the current year",
    );
  });

  it("returns null when the owner is not reached yet", () => {
    expect(plannedRequestLine(featureJob(), false)).toBeNull();
  });

  it("returns null for a job that was not made by a feature", () => {
    const single = featureJob({ feature: undefined });
    expect(plannedRequestLine(single, true)).toBeNull();
  });

  it("returns null when the planned request equals the request (fallback)", () => {
    const fallback = featureJob({
      request: "Add a footer showing the current year",
      planned_request: "Add a footer showing the current year",
    });
    expect(plannedRequestLine(fallback, true)).toBeNull();
  });

  it("ignores surrounding whitespace when comparing with the request", () => {
    const padded = featureJob({
      request: "Add a footer showing the current year  ",
      planned_request: " Add a footer showing the current year",
    });
    expect(plannedRequestLine(padded, true)).toBeNull();
  });

  it("returns null when planned_request is absent or empty", () => {
    expect(plannedRequestLine(featureJob({ planned_request: undefined }), true)).toBeNull();
    expect(plannedRequestLine(featureJob({ planned_request: "" }), true)).toBeNull();
    expect(plannedRequestLine(featureJob({ planned_request: "   " }), true)).toBeNull();
  });
});
