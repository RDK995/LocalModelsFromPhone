/**
 * M51zzzn (FR99): New job uses the project chosen in the Jobs filter; pure logic.
 */

import { describe, it, expect } from "bun:test";
import type { JobView, Project } from "@shared/api";
import { readyProjectChoices, submitNewJob } from "./jobsScreen";
import { NEW_JOB_PICK_PROJECT_MESSAGE, newJobTarget } from "./jobsProjectFilter";
import { filterFromJobsParam } from "./projectJobsRoute";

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
const target = (filter: string | null) => newJobTarget(filter, projects, readyProjectChoices(projects));

describe("M51zzzn-AC1: the request goes to the filter's project", () => {
  it("with a ready project chosen the form shows and names that project", () => {
    expect(target("a")).toEqual({ kind: "form", project: "a" });
  });

  it("Create sends one request asking for the job in that project", async () => {
    const seen: unknown[][] = [];
    const client = {
      createJob: async (...a: unknown[]) => {
        seen.push(a);
        return { id: "j1" } as unknown as JobView;
      },
    };
    const t = target("a");
    if (t.kind !== "form") throw new Error("form expected");
    const r = await submitNewJob(client, t.project, "  make it shout ");
    expect(r.ok).toBe(true);
    expect(seen).toEqual([["a", "make it shout"]]);
  });
});

describe("M51zzzn-AC2: All and not-ready projects hide the form", () => {
  it("All shows exactly 'Pick a project to start a job'", () => {
    expect(NEW_JOB_PICK_PROJECT_MESSAGE).toBe("Pick a project to start a job");
    expect(target(null)).toEqual({ kind: "none", message: "Pick a project to start a job" });
  });

  it("a not-ready project says so in words", () => {
    expect(target("old")).toEqual({ kind: "none", message: "old is not ready for jobs yet." });
  });

  it("a project not (yet) in the list shows no form and no wrong claim", () => {
    expect(newJobTarget("a", [], [])).toEqual({ kind: "none", message: null });
  });
});

describe("M51zzzn-AC3: changing the filter changes where the next job goes", () => {
  it("each filter choice gives its own project", () => {
    expect(target("a")).toEqual({ kind: "form", project: "a" });
    expect(target("b")).toEqual({ kind: "form", project: "b" });
    expect(target(null).kind).toBe("none");
  });

  it("tapping a ready project on Projects opens Jobs with it chosen and New job usable", () => {
    expect(target(filterFromJobsParam("b"))).toEqual({ kind: "form", project: "b" });
  });
});
