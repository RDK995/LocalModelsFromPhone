/**
 * M63za (FR123): structure of the one-tap feature card on the Jobs screen's
 * Features tab (screens are .tsx, not bun-importable, so these tests read the source).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(import.meta.dir, "..", p), "utf8");
const s = read("app/jobs.tsx");
const feature = read("app/feature/[id].tsx");

const cardStart = s.indexOf("featureCards.map");
const cardEnd = s.indexOf('testID="features-empty"', cardStart);
const card = s.slice(cardStart, cardEnd);

/** The opening tag (up to its closing ">") of the TouchableOpacity whose props contain `marker`. */
function touchableWith(src: string, marker: string): string {
  const m = src.indexOf(marker);
  expect(m).toBeGreaterThan(-1);
  const start = src.lastIndexOf("<TouchableOpacity", m);
  const end = src.indexOf("\n", src.indexOf(">\n", m));
  return src.slice(start, end);
}

describe("M63za-AC3: Features tab card is one tap to the feature screen", () => {
  it("M63za-AC3: the card's outer press pushes the feature screen and does not toggle", () => {
    const outer = touchableWith(card, "testID={`feature-card-${card.id}`}");
    expect(outer).toMatch(/router\.push\(`\/feature\/\$\{card\.id\}`\)/);
    expect(outer).not.toMatch(/toggleOpenCard/);
    expect(outer).toMatch(/accessibilityRole="button"/);
  });

  it("M63za-AC3: a boxed arrow inside the title row toggles the job list", () => {
    const arrow = touchableWith(card, "feature-card-arrow-${card.id}");
    expect(arrow).toMatch(/toggleOpenCard\(o, card\.id\)/);
    expect(arrow).toMatch(/arrowBoxStyle\(look\)/);
    expect(arrow).toMatch(/accessibilityRole="button"/);
    expect(arrow).toMatch(/accessibilityState=\{\{ expanded: open \}\}/);
    const arrowAt = card.indexOf("feature-card-arrow-${card.id}");
    expect(arrowAt).toBeGreaterThan(card.indexOf("styles.cardTitleRow"));
    expect(arrowAt).toBeLessThan(card.indexOf("feature-card-request-"));
    expect(card.slice(arrowAt)).toMatch(/^[^]*?cardArrow\(open\)/);
  });

  it("M63za-AC3: no Open feature button, no hint line, no state button, no pop-up on this screen", () => {
    expect(s.includes("Open feature ›")).toBe(false);
    expect(s.includes("feature-card-open-")).toBe(false);
    expect(s).not.toMatch(/cardHint|Tap to/);
    expect(s.includes("feature-card-state-button")).toBe(false);
    expect(s.includes("openFeaturePopup")).toBe(false);
    expect(s.includes("FeatureProgressPopup")).toBe(false);
  });

  it("M63za-AC3: the state words are plain text, not inside a button of their own", () => {
    const t = card.indexOf("feature-card-state-${card.id}");
    expect(t).toBeGreaterThan(-1);
    expect(card.slice(card.lastIndexOf("<Text", t), t)).toMatch(/^<Text/);
    const before = card.slice(card.indexOf("feature-card-status-row-"), t);
    expect(before.includes("<TouchableOpacity")).toBe(false);
  });

  it("M63za-AC3: the job list still shows only when open, with the same job rows", () => {
    const jobs = card.indexOf("feature-card-jobs-");
    expect(card.slice(Math.max(0, jobs - 200), jobs)).toMatch(/openCards\.has\(card\.id\)/);
    expect(card).toMatch(/router\.push\(`\/job\/\$\{j\.target\.jobId\}`\)/);
    expect(card).toMatch(/setOpenPlanned\(\(o\) => toggleOpenCard\(o, plannedKey\)\)/);
    expect(card).toMatch(/feature-card-planned-\$\{/);
  });

  it("M63za-AC3: the feature screen's state line is a button that opens the pop-up", () => {
    const btn = touchableWith(feature, 'testID="feature-state-button"');
    expect(btn).toMatch(/openFeaturePopup\(/);
    const i = feature.indexOf('testID="feature-state-button"');
    const close = feature.indexOf("</TouchableOpacity>", i);
    expect(feature.slice(i, close)).toMatch(/testID="feature-state"/);
  });
});
