import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = readFileSync(join(import.meta.dir, "..", "app", "feature", "[id].tsx"), "utf8");

describe("M63l-AC1: plan screen shows checks under each job", () => {
  it("M63l-AC1: calls planJobChecks(", () => {
    expect(src).toContain("planJobChecks(");
  });
  it("M63l-AC1: the per-job check testID is inside the plan branch", () => {
    const start = src.indexOf("testID=\"feature-plan\"");
    const end = src.indexOf("testID=\"feature-plan-approve\"");
    const at = src.indexOf("feature-plan-job-");
    expect(start).toBeGreaterThan(-1);
    expect(at).toBeGreaterThan(start);
    expect(at).toBeLessThan(end);
  });
  it("M63l-AC1: the fallback still renders plan.checksText", () => {
    expect(src).toContain("plan.checksText");
  });
});
