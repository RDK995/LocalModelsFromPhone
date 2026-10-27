/**
 * M63b (FR109, FR110): the Jobs screen's tab rules; pure logic, no react-native.
 */

import { describe, it, expect } from "bun:test";
import type { JobState, JobView, Project } from "@shared/api";
import { readyProjectChoices } from "./jobsScreen";
import { ALL_PROJECTS, type ProjectFilter } from "./jobsProjectFilter";
import { confirmDeleteDead, withoutJobs, type Ask } from "./jobDelete";
import {
  INITIAL_JOBS_TAB,
  JOBS_TABS,
  NEW_FEATURE_PICK_PROJECT_MESSAGE,
  newFeatureFormTarget,
  noFeaturesMessage,
  noSingleJobsMessage,
  singleJobsOnly,
} from "./jobsTabs";

const ready = (name: string): Project => ({ name, folder: `/work/${name}`, language: "typescript", state: "ready" });
const refused = (name: string): Project => ({
  name,
  folder: `/work/${name}`,
  language: "cobol",
  state: "refused",
  reason: "unsupported_language",
  message: "not supported",
});
const projects = [ready("a"), ready("b"), refused("old")];

const job = (over: Partial<JobView> = {}): JobView => ({
  id: "j1",
  project: "a",
  request: "add a footer",
  state: "stopped",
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
  ...over,
});

const featureOf = { id: "f1", index: 1, total: 2, branch: "feature/f1" };

/** A fake client that behaves like the M63a server: dead single jobs of the filter's project only. */
const DEAD_STATES: JobState[] = ["stuck", "stopped", "thrown_away", "not_agreed"];
function fakeClient(all: JobView[]) {
  return {
    deleteDeadJobs: async (project: string | null, _confirmReply?: boolean) => {
      const hit = all.filter(
        (j) =>
          DEAD_STATES.includes(j.state) &&
          j.feature === undefined &&
          (project === null || j.project === project),
      );
      return { deleted: hit.length, ids: hit.map((j) => j.id) };
    },
  };
}

describe("M63b-AC1: Features is the first (left) tab and the screen opens on it", () => {
  it("lists Features first, then Jobs, with their labels and test ids", () => {
    expect(JOBS_TABS.map((t) => t.tab)).toEqual(["features", "jobs"]);
    expect(JOBS_TABS.map((t) => t.label)).toEqual(["Features", "Jobs"]);
    expect(JOBS_TABS.map((t) => t.testID)).toEqual(["jobs-tab-features", "jobs-tab-jobs"]);
  });

  it("the initial tab is features", () => {
    expect(INITIAL_JOBS_TAB).toBe("features");
  });
});

describe("M63b-AC2: the Jobs tab holds single jobs only; delete-all-dead leaves feature jobs", () => {
  it("singleJobsOnly drops every job with a feature and keeps the rest in order", () => {
    const jobs = [
      job({ id: "s1" }),
      job({ id: "f1job", feature: featureOf }),
      job({ id: "s2", state: "running" }),
      job({ id: "f2job", feature: { ...featureOf, index: 2 }, state: "stopped" }),
    ];
    expect(singleJobsOnly(jobs).map((j) => j.id)).toEqual(["s1", "s2"]);
  });

  it("delete-all-dead asks once, counts single jobs only, and leaves the other single jobs", async () => {
    const jobs = [
      job({ id: "dead-single", state: "stopped" }),
      job({ id: "dead-feature-1", state: "stopped", feature: featureOf }),
      job({ id: "dead-feature-2", state: "thrown_away", feature: { ...featureOf, index: 2 } }),
      job({ id: "live-single", state: "running" }),
    ];
    const prompts: string[] = [];
    const ask: Ask = async (prompt) => {
      prompts.push(prompt);
      return true;
    };

    const outcome = await confirmDeleteDead(ask, fakeClient(jobs), ALL_PROJECTS);

    expect(prompts.length).toBe(1);
    expect(outcome.kind).toBe("done");
    if (outcome.kind !== "done") throw new Error("done expected");
    expect(outcome.count).toBe(1);
    expect(outcome.message).toBe("Deleted 1 dead job.");
    expect(outcome.ids).toEqual(["dead-single"]);
    expect(outcome.ids.includes("dead-feature-1")).toBe(false);
    expect(outcome.ids.includes("dead-feature-2")).toBe(false);
    expect(singleJobsOnly(withoutJobs(jobs, outcome.ids)).map((j) => j.id)).toEqual(["live-single"]);
  });

  it("delete-all-dead under a project only touches that project's single dead jobs", async () => {
    const jobs = [
      job({ id: "a-dead", project: "a", state: "stuck" }),
      job({ id: "b-dead", project: "b", state: "stuck" }),
      job({ id: "a-dead-feature", project: "a", state: "stuck", feature: featureOf }),
    ];
    const ask: Ask = async () => true;

    const outcome = await confirmDeleteDead(ask, fakeClient(jobs), "a");

    expect(outcome.kind).toBe("done");
    if (outcome.kind !== "done") throw new Error("done expected");
    expect(outcome.ids).toEqual(["a-dead"]);
    expect(outcome.message).toBe("Deleted 1 dead job.");
    expect(singleJobsOnly(withoutJobs(jobs, outcome.ids)).map((j) => j.id)).toEqual(["b-dead"]);
  });
});

describe("M63b-AC3: the New feature form follows the New job rules", () => {
  const target = (filter: ProjectFilter) => newFeatureFormTarget(filter, projects, readyProjectChoices(projects));

  it("a ready filter project gives the form for that project", () => {
    expect(target("a")).toEqual({ kind: "form", project: "a" });
  });

  it("All says to pick a project to start a feature", () => {
    expect(NEW_FEATURE_PICK_PROJECT_MESSAGE).toBe("Pick a project to start a feature");
    expect(target(null)).toEqual({ kind: "none", message: "Pick a project to start a feature" });
  });

  it("a listed not-ready project says so in words", () => {
    expect(target("old")).toEqual({ kind: "none", message: "old is not ready for features yet." });
  });

  it("a project not (yet) in the list gives no words", () => {
    expect(newFeatureFormTarget("a", [], [])).toEqual({ kind: "none", message: null });
  });
});

describe("M63b-AC4: empty-tab words", () => {
  it("noFeaturesMessage is null when there are features", () => {
    expect(noFeaturesMessage(null, 1)).toBeNull();
    expect(noFeaturesMessage("a", 3)).toBeNull();
  });

  it("noFeaturesMessage gives the words under All and under a project", () => {
    expect(noFeaturesMessage(null, 0)).toBe("No features yet.");
    expect(noFeaturesMessage("a", 0)).toBe("No features for a yet.");
  });

  it("noSingleJobsMessage is null when there are single jobs", () => {
    expect(noSingleJobsMessage(null, 2)).toBeNull();
    expect(noSingleJobsMessage("b", 1)).toBeNull();
  });

  it("noSingleJobsMessage gives the words under All and under a project", () => {
    expect(noSingleJobsMessage(null, 0)).toBe("No single jobs yet.");
    expect(noSingleJobsMessage("b", 0)).toBe("No single jobs for b yet.");
  });
});
