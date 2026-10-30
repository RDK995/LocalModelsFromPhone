/** M63y-T2 (FR127, AC125): the job screen offers what the Mac says it would accept. */
import { describe, it, expect } from "bun:test";
import type { JobView, JobActionsView } from "@shared/api";
import { ServerError } from "@/api/client";
import { canDelete } from "./jobDelete";
import { confirmThrowAway, jobActions, sendBack, stuckFeatureJobLink, STUCK_FEATURE_LINE } from "./jobsScreen";

const job = (over: Partial<JobView> = {}): JobView => ({
  id: "j1", project: "demo", request: "add a footer", state: "stuck", waiting_for: null,
  created_at: "2026-01-01T00:00:00.000Z", updated_at: "2026-01-01T00:10:00.000Z",
  questions: [], answers: [], proposals: [], plan: null, queued_at: null, stage: null,
  current_task: null, checks: [], ...over,
});
const acts = (over: Partial<JobActionsView> = {}): JobActionsView => ({
  send_back: false, throw_away: false, delete: false, stop: false, resume: false, ...over,
});
const feature = { id: "f1", index: 1, total: 2, branch: "feature/f1" };
const stuckAtProposal = () =>
  job({ state: "stuck", feature, work_started: false, actions: acts({ delete: true }) });

describe("jobActions follows job.actions", () => {
  it("each flag independently", () => {
    expect(jobActions(job({ actions: acts() }))).toEqual({ stop: false, resume: false, throwAway: false, sendBack: false });
    const both = jobActions(job({ actions: acts({ send_back: true, throw_away: true }) }));
    expect(both.sendBack).toBe(true);
    expect(both.throwAway).toBe(true);
    expect(jobActions(job({ state: "ready_for_sign_off", actions: acts({ throw_away: true }) })).sendBack).toBe(false);
    expect(jobActions(job({ state: "running", actions: acts() })).stop).toBe(false);
    expect(jobActions(job({ state: "stopped", actions: acts({ resume: true }) })).resume).toBe(true);
    expect(jobActions(job({ state: "running", actions: acts({ stop: true }) })).stop).toBe(true);
  });
});

describe("canDelete follows actions.delete", () => {
  it("true for stuck at proposal; false when served false for a deletable state", () => {
    expect(canDelete(stuckAtProposal())).toBe(true);
    expect(canDelete(job({ state: "queued", actions: acts({ delete: false }) }))).toBe(false);
  });
});

describe("stuck feature job", () => {
  it("offers only delete and a link to the feature", () => {
    const j = stuckAtProposal();
    expect(jobActions(j)).toEqual({ stop: false, resume: false, throwAway: false, sendBack: false });
    expect(canDelete(j)).toBe(true);
    expect(stuckFeatureJobLink(j)).toEqual({ line: STUCK_FEATURE_LINE, featureId: "f1" });
    expect(STUCK_FEATURE_LINE).toBe(
      "This job belongs to its feature and got stuck before its work started. Open the feature to try again."
    );
  });
  it("no link otherwise", () => {
    expect(stuckFeatureJobLink(job({ state: "stuck", work_started: false }))).toBeNull();
    expect(stuckFeatureJobLink(job({ state: "stuck", feature, work_started: true }))).toBeNull();
    expect(stuckFeatureJobLink(job({ state: "running", feature, work_started: false }))).toBeNull();
  });
});

describe("a failed action shows the Mac's reason (M63y-AC3)", () => {
  const reason = "This job has no work space, so it can't be sent back.";
  const client = {
    sendBackJob: async () => { throw new ServerError("wrong_state", reason); },
    throwAwayJob: async () => { throw new ServerError("wrong_state", reason); },
  };
  it("sendBack and confirmThrowAway", async () => {
    for (const r of [await sendBack(client, "j1", "fix it"), await confirmThrowAway(client, "j1")]) {
      expect(r).toEqual({ ok: false, message: reason });
      expect((r as { message: string }).message).not.toContain("moved on");
    }
  });
});
