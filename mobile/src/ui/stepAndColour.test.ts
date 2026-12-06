import { describe, it, expect } from "bun:test";
import { chatLook, codingLook } from "./look";
import { contrastRatio } from "./contrast";
import { stepKeywordColour } from "./stepKeywords";

describe("M63zc-AC1: And has its own purple theme role", () => {
  it("M63zc-AC1: codingLook(ios).stepAnd is the dark-look purple #C4B5FD", () => {
    expect(codingLook("ios").stepAnd).toBe("#C4B5FD");
  });

  it("M63zc-AC1: codingLook(android).stepAnd is the dark-look purple #C4B5FD", () => {
    expect(codingLook("android").stepAnd).toBe("#C4B5FD");
  });

  it("M63zc-AC1: chatLook.stepAnd is the light-look purple #6D28D9", () => {
    expect(chatLook.stepAnd).toBe("#6D28D9");
  });
});

describe("M63zc-AC3: And step word contrast on its surface", () => {
  it("M63zc-AC3: chatLook.stepAnd is at least 4.5:1 on chatLook.surface", () => {
    expect(contrastRatio(chatLook.stepAnd, chatLook.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it("M63zc-AC3: codingLook(ios).stepAnd is at least 4.5:1 on its surface", () => {
    expect(contrastRatio(codingLook("ios").stepAnd, codingLook("ios").surface)).toBeGreaterThanOrEqual(4.5);
  });

  it("M63zc-AC3: codingLook(android).stepAnd is at least 4.5:1 on its surface", () => {
    expect(contrastRatio(codingLook("android").stepAnd, codingLook("android").surface)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("M63zc-AC1: And step word is drawn in stepAnd", () => {
  for (const [name, look] of [
    ["chatLook", chatLook],
    ["codingLook(ios)", codingLook("ios")],
  ] as const) {
    it(`M63zc-AC1: stepKeywordColour("And") is look.stepAnd for ${name}`, () => {
      expect(stepKeywordColour("And", look)).toBe(look.stepAnd);
    });

    it(`M63zc-AC1: And is not the secondary grey for ${name}`, () => {
      expect(stepKeywordColour("And", look)).not.toBe(look.textSecondary);
    });
  }
});
