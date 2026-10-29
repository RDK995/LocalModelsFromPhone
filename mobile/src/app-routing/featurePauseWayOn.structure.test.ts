import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const s = readFileSync(join(import.meta.dir, "..", "app/feature/[id].tsx"), "utf8");

describe("M63s-AC2: feature/[id].tsx pause way on", () => {
  it("renders the step text", () => {
    expect(s).toMatch(/pauseStepText\(/);
    expect(s.includes("feature-pause-step")).toBe(true);
  });
  it("carry on calls sendCarryOn and try again calls sendTryAgain", () => {
    expect(s).toMatch(/sendCarryOn\(clientRef\.current, \w+\.id\)/);
    expect(s).toMatch(/sendTryAgain\(clientRef\.current, \w+\.id\)/);
    expect(s.includes("feature-pause-carry-on")).toBe(true);
  });
  it("keeps the stop button", () => {
    expect(s.includes("feature-stop")).toBe(true);
    expect(s).toMatch(/canStopFeature\(/);
  });
});
