/**
 * M51zzza: the Jobs screen's project filter (FR90), pure logic.
 */

import { describe, it, expect } from "bun:test";
import type { JobView, Project } from "@shared/api";
import {
  ALL_PROJECTS,
  ALL_PROJECTS_LABEL,
  filterJobsByProject,
  newJobProjectAfterFilter,
  noJobsForProjectMessage,
  projectFilterChoices,
} from "./jobsProjectFilter";

const job = (over: Partial<JobView> = {}): JobView => ({
  id: "j1",
  project: "demo",
  request: "add a footer",
  state: "running",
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

const ready = (name: string): Project => ({ name, folder: `/work/${name}`, language: "typescript", state: "ready" });
const refused = (name: string): Project => ({
  name,
  folder: `/work/${name}`,
  language: "cobol",
  state: "refused",
  reason: "unsupported_language",
  message: "not supported",
});

describe("M51zzza-AC1: filter choices", () => {
  it("starts on All, which is null", () => {
    expect(ALL_PROJECTS).toBeNull();
    expect(ALL_PROJECTS_LABEL).toBe("All");
  });

  it("lists All first, then one choice per project in the Mac's order, including a not-ready project", () => {
    const choices = projectFilterChoices([ready("beta"), refused("alpha"), ready("gamma")]);
    expect(choices).toEqual([
      { label: "All", project: null, testID: "jobs-filter-all" },
      { label: "beta", project: "beta", testID: "jobs-filter-beta" },
      { label: "alpha", project: "alpha", testID: "jobs-filter-alpha" },
      { label: "gamma", project: "gamma", testID: "jobs-filter-gamma" },
    ]);
  });

  it("returns only All when there are no projects", () => {
    expect(projectFilterChoices([])).toEqual([{ label: "All", project: null, testID: "jobs-filter-all" }]);
  });

  it("gives a project actually named All its own choice", () => {
    const choices = projectFilterChoices([ready("All")]);
    expect(choices).toEqual([
      { label: "All", project: null, testID: "jobs-filter-all" },
      { label: "All", project: "All", testID: "jobs-filter-All" },
    ]);
  });
});

describe("M51zzza-AC2: filtering jobs by project", () => {
  const projects = [ready("demo"), ready("other")];

  it("returns only the chosen project's jobs, in the same order", () => {
    const jobs = [job({ id: "a", project: "demo" }), job({ id: "b", project: "other" }), job({ id: "c", project: "demo" })];
    expect(filterJobsByProject(jobs, "demo", projects).map((j) => j.id)).toEqual(["a", "c"]);
  });

  it("applies the same filter to a later poll's jobs", () => {
    const first = [job({ id: "a", project: "demo" })];
    const second = [
      job({ id: "a", project: "demo" }),
      job({ id: "n1", project: "demo" }),
      job({ id: "n2", project: "other" }),
    ];
    expect(filterJobsByProject(first, "demo", projects).map((j) => j.id)).toEqual(["a"]);
    expect(filterJobsByProject(second, "demo", projects).map((j) => j.id)).toEqual(["a", "n1"]);
  });

  it("returns every job unchanged for All (null)", () => {
    const jobs = [job({ id: "a", project: "demo" }), job({ id: "b", project: "other" })];
    expect(filterJobsByProject(jobs, null, projects)).toEqual(jobs);
  });

  it("does not mutate its input", () => {
    const jobs = [job({ id: "a", project: "demo" }), job({ id: "b", project: "other" })];
    const snapshot = jobs.slice();
    filterJobsByProject(jobs, "demo", projects);
    filterJobsByProject(jobs, null, projects);
    expect(jobs).toEqual(snapshot);
  });
});

describe("M51zzza-AC3: empty message and unlisted projects", () => {
  it("says so in words for a chosen project with no jobs", () => {
    expect(noJobsForProjectMessage("demo", 0)).toBe("No jobs for demo yet.");
  });

  it("returns null for All, and for a chosen project with jobs", () => {
    expect(noJobsForProjectMessage(null, 0)).toBeNull();
    expect(noJobsForProjectMessage("demo", 3)).toBeNull();
  });

  it("shows a job whose project is not in the list only under All", () => {
    const projects = [ready("demo")];
    const jobs = [job({ id: "a", project: "demo" }), job({ id: "x", project: "gone" })];
    expect(filterJobsByProject(jobs, null, projects).map((j) => j.id)).toEqual(["a", "x"]);
    expect(filterJobsByProject(jobs, "demo", projects).map((j) => j.id)).toEqual(["a"]);
    expect(filterJobsByProject(jobs, "gone", projects)).toEqual([]);
  });
});

describe("M51zzza-AC4: preselecting the New job project", () => {
  const projects = [ready("a"), ready("b"), refused("c")];

  it("preselects a ready project", () => {
    expect(newJobProjectAfterFilter(null, "a", projects)).toBe("a");
  });

  it("preselects nothing for a project that is not ready", () => {
    expect(newJobProjectAfterFilter("a", "c", projects)).toBeNull();
  });

  it("preselects nothing for a project not in the list", () => {
    expect(newJobProjectAfterFilter("a", "zzz", projects)).toBeNull();
  });

  it("leaves the current choice unchanged for All", () => {
    expect(newJobProjectAfterFilter("a", null, projects)).toBe("a");
    expect(newJobProjectAfterFilter("b", null, projects)).toBe("b");
  });

  it("is only a starting value: a later call with All keeps whatever the owner picked", () => {
    expect(newJobProjectAfterFilter("b", null, projects)).toBe("b");
  });
});
