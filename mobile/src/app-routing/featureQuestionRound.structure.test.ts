/**
 * M63s-AC1.4: structure of the feature screen's question round (FR115, FR92).
 * The screen is .tsx, not bun-importable, so this reads the source.
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const s = readFileSync(join(import.meta.dir, "..", "app/feature/[id].tsx"), "utf8");

describe("M63s-AC1: feature/[id].tsx question round", () => {
  it("uses waitingRound and the jobQuestionFlow functions", () => {
    expect(s).toMatch(/waitingRound\(/);
    for (const fn of [
      "questionFlowView",
      "startQuestionFlow",
      "recordAnswer",
      "typeAnswer",
      "nextFromTyped",
      "backQuestion",
      "editAnswer",
      "sendFailed",
    ]) {
      expect(s.includes(fn)).toBe(true);
    }
    expect(s).toMatch(/@\/ui\/jobQuestionFlow/);
  });
  it("renders the position text, Back, Next and the check page", () => {
    for (const id of [
      "feature-question-position",
      "feature-question-back",
      "feature-answer-next",
      "feature-answers-check",
      "feature-answers-change-",
    ]) {
      expect(s.includes(id)).toBe(true);
    }
    expect(s.includes("Check your answers")).toBe(true);
  });
  it("has one Send, on the check page, calling the round send helper once", () => {
    expect(s.match(/testID="feature-answer-send"/g)?.length).toBe(1);
    expect(s.match(/sendFeatureRound\(/g)?.length).toBe(1);
    expect(s).toMatch(/sendFeatureRound\(\s*clientRef\.current,\s*\w+\.id,/);
  });
  it("keeps 'That's enough, write the plan' while the round waits, on every step", () => {
    expect(s.match(/testID="feature-enough"/g)?.length).toBe(1);
    expect(s.includes("That's enough, write the plan")).toBe(true);
    expect(s).toMatch(/sendFeatureEnough\(clientRef\.current, \w+\.id\)/);
    // The enough button sits outside the question and check branches.
    const enough = s.indexOf('testID="feature-enough"');
    expect(enough).toBeGreaterThan(s.indexOf('testID="feature-answers-check"'));
  });
  it("keeps flow state only in useState; nothing is stored", () => {
    expect(s).toMatch(/useState<QuestionFlow>\(/);
    expect(/AsyncStorage|SecureStore(?!Token)|secureStore(?!Token)/.test(s)).toBe(false);
    expect(/setItem|setItemAsync/.test(s)).toBe(false);
  });
  it("an option press records the answer and no longer sends directly", () => {
    expect(s).toMatch(/recordAnswer\(/);
    expect(/sendFeatureAnswer/.test(s)).toBe(false);
    expect(/o\.label\)/.test(s)).toBe(false);
  });
});
