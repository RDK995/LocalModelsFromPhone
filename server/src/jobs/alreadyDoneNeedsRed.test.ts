import { describe, it, expect } from "bun:test";
import { readFileSync } from "fs";
import { join } from "path";
import { alreadyDoneEvidence } from "./featureJobs";
import type { Feature } from "./featureStore";
import type { FeatureCheckRun, FeatureCheckResult } from "../../../shared/api";

/**
 * M63zzzzx-T1 / FR220 (1): a job ends as already done only when each of its planned checks was seen not passing ("fail" or
 * "not_yet_runnable") in an earlier recorded run of the feature (an earlier check run, or the base check run) and passes in the run
 * recorded after the previous job. Pure function, run kx... 7ffwv2's real plan and check runs as the first case.
 */

type Result = [string, FeatureCheckResult];
const run = (afterJob: number, results: Result[]): FeatureCheckRun => ({
  at: "2026-11-12T19:00:00.000Z",
  after_job: afterJob,
  commit: "c",
  results: results.map(([name, result]) => ({ name, result })),
  passed: results.filter(([, r]) => r === "pass").length,
  total: results.length,
  summary: "x",
});
const scen = (name: string) => ({ name, label: "new", given: [], when: [], then: [] });
function featureWith(names: string[], checkJobs: number[], runs: FeatureCheckRun[], base?: FeatureCheckRun): Feature {
  return {
    plan: { too_big: false, title: "t", jobs: [], checks: { feature: "f", scenarios: names.map(scen) }, check_jobs: checkJobs },
    check_runs: runs,
    ...(base ? { base_check_run: base } : {}),
  } as unknown as Feature;
}

describe("alreadyDoneEvidence needs a check once seen not passing (FR220 1)", () => {
  it("run 7ffwv2: job 3's check passed after job 1 and after job 2, so it is not already done", () => {
    const fixture = JSON.parse(readFileSync(join(import.meta.dir, "../../fixtures/already-done/7ffwv2-feature.json"), "utf8"));
    const feature = fixture as Feature;
    const afterJob2 = feature.check_runs!.find((r) => r.after_job === 2)!;
    expect(afterJob2.results.find((r) => r.name === "cucumber tests execution")?.result).toBe("pass");
    expect(feature.check_runs!.find((r) => r.after_job === 1)!.results.find((r) => r.name === "cucumber tests execution")?.result).toBe("pass");
    expect(alreadyDoneEvidence(feature, 3)).toBeNull();
  });

  it("a check that failed after job 1 and passed after job 2 gives evidence for job 3", () => {
    const f = featureWith(["A"], [3], [run(1, [["A", "fail"]]), run(2, [["A", "pass"]])]);
    expect(alreadyDoneEvidence(f, 3)?.checks).toEqual(["A"]);
  });

  it("not_yet_runnable after job 1 and pass after job 2 gives evidence", () => {
    const f = featureWith(["A"], [3], [run(1, [["A", "not_yet_runnable"]]), run(2, [["A", "pass"]])]);
    expect(alreadyDoneEvidence(f, 3)?.checks).toEqual(["A"]);
  });

  it("a check that passed in the base run and every later run gives null", () => {
    const f = featureWith(["A"], [3], [run(1, [["A", "pass"]]), run(2, [["A", "pass"]])], run(0, [["A", "pass"]]));
    expect(alreadyDoneEvidence(f, 3)).toBeNull();
  });

  it("a check failing only in the base run and passing after job 2 gives evidence", () => {
    const f = featureWith(["A"], [3], [run(1, [["A", "pass"]]), run(2, [["A", "pass"]])], run(0, [["A", "fail"]]));
    expect(alreadyDoneEvidence(f, 3)?.checks).toEqual(["A"]);
  });

  it("a job with two planned checks where only one was ever not passing gives null", () => {
    const f = featureWith(["A", "B"], [3, 3], [run(1, [["A", "fail"], ["B", "pass"]]), run(2, [["A", "pass"], ["B", "pass"]])]);
    expect(alreadyDoneEvidence(f, 3)).toBeNull();
  });

  it("today's null cases stay null", () => {
    expect(alreadyDoneEvidence({} as Feature, 3)).toBeNull();
    const tooBig = featureWith(["A"], [3], [run(2, [["A", "pass"]])], run(0, [["A", "fail"]]));
    (tooBig.plan as { too_big: boolean }).too_big = true;
    expect(alreadyDoneEvidence(tooBig, 3)).toBeNull();
    expect(alreadyDoneEvidence(featureWith(["A"], [1], [run(2, [["A", "pass"]])], run(0, [["A", "fail"]])), 3)).toBeNull();
    expect(alreadyDoneEvidence(featureWith(["A"], [3], [run(1, [["A", "pass"]])], run(0, [["A", "fail"]])), 3)).toBeNull();
    expect(alreadyDoneEvidence(featureWith(["A"], [3], [run(2, [["A", "fail"]])], run(0, [["A", "fail"]])), 3)).toBeNull();
  });

  it("a non-pass in a run that is not earlier than the run used does not count", () => {
    const f = featureWith(["A"], [3], [run(2, [["A", "pass"]]), run(2, [["A", "fail"]])]);
    // the latest after-job-2 run (failing) is used, so null anyway; list the passing one last to isolate the "not earlier" rule
    const g = featureWith(["A"], [3], [run(2, [["A", "fail"]]), run(2, [["A", "pass"]])]);
    expect(alreadyDoneEvidence(f, 3)).toBeNull();
    expect(alreadyDoneEvidence(g, 3)).toBeNull();
  });
});
