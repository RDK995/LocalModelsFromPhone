/**
 * M51zzzb (FR89): the route a project tap uses to open Jobs, pure logic.
 */

import { describe, it, expect } from "bun:test";
import type { Project } from "@shared/api";
import { JOBS_PROJECT_PARAM, filterFromJobsParam, jobsRouteForProject, newJobProjectFromRoute } from "./projectJobsRoute";

const ready = (name: string): Project => ({ name, folder: `/work/${name}`, language: "typescript", state: "ready" });
const refused = (name: string): Project => ({
  name,
  folder: `/work/${name}`,
  language: "cobol",
  state: "refused",
  reason: "unsupported_language",
  message: "not supported",
});

describe("M51zzzb-AC1: project tap route", () => {
  it("opens /jobs with the project as the parameter", () => {
    expect(JOBS_PROJECT_PARAM).toBe("project");
    expect(jobsRouteForProject("m52-ts")).toEqual({ pathname: "/jobs", params: { project: "m52-ts" } });
  });
});

describe("M51zzzb-AC2: Jobs reads the parameter", () => {
  it("no parameter means All", () => {
    expect(filterFromJobsParam(undefined)).toBeNull();
    expect(filterFromJobsParam("")).toBeNull();
    expect(filterFromJobsParam([])).toBeNull();
  });

  it("a project name filters to that project", () => {
    expect(filterFromJobsParam("m52-ts")).toBe("m52-ts");
    expect(filterFromJobsParam(["m52-ts"])).toBe("m52-ts");
    expect(filterFromJobsParam(["", "other"])).toBe("other");
  });

  it("preselects a ready project, nothing for a not-ready or unknown one", () => {
    const projects = [ready("m52-ts"), refused("old")];
    expect(newJobProjectFromRoute(null, "m52-ts", projects)).toBe("m52-ts");
    expect(newJobProjectFromRoute("x", "old", projects)).toBeNull();
    expect(newJobProjectFromRoute("x", "ghost", projects)).toBeNull();
  });

  it("no parameter leaves the current choice unchanged", () => {
    expect(newJobProjectFromRoute("m52-ts", undefined, [ready("m52-ts")])).toBe("m52-ts");
    expect(newJobProjectFromRoute(null, undefined, [ready("m52-ts")])).toBeNull();
  });
});

describe("M51zzzb-AC3: the menu route has no parameter", () => {
  it("filterFromJobsParam(undefined) is All", () => {
    expect(filterFromJobsParam(undefined)).toBeNull();
  });
});
