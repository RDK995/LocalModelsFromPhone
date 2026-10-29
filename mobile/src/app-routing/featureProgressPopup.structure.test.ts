/**
 * M63t-T2 (FR117): structure of the feature progress pop-up wiring.
 * The screens are .tsx, not bun-importable, so this reads the source.
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(import.meta.dir, "..", p), "utf8");
const feature = read("app/feature/[id].tsx");
const jobs = read("app/jobs.tsx");
const popup = read("ui/FeatureProgressPopupView.tsx");

describe("M63t-AC1: feature screen state line", () => {
  it("is a button in every state and keeps the state text", () => {
    const i = feature.indexOf('testID="feature-state-button"');
    expect(i).toBeGreaterThan(-1);
    const start = feature.lastIndexOf("<TouchableOpacity", i);
    expect(feature.slice(start - 40, start)).not.toMatch(/\?|&&/);
    expect(feature.includes('testID="feature-state"')).toBe(true);
    expect(feature.includes("<FeatureProgressPopup")).toBe(true);
    expect(feature.includes("openFeaturePopup(")).toBe(true);
  });
});

describe("M63t-AC1: Features tab card state words", () => {
  it("are their own button and the card press is unchanged", () => {
    const b = jobs.indexOf("feature-card-state-button-${card.id}");
    const t = jobs.indexOf("feature-card-state-${card.id}");
    expect(b).toBeGreaterThan(-1);
    expect(t).toBeGreaterThan(b);
    expect(jobs.includes("<FeatureProgressPopup")).toBe(true);
    expect(jobs.includes("setOpenCards((o) => toggleOpenCard(o, card.id))")).toBe(true);
    expect(jobs.includes("feature-card-toggle-${card.id}")).toBe(true);
    expect(jobs.includes("feature-card-title-${card.id}")).toBe(true);
  });
});

describe("M63t-AC1: FeatureProgressPopup", () => {
  it("polls while open and stops on close", () => {
    for (const f of [
      "closeFeaturePopup(",
      "createFeaturePopupPoller(",
      "getFeatureLive(",
      "getFeatureCommentary(",
      "featureCommentaryLines(",
      "nextFeatureLiveWindow(",
      "poller.start()",
      "poller.stop()",
    ]) {
      expect(popup.includes(f)).toBe(true);
    }
    for (const id of ["popup", "close", "commentary", "live"]) {
      expect(popup.includes(`testID="feature-progress-${id}"`)).toBe(true);
    }
  });
});
