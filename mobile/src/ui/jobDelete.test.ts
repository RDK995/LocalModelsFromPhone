/**
 * Behavioural tests for the phone's job delete logic (FR96): fake clients
 * record calls, and a fake "ask" stands in for the confirmation dialog.
 */

import { describe, it, expect } from "bun:test";
import type { JobState, JobView, Project } from "@shared/api";
import { ServerError } from "@/api/client";
import { canCancel } from "@/ui/jobsScreen";
import { filterJobsByProject } from "@/ui/jobsProjectFilter";
import {
  DELETABLE_STATES,
  DELETE_JOB_PROMPT,
  JOB_DELETED_MESSAGE,
  JOB_GONE_MESSAGE,
  canDelete,
  confirmDeleteDead,
  confirmDeleteJob,
  deleteDeadMessage,
  deleteDeadPrompt,
  jobDeletedView,
  loadJob,
  withoutJobs,
} from "@/ui/jobDelete";

const job = (over: Partial<JobView> = {}): JobView => ({
  id: "j1",
  project: "demo",
  request: "add a footer",
  state: "stopped",
  waiting_for: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:10:00.000Z",
  questions: [],
  answers: [],
  proposals: [],
  plan: null,
  queued_at: null,
  stage: null,
  current_task: null,
  checks: [],
  ...over,
});

const asker = (...answers: boolean[]) => {
  const prompts: string[] = [];
  const ask = async (prompt: string) => {
    prompts.push(prompt);
    return answers[prompts.length - 1] ?? false;
  };
  return { ask, prompts };
};

const jobClient = (...results: Array<JobView | Error>) => {
  const calls: Array<[string, boolean | undefined]> = [];
  return {
    calls,
    deleteJob: async (id: string, confirmReply?: boolean) => {
      calls.push([id, confirmReply]);
      const r = results[calls.length - 1];
      if (r instanceof Error) throw r;
      return r as JobView;
    },
  };
};

const deadClient = (...results: Array<{ deleted: number; ids: string[] } | Error>) => {
  const calls: Array<[string | null, boolean | undefined]> = [];
  return {
    calls,
    deleteDeadJobs: async (project: string | null, confirmReply?: boolean) => {
      calls.push([project, confirmReply]);
      const r = results[calls.length - 1];
      if (r instanceof Error) throw r;
      return r as { deleted: number; ids: string[] };
    },
  };
};

describe("canDelete (FR96)", () => {
  const yes: JobState[] = ["clarifying", "waiting_for_you", "queued", "stuck", "stopped", "thrown_away", "not_agreed"];
  const no: JobState[] = ["running", "ready_for_sign_off", "approved", "interrupted"];

  it("M51zzzj-AC1: true for the seven deletable states and false for the other four", () => {
    for (const state of yes) expect(canDelete({ state })).toBe(true);
    for (const state of no) expect(canDelete({ state })).toBe(false);
    expect([...DELETABLE_STATES].sort()).toEqual([...yes].sort());
  });

  it("M51zzzj-AC1: Delete covers every state Cancel covered", () => {
    for (const state of ["queued", "clarifying", "waiting_for_you"] as JobState[]) {
      expect(canCancel(job({ state }))).toBe(true);
      expect(canDelete({ state })).toBe(true);
    }
  });
});

describe("confirmDeleteJob (FR96)", () => {
  it("M51zzzj-AC1: yes sends exactly one delete and returns deleted; the prompt is the delete prompt", async () => {
    const { ask, prompts } = asker(true);
    const client = jobClient(job({ deleted_at: "x" }));
    const out = await confirmDeleteJob(ask, client, "j1");
    expect(prompts).toEqual([DELETE_JOB_PROMPT]);
    expect(client.calls).toEqual([["j1", undefined]]);
    expect(out.kind).toBe("deleted");
  });

  it("M51zzzj-AC1: no sends nothing and returns declined", async () => {
    const { ask, prompts } = asker(false);
    const client = jobClient();
    expect(await confirmDeleteJob(ask, client, "j1")).toEqual({ kind: "declined" });
    expect(client.calls).toEqual([]);
    expect(prompts).toEqual([DELETE_JOB_PROMPT]);
  });

  it("M51zzzj-AC1: a wrong_state refusal comes back as failed with the server's reason", async () => {
    const reason = "This job has already started work, so it cannot be deleted now.";
    const { ask } = asker(true);
    const client = jobClient(new ServerError("wrong_state", reason));
    expect(await confirmDeleteJob(ask, client, "j1")).toEqual({ kind: "failed", message: reason });
  });

  it("M51zzzj-AC1: confirmation_required re-asks once; yes sends one more request with confirm_reply", async () => {
    const { ask, prompts } = asker(true, true);
    const client = jobClient(new ServerError("confirmation_required"), job({ deleted_at: "x" }));
    const out = await confirmDeleteJob(ask, client, "j1");
    expect(prompts.length).toBe(2);
    expect(client.calls).toEqual([["j1", undefined], ["j1", true]]);
    expect(out.kind).toBe("deleted");
  });

  it("M51zzzj-AC1: confirmation_required re-ask answered no sends no second request", async () => {
    const { ask } = asker(true, false);
    const client = jobClient(new ServerError("confirmation_required"));
    expect(await confirmDeleteJob(ask, client, "j1")).toEqual({ kind: "declined" });
    expect(client.calls.length).toBe(1);
  });
});

describe("delete all dead jobs (FR96)", () => {
  it("M51zzzj-AC2: asks exactly once; no sends nothing", async () => {
    const { ask, prompts } = asker(false);
    const client = deadClient();
    expect(await confirmDeleteDead(ask, client, null)).toEqual({ kind: "declined" });
    expect(prompts).toEqual([deleteDeadPrompt(null)]);
    expect(client.calls).toEqual([]);
  });

  it("M51zzzj-AC2: on All sends one request with no project; on a project sends its name", async () => {
    const a = deadClient({ deleted: 1, ids: ["a"] });
    await confirmDeleteDead(asker(true).ask, a, null);
    expect(a.calls).toEqual([[null, undefined]]);
    const b = deadClient({ deleted: 1, ids: ["a"] });
    await confirmDeleteDead(asker(true).ask, b, "demo");
    expect(b.calls).toEqual([["demo", undefined]]);
  });

  it("M51zzzj-AC2: done reports the count, ids and message", async () => {
    const client = deadClient({ deleted: 2, ids: ["a", "b"] });
    expect(await confirmDeleteDead(asker(true).ask, client, null)).toEqual({
      kind: "done", count: 2, ids: ["a", "b"], message: "Deleted 2 dead jobs.",
    });
  });

  it("M51zzzj-AC2: a count of 0 says there are none; 1 is singular", async () => {
    const client = deadClient({ deleted: 0, ids: [] });
    const out = await confirmDeleteDead(asker(true).ask, client, null);
    expect(out.kind === "done" && out.count).toBe(0);
    expect(out.kind === "done" && out.message).toBe("There are no dead jobs to delete.");
    expect(deleteDeadMessage(1)).toBe("Deleted 1 dead job.");
  });

  it("M51zzzj-AC2: the prompt names the project when filtered and says the Mac keeps records", () => {
    expect(deleteDeadPrompt("demo")).toContain("demo");
    expect(deleteDeadPrompt(null)).not.toContain("demo");
    expect(deleteDeadPrompt(null)).toContain("Mac keeps");
  });

  it("M51zzzj-AC2: confirmation_required re-asks once and retries with confirm_reply", async () => {
    const { ask, prompts } = asker(true, true);
    const client = deadClient(new ServerError("confirmation_required"), { deleted: 1, ids: ["a"] });
    const out = await confirmDeleteDead(ask, client, "demo");
    expect(prompts.length).toBe(2);
    expect(client.calls).toEqual([["demo", undefined], ["demo", true]]);
    expect(out.kind).toBe("done");
    const { ask: ask2 } = asker(true, false);
    const c2 = deadClient(new ServerError("confirmation_required"));
    expect(await confirmDeleteDead(ask2, c2, null)).toEqual({ kind: "declined" });
    expect(c2.calls.length).toBe(1);
  });

  it("M51zzzj-AC2: another error comes back as failed", async () => {
    const client = deadClient(new ServerError("boom", "It broke."));
    expect(await confirmDeleteDead(asker(true).ask, client, null)).toEqual({ kind: "failed", message: "It broke." });
  });
});

describe("deleted jobs leave the phone (FR96)", () => {
  const projects: Project[] = [{ name: "demo", state: "ready" } as Project];

  it("M51zzzj-AC3: withoutJobs removes ids and deleted_at jobs; the filter no longer shows them, order kept", () => {
    const jobs = [job({ id: "a" }), job({ id: "b" }), job({ id: "c", deleted_at: "x" }), job({ id: "d" })];
    const left = withoutJobs(jobs, ["b"]);
    expect(left.map((j) => j.id)).toEqual(["a", "d"]);
    expect(filterJobsByProject(left, "demo", projects).map((j) => j.id)).toEqual(["a", "d"]);
  });

  it("M51zzzj-AC3: loadJob says deleted for job_deleted and for a job carrying deleted_at", async () => {
    const gone = { getJob: async () => { throw new ServerError("job_deleted", "This job was deleted."); } };
    expect(await loadJob(gone, "j1")).toEqual({ kind: "deleted" });
    const marked = { getJob: async () => job({ deleted_at: "x" }) };
    expect(await loadJob(marked, "j1")).toEqual({ kind: "deleted" });
  });

  it("M51zzzj-AC3: loadJob returns the job otherwise and re-throws other errors", async () => {
    const j = job();
    expect(await loadJob({ getJob: async () => j }, "j1")).toEqual({ kind: "job", job: j });
    const other = new ServerError("job_not_found");
    await expect(loadJob({ getJob: async () => { throw other; } }, "j1")).rejects.toBe(other);
  });

  it("M51zzzj-AC3: jobDeletedView closes the pop-up and says the job is gone", () => {
    expect(jobDeletedView(true)).toEqual({ progressOpen: false, message: JOB_GONE_MESSAGE });
    expect(jobDeletedView(false)).toEqual({ progressOpen: false, message: JOB_DELETED_MESSAGE });
    expect(JOB_DELETED_MESSAGE).toBe("This job was deleted.");
  });
});
