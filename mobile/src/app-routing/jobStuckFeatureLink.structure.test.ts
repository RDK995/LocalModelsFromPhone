/** M63y-T2 (FR127): the job screen's stuck-feature-job line and link (screens are .tsx, not bun-importable). */
import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const s = readFileSync(join(import.meta.dir, "..", "app/job/[id].tsx"), "utf8");

describe("job/[id].tsx stuck feature job", () => {
  it("renders the line and a link that opens the feature", () => {
    expect(s.includes("stuckFeatureJobLink(")).toBe(true);
    expect(s.includes('testID="job-feature-line"')).toBe(true);
    expect(s.includes('testID="job-feature-link"')).toBe(true);
    expect(s.includes('accessibilityRole="link"')).toBe(true);
    expect(/router\.push\(`\/feature\/\$\{[^}]*featureId\}`\)/.test(s)).toBe(true);
  });
  it("still shows the action error", () => {
    expect(s.includes('testID="job-action-error"')).toBe(true);
    expect(s.includes("actionError")).toBe(true);
  });
});
