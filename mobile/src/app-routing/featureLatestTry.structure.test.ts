/** M63zh-T3 (FR133): the feature screen shows each planned job's latest try with earlier tries tucked under it. */
import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const s = readFileSync(join(import.meta.dir, "..", "app/feature/[id].tsx"), "utf8");

describe("feature/[id].tsx latest try", () => {
  it("M63zh-AC1: fetches the jobs list and passes a polled map to featureJobRows", () => {
    expect(s.includes("listJobs()")).toBe(true);
    expect(/featureJobRows\(feature, polledJobs\)/.test(s)).toBe(true);
    expect(s.includes("new Map(")).toBe(true);
  });
  it("M63zh-AC1: a failing jobs fetch does not blank the screen", () => {
    expect(/r\.ok\)\s*setPolledJobs|if \(r\.ok\)[^;]*setPolledJobs/.test(s)).toBe(true);
  });
  it("M63zh-AC2: the row press opens the latest try", () => {
    expect(s.includes("router.push(`/job/${r.id}`)")).toBe(true);
    expect(s.includes("testID={`feature-job-${r.number}`}")).toBe(true);
  });
  it("M63zh-AC2: the earlier line toggles the list of earlier tries", () => {
    expect(s.includes("testID={`feature-job-${r.number}-earlier`}")).toBe(true);
    expect(s.includes("r.earlierLine")).toBe(true);
    expect(s.includes("openEarlier")).toBe(true);
  });
  it("M63zh-AC2: each earlier try opens its job and shows state, when and why", () => {
    expect(s.includes("testID={`feature-job-${r.number}-earlier-${i}`}")).toBe(true);
    expect(s.includes("router.push(`/job/${t.id}`)")).toBe(true);
    expect(s.includes("t.state")).toBe(true);
    expect(s.includes("t.when")).toBe(true);
    expect(s.includes("t.why")).toBe(true);
  });
});
