/**
 * M63c (FR109): structure of the Features tab's cards on the Jobs screen
 * (screens are .tsx, not bun-importable, so these tests read the source).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const s = readFileSync(join(import.meta.dir, "..", "app/jobs.tsx"), "utf8");

describe("jobs.tsx Features tab cards (FR109)", () => {
  it("M63c-AC1: cards come from toFeatureCards with the unfiltered polled jobs", () => {
    expect(s).toMatch(/toFeatureCards\(features, jobs, filter, projects\)/);
    expect(s).not.toMatch(/feature-row-/);
  });

  it("M63c-AC1: closed card testIDs are all rendered", () => {
    for (const id of ["card", "card-title", "card-bar", "card-part", "card-state", "card-checks", "card-waiting"]) {
      expect(s.includes(`feature-${id}-\${`)).toBe(true);
    }
    expect(s).toMatch(/feature-card-arrow-\$\{/);
  });

  it("M63c-AC1: open set starts from INITIAL_OPEN_CARDS in useState and is never stored", () => {
    expect(s).toMatch(/useState<ReadonlySet<string>>\(\(\) => new Set\(INITIAL_OPEN_CARDS\)\)/);
    expect(s).not.toMatch(/AsyncStorage|SecureStore|setItem/);
  });

  it("M63c-AC2: the corner arrow (M63za: no longer the whole header) calls toggleOpenCard", () => {
    const toggle = s.indexOf("feature-card-arrow-${card.id}");
    expect(toggle).toBeGreaterThan(-1);
    expect(s.slice(Math.max(0, toggle - 400), toggle)).toMatch(/toggleOpenCard\(/);
  });

  it("M63c-AC2: the job list shows only when open; job rows open the job screen", () => {
    const jobs = s.indexOf("feature-card-jobs-");
    expect(s.slice(Math.max(0, jobs - 200), jobs)).toMatch(/openCards\.has\(/);
    expect(s).toMatch(/feature-card-job-\$\{/);
    expect(s).toMatch(/router\.push\(`\/job\/\$\{[a-zA-Z.]*jobId\}`\)/);
  });

  it("M63c-AC2: a planned row toggles inline request and builds-on words", () => {
    expect(s).toMatch(/feature-card-planned-\$\{/);
    expect(s).toMatch(/target\.request/);
    expect(s).toMatch(/target\.buildsOn/);
    expect(s).toMatch(/useState<ReadonlySet<string>>\(\(\) => new Set\(\)\)/);
  });

  it("M63c-AC3: a tap on the card (M63za: no Open feature button) pushes the feature screen", () => {
    const open = s.indexOf("testID={`feature-card-${card.id}`}");
    expect(open).toBeGreaterThan(-1);
    expect(s.slice(Math.max(0, open - 250), open)).toMatch(/router\.push\(`\/feature\/\$\{card\.id\}`\)/);
    expect(s.includes("Open feature ›")).toBe(false);
  });

  it("M63c-AC1: features-empty words stay", () => {
    expect(s.includes('testID="features-empty"')).toBe(true);
  });
});
