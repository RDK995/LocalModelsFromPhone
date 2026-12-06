/** M63zzzzzzzc-T2 (FR263 (3), AC262): the job page's Getting ready wording and Delete rule. */
import { describe, it, expect } from "bun:test";
import type { JobView } from "@shared/api";
import { canDelete } from "./jobDelete";
import {
  GETTING_READY_LINE,
  GETTING_READY_WAITING_LINE,
  canDeleteOnJobPage,
  gettingReadyView,
} from "./jobGettingReady";

const feature = { id: "f1", index: 0, total: 2, branch: "feature/f1" };
const made = "2026-12-02T10:00:00.000Z";
const now = new Date("2026-12-02T10:01:05.000Z");
const job = (over: Record<string, unknown> = {}) =>
  ({ state: "getting_ready", feature, created_at: made, ...over }) as Pick<JobView, "state" | "feature" | "created_at">;

describe("gettingReadyView", () => {
  it("is null for a job that is not getting_ready", () => {
    expect(gettingReadyView(job({ state: "running" }), null, now)).toBeNull();
  });
  it("is null for a getting_ready job with no feature", () => {
    expect(gettingReadyView(job({ feature: undefined }), null, now)).toBeNull();
  });
  it("says it is fitting the job to the code, with elapsed time and feature id", () => {
    expect(gettingReadyView(job(), { waiting_for_mac: false }, now)).toEqual({
      line: GETTING_READY_LINE,
      elapsed: "1m 05s",
      featureId: "f1",
    });
    expect(GETTING_READY_LINE).toBe("Getting this job ready: fitting it to the code as it is now.");
  });
  it("says waiting for the Mac when the feature is waiting", () => {
    expect(gettingReadyView(job(), { waiting_for_mac: true }, now)?.line).toBe(GETTING_READY_WAITING_LINE);
    expect(GETTING_READY_WAITING_LINE).toBe("Getting this job ready: waiting for the Mac.");
  });
  it("uses the plain line when the feature is not fetched yet", () => {
    expect(gettingReadyView(job(), null, now)?.line).toBe(GETTING_READY_LINE);
  });
});

describe("canDeleteOnJobPage", () => {
  it("is false for getting_ready even when the Mac says delete is allowed", () => {
    const j = { state: "getting_ready", actions: { delete: true } } as unknown as Pick<JobView, "state" | "actions">;
    expect(canDeleteOnJobPage(j)).toBe(false);
  });
  it("equals canDelete for other states", () => {
    for (const state of ["queued", "running", "stuck", "stopped", "ready"] as const) {
      const j = { state } as Pick<JobView, "state" | "actions">;
      expect(canDeleteOnJobPage(j)).toBe(canDelete(j));
    }
    const withActions = { state: "running", actions: { delete: true } } as unknown as Pick<JobView, "state" | "actions">;
    expect(canDeleteOnJobPage(withActions)).toBe(true);
  });
});
