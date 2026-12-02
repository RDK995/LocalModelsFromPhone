import { describe, it, expect } from "bun:test";
import { JobScheduler } from "./jobQueue";
import type { Job, JobStore } from "./jobStore";

/**
 * M63zzzzzzza-T3b / FR263 (4): a stopped job that never started (its record shows only being made and stopped, no stage was ever set
 * by a start and it has no worktree, e.g. one stopped while getting_ready) does not hold the queue; a stopped job that did start still holds it, as before.
 */

const job = (id: string, fields: Partial<Job>): Job => ({ id, project: "demo", events: [{ at: "t", kind: "created" }], ...fields }) as unknown as Job;
/** The events of a job that was made, asked its questions, approved and queued, then stopped: it got past getting ready. */
const pastGettingReady = [
  { at: "t", kind: "created" },
  { at: "t", kind: "questions_asked" },
  { at: "t", kind: "approved" },
  { at: "t", kind: "stopped" },
];

function schedulerOver(jobs: Job[]): { scheduler: JobScheduler; started: string[] } {
  const started: string[] = [];
  const store = { list: () => jobs, save: () => {} } as unknown as JobStore;
  return { scheduler: new JobScheduler(store, "start_at_once", (j) => started.push(j.id)), started };
}

const queued = job("later", { state: "queued", queued_at: new Date(0).toISOString(), stage: null, worktree: null });
const worktree = { path: "/tmp/wt", branch: "job/x", base_commit: "abc" };

describe("a stopped job that never started does not hold the queue (M63zzzzzzza-T3b)", () => {
  it("a stopped job with no stage and no worktree (stopped while getting ready) lets a later queued job start", () => {
    const { scheduler, started } = schedulerOver([job("never", { state: "stopped", stage: null, worktree: null, events: [{ at: "t", kind: "created" }, { at: "t", kind: "stopped" }] }), queued]);
    expect(scheduler.kick()).toBe("later");
    expect(started).toEqual(["later"]);
    expect(scheduler.waitingBecause("later")).toBeNull();
  });

  it("a stopped job that started (stage set, worktree made) still holds the queue", () => {
    const { scheduler, started } = schedulerOver([job("ran", { state: "stopped", stage: "planning", worktree }), queued]);
    expect(scheduler.kick()).toBeNull();
    expect(started).toEqual([]);
    expect(scheduler.waitingBecause("later")).toBe("job ran (demo) is stopped");
  });

  it("a stopped job that started but was stopped before its worktree was made (stage set, no worktree) still holds the queue", () => {
    const { scheduler, started } = schedulerOver([job("early", { state: "stopped", stage: "checking", worktree: null, events: pastGettingReady }), queued]);
    expect(scheduler.kick()).toBeNull();
    expect(started).toEqual([]);
  });

  it("a stopped job whose record shows it got past getting ready still holds the queue, even with no stage or worktree", () => {
    const { scheduler, started } = schedulerOver([job("past", { state: "stopped", stage: null, worktree: null, events: pastGettingReady }), queued]);
    expect(scheduler.kick()).toBeNull();
    expect(started).toEqual([]);
  });
});
