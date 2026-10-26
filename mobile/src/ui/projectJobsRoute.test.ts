/**
 * M51zzzb (FR89): the route a project tap uses to open Jobs, pure logic.
 */

import { describe, it, expect } from "bun:test";
import { JOBS_PROJECT_PARAM, filterFromJobsParam, jobsRouteForProject } from "./projectJobsRoute";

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
});

describe("M51zzzb-AC3: the menu route has no parameter", () => {
  it("filterFromJobsParam(undefined) is All", () => {
    expect(filterFromJobsParam(undefined)).toBeNull();
  });
});
