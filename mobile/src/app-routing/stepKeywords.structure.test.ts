import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const feature = readFileSync(join(import.meta.dir, "..", "app", "feature", "[id].tsx"), "utf8");
const job = readFileSync(join(import.meta.dir, "..", "app", "job", "[id].tsx"), "utf8");
const comp = readFileSync(join(import.meta.dir, "..", "ui", "CheckStepsText.tsx"), "utf8");

function after(src: string, marker: string): string {
  const at = src.indexOf(marker);
  expect(at).toBeGreaterThan(-1);
  return src.slice(Math.max(0, at - 300), at + 300);
}

describe("M63za-AC1: step words are coloured at every place steps show", () => {
  it("M63za-AC1: plan approval per-job checks use CheckText and keep the testID", () => {
    const s = after(feature, "testID={`feature-plan-job-${j.number}-check-${i}`}");
    expect(s).toContain("<CheckText");
    expect(s).toContain("text={t}");
  });
  it("M63za-AC1: feature checks use CheckText and keep the testID", () => {
    const s = after(feature, "testID={`feature-check-${i}`}");
    expect(s).toContain("<CheckText");
    expect(s).toContain("text={r.text}");
  });
  it("M63za-AC1: per-job checks use CheckText and keep the testID", () => {
    const s = after(feature, "testID={`feature-job-${r.number}-check-${i}`}");
    expect(s).toContain("<CheckText");
    expect(s).toContain("text={t}");
  });
  it("M63za-AC1: job scenario approval lines use StepLineText and keep the new suffix", () => {
    const s = after(job, "line.isNew ?");
    expect(s).toContain("<StepLineText");
    expect(s).toContain("line={line.text}");
    expect(s).toContain("  ${line.label}");
  });
  it("M63za-AC1: both screens import the helpers", () => {
    expect(feature).toContain("@/ui/CheckStepsText");
    expect(job).toContain("@/ui/CheckStepsText");
  });
  it("M63za-AC1: CheckStepsText colours the keyword with stepKeywordColour", () => {
    expect(comp).toContain("stepKeywordColour(");
    expect(comp).toContain("checkLines(");
    expect(comp).toContain("stepLineParts(");
  });
});
