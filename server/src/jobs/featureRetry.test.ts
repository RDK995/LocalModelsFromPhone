import { describe, it, expect } from "bun:test";
import { latestEntriesByIndex } from "./featureJobs";

/** M60-T3 / FR106: after a retry a feature has two `jobs` entries for one plan job; the newest counts. */
describe("latestEntriesByIndex", () => {
  it("with no retries returns the list unchanged", () => {
    const jobs = [{ id: "a", title: "One" }, { id: "b", title: "Two" }];
    expect(latestEntriesByIndex({ jobs })).toEqual(jobs);
  });
  it("returns one entry per plan job, the latest, in plan order", () => {
    const jobs = [{ id: "a", title: "One" }, { id: "b", title: "Two" }, { id: "c", title: "Two", index: 2 }, { id: "d", title: "Three", index: 3 }];
    expect(latestEntriesByIndex({ jobs }).map((j) => j.id)).toEqual(["a", "c", "d"]);
  });
  it("no jobs gives an empty list", () => {
    expect(latestEntriesByIndex({})).toEqual([]);
  });
});
