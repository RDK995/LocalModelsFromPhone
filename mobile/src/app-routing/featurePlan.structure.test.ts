/**
 * M62-T2: structure of the plan approval and job list on the feature screen
 * (FR103, FR108). The screen is .tsx, so this reads the source.
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const srcRoot = join(import.meta.dir, "..");
const s = readFileSync(join(srcRoot, "app/feature/[id].tsx"), "utf8");

describe("M62-AC1/AC2/AC3: feature/[id].tsx plan and jobs", () => {
  it("uses planView and featureJobRows", () => {
    expect(s).toMatch(/planView\(/);
    expect(s).toMatch(/featureJobRows\(/);
  });
  it("has every testID", () => {
    for (const id of [
      "feature-plan-approve",
      "feature-plan-note",
      "feature-plan-reject",
      "feature-stop",
      "feature-progress",
      "feature-job-",
    ]) {
      expect(s.includes(id)).toBe(true);
    }
  });
  it("the too-big branch has no approve button", () => {
    const split = s.indexOf(") : (");
    expect(split).toBeGreaterThan(-1);
    const planBranch = s.slice(0, split);
    const tooBigBranch = s.slice(split, s.indexOf("feature-plan-note"));
    expect(planBranch.includes("feature-plan-approve")).toBe(true);
    expect(tooBigBranch.includes("feature-plan-approve")).toBe(false);
    expect(tooBigBranch.includes("Approve")).toBe(false);
    expect(s.indexOf("feature-plan-approve")).toBe(s.lastIndexOf("feature-plan-approve"));
  });
  it("presses call the send helpers", () => {
    expect(s).toMatch(/sendPlanApprove\(clientRef\.current, \w+\.id\)/);
    expect(s).toMatch(/sendPlanReject\(clientRef\.current, \w+\.id, \w+\)/);
    expect(s).toMatch(/sendFeatureStop\(clientRef\.current, \w+\.id\)/);
  });
  it("job rows push /job/<id>", () => {
    expect(s).toMatch(/useRouter/);
    expect(s).toMatch(/router\.push\(`\/job\/\$\{[\w.]+\}`\)/);
  });
});
