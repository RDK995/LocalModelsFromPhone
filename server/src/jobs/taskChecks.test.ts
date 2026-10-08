import { describe, it, expect } from "bun:test";
import { scenariosExecuted } from "./taskChecks";

describe("scenariosExecuted", () => {
  it("cucumber-js: a run that matched nothing executed zero", () => {
    expect(scenariosExecuted("0 scenarios\n0 steps\n0m00.000s (executing steps: 0m00.000s)\n")).toBe(0);
  });
  it("cucumber-js: counts a passing and a failing run", () => {
    expect(scenariosExecuted("1 scenario (1 passed)\n3 steps (3 passed)\n")).toBe(1);
    expect(scenariosExecuted("2 scenarios (1 failed, 1 passed)\n5 steps (1 failed, 4 passed)\n")).toBe(2);
  });
  it("cucumber-js: skipped-only is zero executed", () => {
    expect(scenariosExecuted("1 scenario (1 skipped)\n1 step (1 skipped)\n")).toBe(0);
  });
  it("behave: zero, one and mixed", () => {
    expect(scenariosExecuted("0 features passed, 0 failed, 0 skipped\n0 scenarios passed, 0 failed, 0 skipped\n0 steps passed, 0 failed, 0 skipped\n")).toBe(0);
    expect(scenariosExecuted("1 feature passed, 0 failed, 0 skipped\n1 scenario passed, 0 failed, 0 skipped\n")).toBe(1);
    expect(scenariosExecuted("0 features passed, 1 failed, 0 skipped\n1 scenario passed, 1 failed, 2 skipped\n")).toBe(2);
  });
  it("unrecognised output gives null", () => {
    expect(scenariosExecuted("all good")).toBeNull();
  });
});
