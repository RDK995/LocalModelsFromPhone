/**
 * M63l-T2: the feature screen lists each job's checks under that job (FR112, AC113).
 * The screen is .tsx, so this reads the source.
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const srcRoot = join(import.meta.dir, "..");
const s = readFileSync(join(srcRoot, "app/feature/[id].tsx"), "utf8");

describe("M63l-AC2: feature/[id].tsx job checks", () => {
  it("M63l-AC2: calls featureJobChecks(", () => {
    expect(s).toMatch(/featureJobChecks\(/);
  });

  it("M63l-AC2: each job's check has a testID inside the Jobs section", () => {
    const jobs = s.indexOf("testID=\"feature-jobs\"");
    expect(jobs).toBeGreaterThan(-1);
    const jobsSection = s.slice(jobs);
    expect(jobsSection.includes("feature-job-${r.number}-check-")).toBe(true);
    expect(s.indexOf("feature-job-${r.number}-check-")).toBeGreaterThan(jobs);
  });

  it("M63l-AC2: the checks label sits in the Jobs section", () => {
    const jobs = s.indexOf("testID=\"feature-jobs\"");
    expect(s.slice(jobs).includes("CHECKS · ")).toBe(true);
  });

  it("M63l-AC2: the row still pushes /job/<id>", () => {
    expect(s).toMatch(/router\.push\(`\/job\/\$\{r\.id\}`\)/);
    expect(s).toMatch(/testID=\{`feature-job-\$\{r\.number\}`\}/);
  });

  it("M63l-AC2: the first ternary split stays before the Jobs section", () => {
    const split = s.indexOf(") : (");
    expect(split).toBeGreaterThan(-1);
    expect(split).toBeLessThan(s.indexOf("testID=\"feature-jobs\""));
  });
});
