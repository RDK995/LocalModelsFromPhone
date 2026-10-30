/**
 * M63za-T2 (FR122, AC125/AC126): the feature pop-up shows only its live part.
 * The screens are .tsx, not bun-importable, so this reads the source.
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const mobileDir = join(import.meta.dir, "..", "..");
const read = (p: string) => readFileSync(join(mobileDir, p), "utf8");
const popup = read("src/ui/FeatureProgressPopupView.tsx");

describe("M63za-AC2: feature pop-up shows only its live part", () => {
  it("has no commentary list and no divider", () => {
    expect(popup.includes('testID="feature-progress-commentary"')).toBe(false);
    expect(popup.includes("commentary.map")).toBe(false);
    expect(popup.includes("borderTopWidth")).toBe(false);
    expect(popup.includes("look.divider")).toBe(false);
  });

  it("keeps the Close button and the live window mapping featureLiveWindowLines(live)", () => {
    expect(popup.includes('testID="feature-progress-close"')).toBe(true);
    const i = popup.indexOf('testID="feature-progress-live"');
    expect(i).toBeGreaterThan(-1);
    const start = popup.lastIndexOf("<ScrollView", i);
    const end = popup.indexOf("</ScrollView>", i);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(i);
    const body = popup.slice(start, end);
    expect(body.includes("featureLiveWindowLines(live).map(")).toBe(true);
  });

  it("leaves the job's own pop-up source unchanged since a175dd3f", () => {
    const committed = spawnSync("git", ["show", "a175dd3f:mobile/src/ui/jobProgressPopup.ts"], {
      cwd: join(mobileDir, ".."),
      encoding: "utf8",
    });
    expect(committed.status).toBe(0);
    expect(read("src/ui/jobProgressPopup.ts")).toBe(committed.stdout);
  });
});
