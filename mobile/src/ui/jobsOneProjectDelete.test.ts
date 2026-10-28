/**
 * M63g-AC2 (FR111, FR96): "Delete all dead jobs" on the one-project Jobs screen
 * acts on that project only. Pure logic; fake client and fake ask.
 */

import { describe, it, expect } from "bun:test";
import type { JobView } from "@shared/api";
import { confirmDeleteDead, deleteDeadPrompt, withoutJobs } from "@/ui/jobDelete";

const job = (over: Partial<JobView> = {}): JobView => ({
  id: "j1",
  project: "m52-ts",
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

describe("M63g-AC2: delete all dead jobs names and acts on the screen's project", () => {
  it("M63g-AC2: the prompt names the project and says the Mac keeps its records", () => {
    const prompt = deleteDeadPrompt("m52-ts");
    expect(prompt).toContain("m52-ts");
    expect(prompt).toContain("The Mac keeps");
  });

  it("M63g-AC2: confirmDeleteDead asks with the project-naming prompt and sends the project", async () => {
    const prompts: string[] = [];
    const sent: Array<[unknown, boolean | undefined]> = [];
    const client = {
      deleteDeadJobs: async (project: string, confirmReply?: boolean) => {
        sent.push([project, confirmReply]);
        return { deleted: 1, ids: ["dead-1"] };
      },
    };
    const out = await confirmDeleteDead(
      async (prompt) => {
        prompts.push(prompt);
        return true;
      },
      client,
      "m52-ts",
    );
    expect(prompts).toEqual([deleteDeadPrompt("m52-ts")]);
    expect(prompts[0]).toContain("m52-ts");
    expect(sent).toEqual([["m52-ts", undefined]]);
    expect(sent.every(([p]) => p !== null && p !== undefined)).toBe(true);
    expect(out.kind).toBe("done");
  });

  it("M63g-AC2: the reply drops only the returned ids; other jobs of the project and other projects stay", async () => {
    const jobs = [
      job({ id: "dead-1", state: "stopped" }),
      job({ id: "dead-2", state: "stuck" }),
      job({ id: "live-1", state: "running" }),
      job({ id: "other-dead", project: "other", state: "stopped" }),
    ];
    const client = {
      deleteDeadJobs: async (project: string) => {
        expect(project).toBe("m52-ts");
        return { deleted: 1, ids: ["dead-1"] };
      },
    };
    const out = await confirmDeleteDead(async () => true, client, "m52-ts");
    expect(out.kind).toBe("done");
    if (out.kind !== "done") throw new Error("done expected");
    expect(withoutJobs(jobs, out.ids).map((j) => j.id)).toEqual(["dead-2", "live-1", "other-dead"]);
  });
});
