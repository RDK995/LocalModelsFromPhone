import { describe, it, expect } from "bun:test";
import { checkLines, stepKeywordColour, stepLineParts, type StepKeyword } from "./stepKeywords";
import { chatLook, codingLook } from "./look";

describe("M63za-AC1: stepLineParts", () => {
  for (const kw of ["Given", "When", "Then", "And"] as StepKeyword[]) {
    it(`M63za-AC1: splits a ${kw} line and keyword + rest equals the line`, () => {
      const line = `${kw} the app is open`;
      const p = stepLineParts(line);
      expect(p.keyword).toBe(kw);
      expect(p.rest).toBe(" the app is open");
      expect((p.keyword ?? "") + p.rest).toBe(line);
    });
  }
  it("M63za-AC1: a line with no keyword is unchanged", () => {
    expect(stepLineParts("Scenario: x")).toEqual({ keyword: null, rest: "Scenario: x" });
  });
  it("M63za-AC1: Givenness is not a keyword, and keywords are case-sensitive", () => {
    expect(stepLineParts("Givenness is odd")).toEqual({ keyword: null, rest: "Givenness is odd" });
    expect(stepLineParts("given x").keyword).toBeNull();
  });
});

describe("M63za-AC1: checkLines", () => {
  it("M63za-AC1: the first line is the name even when it starts with Given ", () => {
    const lines = checkLines("Given name here\nGiven a\nWhen b\nThen c\nAnd d");
    expect(lines[0]).toEqual({ keyword: null, rest: "Given name here" });
    expect(lines.slice(1).map((l) => l.keyword)).toEqual(["Given", "When", "Then", "And"]);
    expect(lines.map((l) => (l.keyword ?? "") + l.rest).join("\n")).toBe("Given name here\nGiven a\nWhen b\nThen c\nAnd d");
  });
});

describe("M63za-AC1: stepKeywordColour", () => {
  for (const [name, look] of [
    ["chatLook", chatLook],
    ["codingLook(ios)", codingLook("ios")],
  ] as const) {
    it(`M63za-AC1: four different theme colours for ${name}`, () => {
      expect(stepKeywordColour("Given", look)).toBe(look.accent);
      expect(stepKeywordColour("When", look)).toBe(look.warningText);
      expect(stepKeywordColour("Then", look)).toBe(look.danger);
      expect(stepKeywordColour("And", look)).toBe(look.textSecondary);
      const all = (["Given", "When", "Then", "And"] as const).map((k) => stepKeywordColour(k, look));
      expect(new Set(all).size).toBe(4);
    });
  }
});
