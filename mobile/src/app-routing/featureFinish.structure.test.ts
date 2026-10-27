/**
 * M63-T2: structure of the feature screen's checks, pause choices, stop
 * confirmation and done section (FR106, FR107, FR108). Reads the source.
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const srcRoot = join(import.meta.dir, "..");
const s = readFileSync(join(srcRoot, "app/feature/[id].tsx"), "utf8");

describe("M63-AC1/AC2/AC3: feature/[id].tsx finish sections", () => {
  it("uses the view helpers", () => {
    for (const fn of ["checksView", "pauseChoicesView", "canStopFeature", "doneView"]) {
      expect(s).toMatch(new RegExp(`${fn}\\(`));
    }
  });
  it("has every testID", () => {
    for (const id of [
      "feature-checks-progress",
      "feature-check-",
      "feature-try-again",
      "feature-skip",
      "feature-replan",
      "feature-done",
      "feature-final-checks",
      "feature-branch",
      "feature-nothing-merged",
    ]) {
      expect(s.includes(id)).toBe(true);
    }
  });
  it("pause presses call the send helpers", () => {
    expect(s).toMatch(/sendTryAgain\(clientRef\.current, \w+\.id\)/);
    expect(s).toMatch(/sendSkip\(clientRef\.current, \w+\.id\)/);
    expect(s).toMatch(/sendReplan\(clientRef\.current, \w+\.id\)/);
  });
  it("stop goes through a confirmation alert", () => {
    const alertAt = s.indexOf("Alert.alert(STOP_CONFIRM_TITLE");
    expect(alertAt).toBeGreaterThan(-1);
    expect(s.indexOf("STOP_CONFIRM_MESSAGE")).toBeGreaterThan(-1);
    const stopAt = s.search(/sendFeatureStop\(clientRef\.current, \w+\.id\)/);
    expect(stopAt).toBeGreaterThan(alertAt);
    expect(stopAt - alertAt).toBeLessThan(400);
  });
  it("there is one feature-stop button and it is not gated on plan.actions", () => {
    expect(s.indexOf('"feature-stop"')).toBe(s.lastIndexOf('"feature-stop"'));
    expect(s.includes('actions.includes("stop")')).toBe(false);
    expect(s).toMatch(/canStopFeature\(feature\)/);
  });
});
