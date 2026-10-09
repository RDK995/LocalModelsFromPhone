import { describe, it, expect } from "bun:test";
import { detectLoop, canonicalAction, type TurnRecord } from "./loopGuards";

const t = (action: string | null, result = "r", error = false): TurnRecord => ({ action, result, error });
const times = (n: number, rec: TurnRecord) => Array.from({ length: n }, () => rec);

describe("detectLoop (FR68)", () => {
  it("no_action fires at 3 turns, not 2", () => {
    expect(detectLoop(times(2, t(null, "x", true)))).toBeNull();
    expect(detectLoop(times(3, t(null, "x", true)))?.guard).toBe("no_action");
    expect(detectLoop([t(null), t(null), t(null, "other")])?.guard).toBe("no_action");
    expect(detectLoop([t("a"), t(null), t(null)])).toBeNull();
  });
  it("repeat fires at 4 identical action and result, not 3", () => {
    expect(detectLoop(times(3, t("a")))).toBeNull();
    expect(detectLoop(times(4, t("a")))?.guard).toBe("repeat");
  });
  it("a different result breaks a repeat", () => {
    expect(detectLoop([t("a", "1"), t("a", "1"), t("a", "2"), t("a", "1")])).toBeNull();
  });
  it("same_error fires at 3 identical errors, not 2; different text or a non-error breaks it", () => {
    expect(detectLoop(times(2, t("a", "bad", true)))).toBeNull();
    expect(detectLoop(times(3, t("a", "bad", true)))?.guard).toBe("same_error");
    expect(detectLoop([t("a", "bad", true), t("b", "bad", true), t("c", "bad", true)])?.guard).toBe("same_error");
    expect(detectLoop([t("a", "bad", true), t("b", "worse", true), t("c", "bad", true)])).toBeNull();
    expect(detectLoop([t("a", "bad", true), t("b", "bad", false), t("c", "bad", true)])).toBeNull();
  });
  it("alternation fires at 6 turns A,B,A,B,A,B, not 5", () => {
    const a = t("a", "ra");
    const b = t("b", "rb");
    expect(detectLoop([a, b, a, b, a])).toBeNull();
    expect(detectLoop([a, b, a, b, a, b])?.guard).toBe("alternation");
    expect(detectLoop([t("x"), a, b, a, b, a, b])?.guard).toBe("alternation");
    expect(detectLoop([a, b, a, b, a, t("b", "changed")])).toBeNull();
  });
  it("canonicalAction sorts keys", () => {
    expect(canonicalAction({ b: 1, a: { d: 1, c: 2 } })).toBe('{"a":{"c":2,"d":1},"b":1}');
  });
});
