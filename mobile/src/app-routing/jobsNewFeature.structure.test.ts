/**
 * M61 (FR100, FR108): structure of the Jobs screen's New feature section and
 * feature list (screens are .tsx, not bun-importable).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const s = readFileSync(join(import.meta.dir, "..", "app/jobs.tsx"), "utf8");

describe("jobs.tsx New feature and feature list (FR100, FR108)", () => {
  it("M61-AC1: New feature is shown only for a form target from newFeatureFormTarget", () => {
    expect(s).toMatch(/newFeatureFormTarget\(filter, projects,/);
    expect(s).toMatch(/featureTarget\.kind === "form"/);
    const at = s.indexOf('featureTarget.kind === "form"');
    const section = s.indexOf('testID="feature-create"');
    expect(at).toBeGreaterThan(-1);
    expect(section).toBeGreaterThan(at);
    expect(s.includes('testID="feature-description-input"')).toBe(true);
    expect(s.includes('testID="feature-create-error"')).toBe(true);
    expect(s.includes("New feature")).toBe(true);
  });

  it("M61-AC1: it sends one request with the target's project and opens the feature", () => {
    expect(s).toMatch(/submitNewFeature\(clientRef\.current, featureTarget\.kind === "form" \? featureTarget\.project : null, featureDescription\)/);
    expect(s.includes("router.push(`/feature/${")).toBe(true);
  });

  it("M61-AC2: features are polled with createJobPoller in the focus effect and stopped on cleanup", () => {
    expect(s).toMatch(/client\.listFeatures\(\)/);
    expect(s).toMatch(/featurePoller\.start\(\)/);
    expect(s).toMatch(/featurePoller\.stop\(\)/);
    expect(s.indexOf("featurePoller.stop()")).toBeGreaterThan(s.indexOf("return () => {"));
  });

  it("M61-AC2: feature cards sit in the list header before the job rows and open the feature", () => {
    const header = s.indexOf("ListHeaderComponent");
    const row = s.indexOf("feature-card-");
    const render = s.indexOf("renderItem");
    expect(row).toBeGreaterThan(header);
    expect(row).toBeLessThan(render);
    expect(s).toMatch(/onPress=\{\(\) => router\.push\(`\/feature\/\$\{card\.id\}`\)\}/);
  });

  it("M61-AC2: features follow the screen's filter", () => {
    expect(s).toMatch(/filterFeaturesByProject\(features, filter, projects\)/);
    expect(s).toMatch(/toFeatureRows\(/);
  });
});
