/**
 * M63zzzzzzi-T3 (FR246 (3)): lockedFailureOf reads the failing step and the assertion message out of a scenarios-check (cucumber) output.
 * The sample is the real scenarios-check output of job 56651339 in e2e run 2026-11-16T22-57-15-970Z-7wci94.
 */
import { describe, it, expect } from "bun:test";
import { lockedFailureOf } from "./lockedFailure";

const outputWith = (message: string) =>
  [
    "............F--..........",
    "",
    "Failed scenarios:",
    "  1) Removing an item from the list # features/job-56651339.feature:10",
    '       Then the page has an element "button" with the text "Delete" # features/steps/ken-menu.steps.ts:286',
    `           AssertionError [ERR_ASSERTION]: the page has an element "button" with the text "Delete": ${message}`,
    "               + expected - actual",
    "           ",
    "               -false",
    "               +true",
    "           ",
    "               at <anonymous> (/work/features/steps/ken-menu.steps.ts:291:10)",
    "",
    "1 hook (1 passed)",
    "3 scenarios (2 passed, 1 failed)",
    "24 steps (21 passed, 2 skipped, 1 failed)",
  ].join("\n");

describe("lockedFailureOf", () => {
  it("reads the failing step and the assertion message of the real run's output", () => {
    const found = lockedFailureOf(outputWith('no "button" element has this text (found: ["Add"])'));
    expect(found).not.toBeNull();
    expect(found!.step).toBe('Then the page has an element "button" with the text "Delete"');
    expect(found!.message).toContain('no "button" element has this text (found: ["Add"])');
  });

  it("gives different messages for outputs that differ only in the message", () => {
    const a = lockedFailureOf(outputWith('no "button" element has this text (found: ["Add"])'));
    const b = lockedFailureOf(outputWith('no "button" element has this text (found: ["Add", "Remove"])'));
    expect(a!.step).toBe(b!.step);
    expect(a!.message).not.toBe(b!.message);
  });

  it("gives null for an output with no failing step", () => {
    expect(lockedFailureOf("3 scenarios (3 passed)\n24 steps (24 passed)")).toBeNull();
    expect(lockedFailureOf("")).toBeNull();
  });

  it("gives null when the failing step has no assertion message after it", () => {
    expect(lockedFailureOf('Failed scenarios:\n  1) X # f.feature:1\n       Then a thing # s.ts:1\n\n1 scenarios (1 failed)')).toBeNull();
  });
});
