import { describe, expect, it } from "bun:test";
import { usesInteractionSteps } from "./interactionDeps";

// FR172 (3) / AC171 (a): opening a plain page needs the simulated page too.
describe("usesInteractionSteps counts I open the page (FR172)", () => {
  it("is true for a feature with an open-the-page step", () => {
    expect(usesInteractionSteps('Feature: x\n  Scenario: y\n    When I open the page "src/index.html"\n')).toBe(true);
    expect(usesInteractionSteps('Feature: x\n  Scenario: y\n    And I open the page "index.html"\n')).toBe(true);
  });
  it("is false for a feature that only reads a page", () => {
    expect(usesInteractionSteps('Feature: x\n  Scenario: y\n    When I read the page "src/index.html"\n')).toBe(false);
  });
});
