/**
 * M63e (FR109 Look): pure content and style helpers of the feature cards; no react-native.
 */

import { describe, it, expect } from "bun:test";
import type { FeatureView } from "@shared/api";
import {
  CARD_JOB_ROW_MIN_HEIGHT,
  JOB_ROW_CHEVRON,
  REQUEST_MAX_LINES,
  barPartStyle,
  cardArrow,
  cardHint,
  cardJobRowStyle,
  cardStyle,
  hintTextStyle,
  jobsBoxStyle,
  openFeatureButtonStyle,
  openFeatureButtonTextStyle,
  requestTextStyle,
  toFeatureCards,
  type CardLook,
} from "./featureCards";

const look: CardLook = {
  accent: "#14b8a6",
  textSecondary: "#888888",
  divider: "#cccccc",
  success: "#22aa44",
};

const feature = (over: Partial<FeatureView> = {}): FeatureView =>
  ({
    id: "f1",
    project: "a",
    language: "typescript",
    description: "Add a shout command that upper-cases the text",
    title: "Feature one",
    state: "running",
    created_at: "2026-10-27T10:00:00Z",
    updated_at: "2026-10-27T10:00:00Z",
    ...over,
  }) as FeatureView;

describe("M63e-AC1: closed card content", () => {
  it("M63e-AC1: the card carries the feature's request from its description", () => {
    const [c] = toFeatureCards([feature()], [], null, []);
    expect(c!.request).toBe("Add a shout command that upper-cases the text");
  });

  it("M63e-AC1: the request is cut off after two lines", () => {
    expect(REQUEST_MAX_LINES).toBe(2);
  });

  it("M63e-AC1: arrow is right-pointing closed, down-pointing open", () => {
    expect(cardArrow(false)).toBe("▸");
    expect(cardArrow(true)).toBe("▾");
  });

  it("M63e-AC1: hint words for closed (3 jobs, 1 job) and open", () => {
    expect(cardHint(3, false)).toBe("Tap to show its 3 jobs");
    expect(cardHint(1, false)).toBe("Tap to show its 1 job");
    expect(cardHint(3, true)).toBe("Tap to hide its jobs");
  });

  it("M63e-AC1: bar parts are three clearly different shades from look fields", () => {
    const d = barPartStyle("done", look);
    const r = barPartStyle("running", look);
    const n = barPartStyle("not_started", look);
    const key = (s: { backgroundColor: string; opacity?: number }) => `${s.backgroundColor}|${s.opacity ?? 1}`;
    expect(new Set([key(d), key(r), key(n)]).size).toBe(3);
    expect(d.backgroundColor).toBe(look.success);
    expect(r.backgroundColor).toBe(look.accent);
    expect(n.backgroundColor).toBe(look.divider);
  });

  it("M63e-AC1: request and hint text are grey, hint smaller", () => {
    expect(requestTextStyle(look).color).toBe(look.textSecondary);
    expect(hintTextStyle(look).color).toBe(look.textSecondary);
    expect(hintTextStyle(look).fontSize).toBeLessThan(14);
  });

  it("M63e-AC1: the card is a rounded bordered box in the divider colour", () => {
    const s = cardStyle(look);
    expect(s.borderWidth).toBeGreaterThanOrEqual(1);
    expect(s.borderRadius).toBeGreaterThan(0);
    expect(s.borderColor).toBe(look.divider);
  });
});

describe("M63e-AC2: open card content", () => {
  it("M63e-AC2: jobs sit in one box with a rounded border", () => {
    const s = jobsBoxStyle(look);
    expect(s.borderWidth).toBeGreaterThanOrEqual(1);
    expect(s.borderRadius).toBeGreaterThan(0);
    expect(s.borderColor).toBe(look.divider);
  });

  it("M63e-AC2: each job row is a row at least 44 points tall with a divider", () => {
    expect(CARD_JOB_ROW_MIN_HEIGHT).toBeGreaterThanOrEqual(44);
    const s = cardJobRowStyle(look);
    expect(s.flexDirection).toBe("row");
    expect(s.alignItems).toBe("center");
    expect(s.minHeight).toBeGreaterThanOrEqual(44);
    expect(s.borderBottomColor).toBe(look.divider);
  });

  it("M63e-AC2: job rows end with a chevron", () => {
    expect(JOB_ROW_CHEVRON).toBe("›");
  });

  it("M63e-AC2: Open feature button is bordered with teal text", () => {
    const b = openFeatureButtonStyle(look);
    expect(b.borderWidth).toBeGreaterThanOrEqual(1);
    expect(b.borderRadius).toBeGreaterThan(0);
    expect(b.minHeight).toBeGreaterThanOrEqual(44);
    expect(openFeatureButtonTextStyle(look).color).toBe(look.accent);
  });
});
