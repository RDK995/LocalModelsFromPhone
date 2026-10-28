/**
 * M63f (FR111): the Jobs screen always shows one project; pure parameter reading.
 */

import { describe, it, expect } from "bun:test";
import { projectFromJobsParam } from "./projectJobsRoute";

describe("M63f-AC4: projectFromJobsParam", () => {
  it("no project means null (the screen goes to Projects)", () => {
    expect(projectFromJobsParam(undefined)).toBeNull();
    expect(projectFromJobsParam("")).toBeNull();
    expect(projectFromJobsParam([])).toBeNull();
    expect(projectFromJobsParam(["", ""])).toBeNull();
  });

  it("a project name is returned; the first non-empty value wins", () => {
    expect(projectFromJobsParam("m52-ts")).toBe("m52-ts");
    expect(projectFromJobsParam(["m52-ts"])).toBe("m52-ts");
    expect(projectFromJobsParam(["", "b"])).toBe("b");
  });
});
