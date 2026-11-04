/** M63zh-T3 (FR133): the job screen's "earlier try" banner. */
import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const s = readFileSync(join(import.meta.dir, "..", "app/job/[id].tsx"), "utf8");

describe("job/[id].tsx earlier try banner", () => {
  it("M63zh-AC3: fetches the feature of the job and uses earlierTryOf", () => {
    expect(/getFeature\(job\.feature\.id\)|getFeature\(featureId\)/.test(s)).toBe(true);
    expect(s.includes("earlierTryOf(")).toBe(true);
  });
  it("M63zh-AC3: the banner is the first section of the scroll content", () => {
    const banner = s.indexOf('testID="job-earlier-try"');
    expect(banner).toBeGreaterThan(-1);
    expect(banner).toBeLessThan(s.indexOf("{job.project}"));
    expect(banner).toBeLessThan(s.indexOf('testID="job-planned-request"'));
    expect(s.includes('testID="job-earlier-try-line"')).toBe(true);
    expect(s.includes('testID="job-earlier-try-latest-state"')).toBe(true);
  });
  it("M63zh-AC3: the link opens the latest try", () => {
    const at = s.indexOf('testID="job-earlier-try-link"');
    expect(at).toBeGreaterThan(-1);
    expect(/router\.push\(`\/job\/\$\{[^}]*latestId\}`\)/.test(s)).toBe(true);
    expect(s.slice(at - 300, at + 100).includes('accessibilityRole="link"')).toBe(true);
  });
});
