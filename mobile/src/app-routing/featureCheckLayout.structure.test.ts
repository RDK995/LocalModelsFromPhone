/**
 * M63zc-T3: plan approval and the feature screen draw the check box, the
 * "CHECKS · n" label and bolder job titles (FR129). The screen is .tsx, so this reads the source.
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const srcRoot = join(import.meta.dir, "..");
const s = readFileSync(join(srcRoot, "app/feature/[id].tsx"), "utf8");
const comp = readFileSync(join(srcRoot, "ui/CheckStepsText.tsx"), "utf8");
const constant = (name: string) => Number(new RegExp(`export const ${name} = ([0-9.]+)`).exec(comp)?.[1]);
const jobsAt = s.indexOf('testID="feature-jobs"');
const checksCardAt = s.indexOf('testID="feature-checks"');
const planBranch = s.slice(s.indexOf('plan.kind === "plan"'), checksCardAt);
const jobsSection = s.slice(jobsAt);

describe("M63zc-AC1: CHECKS · n label", () => {
  it("M63zc-AC1: SectionLabel is imported from CheckStepsText", () => {
    expect(s).toMatch(/import \{[^}]*\bSectionLabel\b[^}]*\} from "@\/ui\/CheckStepsText"/);
  });
  it("M63zc-AC1: the plan branch has a SectionLabel with CHECKS · count and its testID", () => {
    expect(planBranch).toContain("<SectionLabel");
    expect(planBranch).toContain("`CHECKS · ${");
    expect(planBranch).toContain("feature-plan-job-${j.number}-checks-label");
  });
  it("M63zc-AC1: the Jobs section has a SectionLabel with CHECKS · count and its testID", () => {
    expect(jobsAt).toBeGreaterThan(-1);
    expect(jobsSection).toContain("<SectionLabel");
    expect(jobsSection).toContain("`CHECKS · ${");
    expect(jobsSection).toContain("feature-job-${r.number}-checks-label");
  });
  it("M63zc-AC1: no Checks: literal remains", () => {
    expect(s.includes("Checks:")).toBe(false);
  });
});

describe("M63zc-AC2: check boxes and job titles", () => {
  it("M63zc-AC2: CheckText call sites pass no colour", () => {
    const calls = s.match(/<CheckText[\s\S]*?\/>/g) ?? [];
    expect(calls.length).toBe(3);
    for (const c of calls) expect(c.includes("color:")).toBe(false);
  });
  it("M63zc-AC2: planTitle is bold and larger than 15", () => {
    const m = s.match(/planTitle: \{([^}]*)\}/);
    expect(m).not.toBeNull();
    expect(m![1]).toContain('fontWeight: "700"');
    const size = Number(/fontSize: (\d+)/.exec(m![1])?.[1]);
    expect(size).toBeGreaterThan(15);
  });
  it("M63zc-AC2: the Jobs section row title uses planTitle", () => {
    const row = jobsSection.slice(jobsSection.indexOf("<TouchableOpacity"), jobsSection.indexOf("</TouchableOpacity>"));
    expect(row).toContain("styles.planTitle");
  });
  it("M63zc-AC2: request and buildsOn lines are dimmed with JOB_DETAIL_OPACITY", () => {
    expect(s).toMatch(/import \{[^}]*\bJOB_DETAIL_OPACITY\b[^}]*\} from "@\/ui\/CheckStepsText"/);
    for (const field of ["{j.request}", "{j.buildsOn}"]) {
      const at = s.indexOf(field);
      expect(at).toBeGreaterThan(-1);
      const open = s.lastIndexOf("<Text", at);
      expect(s.slice(open, at)).toContain("opacity: JOB_DETAIL_OPACITY");
    }
  });
  it("M63zc-AC2: JOB_DETAIL_OPACITY is dimmer than STEP_TEXT_OPACITY", () => {
    expect(constant("JOB_DETAIL_OPACITY")).toBeGreaterThan(0);
    expect(constant("JOB_DETAIL_OPACITY")).toBeLessThan(constant("STEP_TEXT_OPACITY"));
  });
});

describe("M63zc-AC4: words and buttons unchanged", () => {
  it("M63zc-AC4: Feature checks, no check and the old fallback stay", () => {
    expect(s).toContain("Feature checks");
    expect(s).toContain("no check");
    expect(s).toContain("plan.checksText");
  });
  it("M63zc-AC4: every button testID is still there", () => {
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
});
