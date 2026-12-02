/** M63zzzzzzzc-T2 (FR263 (3), AC262): the job screen's Getting ready section (screens are .tsx, not bun-importable). */
import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const s = readFileSync(join(import.meta.dir, "..", "app/job/[id].tsx"), "utf8");

describe("job/[id].tsx getting ready", () => {
  it("renders the line, the elapsed time and an Open feature link", () => {
    expect(s.includes("gettingReadyView(")).toBe(true);
    expect(s.includes('testID="job-getting-ready-line"')).toBe(true);
    expect(s.includes('testID="job-getting-ready-elapsed"')).toBe(true);
    expect(s.includes('testID="job-getting-ready-feature-link"')).toBe(true);
    expect(/router\.push\(`\/feature\/\$\{[^}]*featureId\}`\)/.test(s)).toBe(true);
  });
  it("guards Delete job with the getting-ready-aware helper", () => {
    // The page imports the new helper under the name canDelete, so the existing guard text stays.
    expect(s.includes("canDeleteOnJobPage as canDelete")).toBe(true);
    expect(s.includes('from "@/ui/jobDelete"') && /import \{[^}]*\bcanDelete\b[^}]*\} from "@\/ui\/jobDelete"/.test(s)).toBe(false);
    expect(s).toMatch(/\{canDelete\(job\) && \(/);
  });
  it("passes the fetched feature into gettingReadyView", () => {
    expect(/gettingReadyView\(\s*job\s*,\s*tryFeature\s*,/.test(s)).toBe(true);
    expect(s.includes("client.getFeature(")).toBe(true);
  });
  it("offers no Try again on the job page", () => {
    expect(/try again/i.test(s)).toBe(false);
    expect(/tryagain|retryfeaturejob/i.test(s)).toBe(false);
  });
});
