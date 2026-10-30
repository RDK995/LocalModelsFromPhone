import { describe, it, expect } from "bun:test";
import { jobActionRefusal, jobActionsView, MAX_SEND_BACKS, SETUP_LIMIT_REASON_PREFIX } from "./jobActions";
import type { Job } from "./jobStore";

// FR127: the one rule set behind the refusals and the served `actions`.
const worktree = { path: "/w", branch: "b", base_commit: "c" };
function job(over: Record<string, unknown>): Job {
  return { id: "j", state: "queued", worktree: null, frozen_checks: null, events: [], decisions: [], stuck: null, deleted_at: undefined, ...over } as unknown as Job;
}
const sendBacks = (n: number) => Array.from({ length: n }, () => ({ kind: "send_back", at: "t", note: "n" }));
const frozen = { checks: [] };

describe("jobActionsView (FR127)", () => {
  it("a running job can only be stopped", () => {
    expect(jobActionsView(job({ state: "running", worktree }))).toEqual({ send_back: false, throw_away: false, delete: false, stop: true, resume: false });
  });
  it("a job that has not started can only be deleted", () => {
    for (const state of ["clarifying", "waiting_for_you", "queued"]) {
      expect(jobActionsView(job({ state }))).toEqual({ send_back: false, throw_away: false, delete: true, stop: false, resume: false });
    }
  });
  it("a started job waiting for the owner cannot be deleted", () => {
    expect(jobActionsView(job({ state: "waiting_for_you", worktree })).delete).toBe(false);
  });
  it("a stuck job with a work space and frozen checks can be sent back, thrown away and deleted", () => {
    expect(jobActionsView(job({ state: "stuck", worktree, frozen_checks: frozen }))).toEqual({ send_back: true, throw_away: true, delete: true, stop: false, resume: false });
  });
  it("a stuck job with a work space but no frozen checks can only be thrown away or deleted", () => {
    expect(jobActionsView(job({ state: "stuck", worktree }))).toEqual({ send_back: false, throw_away: true, delete: true, stop: false, resume: false });
  });
  it("a job sent back the limit number of times cannot be sent back again", () => {
    const sent = job({ state: "ready_for_sign_off", worktree, decisions: sendBacks(MAX_SEND_BACKS) });
    expect(jobActionRefusal(sent, "send_back")?.code).toBe("send_back_limit");
    expect(jobActionsView(sent).send_back).toBe(false);
    expect(jobActionsView(job({ state: "ready_for_sign_off", worktree, decisions: sendBacks(MAX_SEND_BACKS - 1) })).send_back).toBe(true);
  });
  it("an interrupted or stopped job can be resumed and thrown away", () => {
    for (const state of ["interrupted", "stopped"]) {
      const view = jobActionsView(job({ state }));
      expect(view.resume).toBe(true);
      expect(view.throw_away).toBe(true);
    }
  });
  it("a stuck job with no work space is refused send back and throw away in plain words; delete is allowed", () => {
    const stuck = job({ state: "stuck" });
    for (const action of ["send_back", "throw_away"] as const) {
      const refusal = jobActionRefusal(stuck, action)!;
      expect(refusal.code).toBe("wrong_state");
      expect(refusal.reason).toContain("stuck before its work space was made");
      expect(refusal.reason).toContain("Delete it instead");
      expect(refusal.reason).toContain("sign-off");
    }
    expect(jobActionRefusal(stuck, "send_back")?.reason).toBe(
      "This job got stuck before its work space was made, so there is no work to send back; only a job that is ready for sign-off, or stuck after its work started, can be sent back. Delete it instead, or if it belongs to a feature, try again from the feature.",
    );
    expect(jobActionRefusal(stuck, "throw_away")?.reason).toBe(
      "This job got stuck before its work space was made, so there is no work to throw away; only a job that is ready for sign-off, or stuck after its work started, can be thrown away. Delete it instead, or if it belongs to a feature, try again from the feature.",
    );
    expect(jobActionsView(stuck)).toEqual({ send_back: false, throw_away: false, delete: true, stop: false, resume: false });
  });
  it("a refused start or a setup-limited stuck job with no work space can still be thrown away", () => {
    expect(jobActionRefusal(job({ state: "stuck", events: [{ at: "t", kind: "start_refused" }] }), "throw_away")).toBeNull();
    expect(jobActionRefusal(job({ state: "stuck", stuck: { reason: `${SETUP_LIMIT_REASON_PREFIX}10 minutes` } }), "throw_away")).toBeNull();
  });
  it("keeps the old reasons", () => {
    expect(jobActionRefusal(job({ state: "queued" }), "throw_away")?.reason).toBe("The job is queued; it cannot be thrown away.");
    expect(jobActionRefusal(job({ state: "queued" }), "send_back")?.reason).toBe("The job is queued; it can be sent back only when it is ready for sign-off or stuck.");
    expect(jobActionRefusal(job({ state: "stuck", worktree }), "send_back")?.reason).toBe("The job got stuck before its checks were frozen; it can only be thrown away.");
    expect(jobActionRefusal(job({ state: "running" }), "resume")?.reason).toBe("The job is running; only an interrupted or stopped job can be resumed.");
    expect(jobActionRefusal(job({ state: "queued" }), "stop")?.reason).toBe("The job is queued; only a running job can be stopped.");
    expect(jobActionRefusal(job({ state: "approved" }), "delete")?.reason).toBe("The job is approved; only a job that has not started or has ended can be deleted.");
    expect(jobActionRefusal(job({ state: "stuck", deleted_at: "t" }), "delete")?.reason).toBe("The job was already deleted.");
  });
});
