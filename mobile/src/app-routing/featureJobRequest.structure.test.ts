/**
 * M62-T3: structure of the job screen's planned request line (FR105). The
 * screen is .tsx, not bun-importable, so this reads the source.
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const srcRoot = join(import.meta.dir, "..");
const src = (f: string) => readFileSync(join(srcRoot, f), "utf8");

describe("M62-AC4: job/[id].tsx planned request line", () => {
  const s = src("app/job/[id].tsx");
  it("imports plannedRequestLine from the featureJobRequest helper", () => {
    expect(s).toMatch(/import \{[^}]*\bplannedRequestLine\b[^}]*\} from "@\/ui\/featureJobRequest"/);
  });
  it("passes the job and a reachesOwner value built from questions and proposal", () => {
    expect(s).toMatch(
      /plannedRequestLine\(\s*job\s*,\s*questions\.length > 0 \|\| proposal !== null\s*\)/,
    );
  });
  it("renders the planned line with testID job-planned-request", () => {
    expect(s.includes('testID="job-planned-request"')).toBe(true);
  });
  it("renders the planned line after the job request line", () => {
    const requestAt = s.indexOf("{job.request}");
    const plannedAt = s.indexOf('testID="job-planned-request"');
    expect(requestAt).toBeGreaterThan(-1);
    expect(plannedAt).toBeGreaterThan(requestAt);
  });
});
