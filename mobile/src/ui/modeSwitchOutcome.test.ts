import { describe, expect, test } from "bun:test";
import type { FlipOutcome } from "./modeFlipRestore";
import { flipOutcomeMessage } from "./modeSwitchOutcome";

describe("flipOutcomeMessage", () => {
  test("shows the message for left_as_is and swap_failed", () => {
    expect(flipOutcomeMessage({ kind: "left_as_is", message: "stays" })).toBe("stays");
    expect(flipOutcomeMessage({ kind: "swap_failed", message: "broke" })).toBe("broke");
  });

  test("shows nothing for every other outcome", () => {
    const quiet: FlipOutcome[] = [
      { kind: "entered_coding" },
      { kind: "restored", model: "m" },
      { kind: "already_resident" },
      { kind: "cancelled" },
    ];
    for (const outcome of quiet) expect(flipOutcomeMessage(outcome)).toBeNull();
  });
});
