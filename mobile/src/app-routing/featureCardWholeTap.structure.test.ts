/**
 * M63za (FR123): structure of the Features tab card's press: the closed card's
 * border sits on the View that wraps the press, the padding sits on the press
 * itself, so a tap anywhere on the closed card opens the feature. The open jobs
 * box stays outside that press, inside the bordered View.
 * (Screens are .tsx, not bun-importable, so these tests read the source.)
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const s = readFileSync(join(import.meta.dir, "..", "app/jobs.tsx"), "utf8");

const cardStart = s.indexOf("featureCards.map");
const cardEnd = s.indexOf('testID="features-empty"', cardStart);
const card = s.slice(cardStart, cardEnd);

const pressMarker = "testID={`feature-card-${card.id}`}";
const pressStart = card.lastIndexOf("<TouchableOpacity", card.indexOf(pressMarker));
const pressOpenEnd = card.indexOf(">\n", card.indexOf(pressMarker));
const pressTag = card.slice(pressStart, pressOpenEnd);
const pressClose = card.indexOf("</TouchableOpacity>", card.indexOf("feature-card-status-row-"));
const wrapperStart = card.lastIndexOf("<View", pressStart);
const openPart = card.indexOf("cardOpenPartStyle()");
const jobs = card.indexOf("feature-card-jobs-");

describe("M63za-AC3: the whole closed card is the feature press", () => {
  it("M63za-AC3: the View that wraps the press carries the card's border (cardStyle)", () => {
    expect(wrapperStart).toBeGreaterThan(-1);
    expect(wrapperStart).toBeLessThan(pressStart);
    expect(card.slice(wrapperStart, pressStart)).toMatch(/cardStyle\(look\)/);
  });

  it("M63za-AC3: the press carries the card's padding (cardPressStyle), not the wrapping View", () => {
    expect(pressStart).toBeGreaterThan(-1);
    expect(pressTag).toMatch(/style=\{cardPressStyle\(open\)\}/);
    expect(card.slice(wrapperStart, pressStart)).not.toMatch(/padding/);
    expect(card.slice(wrapperStart, pressStart)).not.toMatch(/cardPressStyle/);
  });

  it("M63za-AC3: the press still covers the title, request, bar and status row (the whole closed card inside the border)", () => {
    expect(pressClose).toBeGreaterThan(card.indexOf("feature-card-status-row-"));
    expect(card.slice(pressStart, pressClose)).toMatch(/feature-card-title-\$\{card\.id\}/);
    expect(card.slice(pressStart, pressClose)).toMatch(/feature-card-bar-\$\{card\.id\}/);
  });

  it("M63za-AC3: the open jobs box lies after the press, inside the bordered View, with the open part's padding", () => {
    expect(jobs).toBeGreaterThan(pressClose);
    expect(openPart).toBeGreaterThan(pressClose);
    expect(openPart).toBeLessThan(jobs);
    expect(card.slice(pressStart, pressClose)).not.toMatch(/feature-card-jobs-/);
    expect(card.slice(pressStart, pressClose)).not.toMatch(/feature-card-job-\$\{/);
  });

  it("M63za-AC3: the press keeps its open-feature action and every testID", () => {
    expect(pressTag).toMatch(/accessibilityRole="button"/);
    expect(card.slice(pressStart, pressClose)).toMatch(/router\.push\(`\/feature\/\$\{card\.id\}`\)/);
    expect(card.slice(pressStart, pressClose)).toMatch(/feature-card-arrow-\$\{card\.id\}/);
  });
});
