import { describe, it, expect } from "bun:test";
import { checkLines, checkStepRow } from "./stepKeywords";
import { chatLook } from "./look";

describe("M63zc-AC1: checkStepRow", () => {
  it("M63zc-AC1: And line gives word And, trimmed text and look.stepAnd", () => {
    expect(checkStepRow("And d", chatLook)).toEqual({ word: "And", text: "d", colour: chatLook.stepAnd });
  });
  it("M63zc-AC1: Given/When/Then use accent/warningText/danger", () => {
    expect(checkStepRow("Given a", chatLook)).toEqual({ word: "Given", text: "a", colour: chatLook.accent });
    expect(checkStepRow("When b", chatLook)).toEqual({ word: "When", text: "b", colour: chatLook.warningText });
    expect(checkStepRow("Then c", chatLook)).toEqual({ word: "Then", text: "c", colour: chatLook.danger });
  });
  it("M63zc-AC1: a line without a step word has word null and its full text", () => {
    const r = checkStepRow("Scenario: x", chatLook);
    expect(r.word).toBeNull();
    expect(r.text).toBe("Scenario: x");
  });
  it("M63zc-AC1: only the one leading space is trimmed", () => {
    expect(checkStepRow("Given  two", chatLook).text).toBe(" two");
  });
  it("M63zc-AC1: the name line is not split even when it starts with a step word", () => {
    expect(checkLines("Given name\nWhen x")[0]).toEqual({ keyword: null, rest: "Given name" });
  });
});
