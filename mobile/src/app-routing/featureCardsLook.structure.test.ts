/**
 * M63e (FR109 Look, cards): structure of the Features tab's cards on the Jobs
 * screen (screens are .tsx, not bun-importable, so these tests read the source).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CARD_JOB_ROW_MIN_HEIGHT, REQUEST_MAX_LINES } from "@/ui/featureCards";

const s = readFileSync(join(import.meta.dir, "..", "app/jobs.tsx"), "utf8");

const cardStart = s.indexOf("featureCards.map");
const cardEnd = s.indexOf('testID="features-empty"', cardStart);
const card = s.slice(cardStart, cardEnd);

function at(text: string, from = 0): number {
  return card.indexOf(text, from);
}

/** Positions of each marker, in the order given; each must follow the one before. */
function inOrder(markers: string[]): number[] {
  const out: number[] = [];
  let from = 0;
  for (const m of markers) {
    const i = at(m, from);
    expect(i).toBeGreaterThan(-1);
    out.push(i);
    from = i;
  }
  return out;
}

describe("jobs.tsx Features tab card look (FR109 Look)", () => {
  it("M63e-AC1: constants: request is 2 lines, job rows at least 44 tall", () => {
    expect(REQUEST_MAX_LINES).toBe(2);
    expect(CARD_JOB_ROW_MIN_HEIGHT).toBeGreaterThanOrEqual(44);
  });

  it("M63e-AC1: the card block is found and the card uses cardStyle(look)", () => {
    expect(cardStart).toBeGreaterThan(-1);
    expect(cardEnd).toBeGreaterThan(cardStart);
    expect(card).toMatch(/cardStyle\(look\)/);
  });

  it("M63e-AC1: inside the card press: title, arrow, request, bar, status row (M63za: no hint; FR111: no project)", () => {
    const pos = inOrder([
      "feature-card-${card.id}",
      "feature-card-title-",
      "feature-card-arrow-",
      "cardArrow(",
      "feature-card-request-",
      "feature-card-bar-",
      "feature-card-status-row-",
      "feature-card-state-",
      "feature-card-waiting-",
      "feature-card-checks-",
    ]);
    expect(pos.length).toBe(10);
  });

  it("M63e-AC1: the request is grey, 2 lines, cut off with an ellipsis", () => {
    expect(card).toMatch(/numberOfLines=\{REQUEST_MAX_LINES\}/);
    expect(card).toMatch(/ellipsizeMode="tail"/);
    expect(card).toMatch(/requestTextStyle\(look\)/);
    expect(card).toMatch(/\{card\.request\}/);
  });

  it("M63e-AC1: bar parts use the shared barPartStyle; jobs.tsx has no local copy", () => {
    expect(card).toMatch(/barPartStyle\(part, look\)/);
    expect(s).toMatch(/barPartStyle[^;]*from "@\/ui\/featureCards"/s);
    expect(s).not.toMatch(/function barPartStyle/);
  });

  it("M63e-AC1: the status row is a space-between row: state and waiting left, checks right", () => {
    const rowId = at("feature-card-status-row-");
    const row = card.slice(card.lastIndexOf("<View", rowId), rowId);
    expect(row).toMatch(/flexDirection: "row"/);
    expect(row).toMatch(/justifyContent: "space-between"/);
    expect(at("feature-card-state-")).toBeLessThan(at("feature-card-checks-"));
    expect(at("feature-card-waiting-")).toBeLessThan(at("feature-card-checks-"));
  });

  it("M63e-AC1: there is no hint line any more (M63za, FR123)", () => {
    expect(card).not.toMatch(/hintTextStyle|cardHint|feature-card-hint-/);
  });

  it("M63e-AC1: the whole card top is one button that wraps everything down to the status row (M63za)", () => {
    const toggleProp = at("testID={`feature-card-${card.id}`}");
    const tagStart = card.lastIndexOf("<TouchableOpacity", toggleProp);
    expect(card.slice(tagStart, toggleProp + 40)).toMatch(/accessibilityRole="button"/);
    const close = at("</TouchableOpacity>", at("feature-card-checks-"));
    expect(close).toBeGreaterThan(at("feature-card-checks-"));
    expect(close).toBeLessThan(at("feature-card-jobs-"));
  });

  it("M63e-AC2: open part: jobs box View styled jobsBoxStyle(look), guarded by openCards.has", () => {
    const jobs = at("feature-card-jobs-");
    expect(jobs).toBeGreaterThan(-1);
    expect(card.slice(Math.max(0, jobs - 200), jobs)).toMatch(/openCards\.has\(card\.id\)/);
    expect(card.slice(Math.max(0, jobs - 200), jobs + 60)).toMatch(/jobsBoxStyle\(look\)/);
  });

  it("M63e-AC2: job rows use cardJobRowStyle(look) and show chevron, number, name, state words", () => {
    const row = card.slice(at("feature-card-job-${"), at("feature-card-planned-"));
    expect(card).toMatch(/cardJobRowStyle\(look\)/);
    expect(row).toMatch(/JOB_ROW_CHEVRON/);
    expect(row).toMatch(/j\.number/);
    expect(row).toMatch(/j\.title/);
    expect(row).toMatch(/j\.stateWords/);
  });

  it("M63e-AC2: there is no Open feature button below the jobs box (M63za, FR123)", () => {
    expect(card).not.toMatch(/feature-card-open-|openFeatureButton/);
    expect(card.includes("Open feature ›")).toBe(false);
  });

  it("M63e-AC3: behaviour hooks stay: cards from toFeatureCards, closed start, toggle, routes, planned view", () => {
    expect(s).toMatch(/toFeatureCards\(features, jobs, filter, projects\)/);
    expect(s).toMatch(/useState<ReadonlySet<string>>\(\(\) => new Set\(INITIAL_OPEN_CARDS\)\)/);
    expect(card).toMatch(/toggleOpenCard\([a-z]+, card\.id\)/);
    expect(card).toMatch(/router\.push\(`\/job\/\$\{j\.target\.jobId\}`\)/);
    expect(card).toMatch(/router\.push\(`\/feature\/\$\{card\.id\}`\)/);
    expect(card).toMatch(/j\.target\.request/);
    expect(card).toMatch(/j\.target\.buildsOn/);
  });
});
