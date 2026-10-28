/**
 * M63g (FR111, FR96, FR98): source checks for the one-project Jobs screen's
 * delete-all call and feature cards (screens are .tsx, not bun-importable).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const srcRoot = join(import.meta.dir, "..");
const s = readFileSync(join(srcRoot, "app/jobs.tsx"), "utf8");

describe("M63g-AC2: delete all dead jobs acts on the screen's project only (FR111)", () => {
  it("M63g-AC2: the handler does nothing without a project and passes the screen's project to confirmDeleteDead", () => {
    const start = s.indexOf("const handleDeleteDead");
    expect(start).toBeGreaterThan(-1);
    const body = s.slice(start, s.indexOf("}, [filter]);", start));
    expect(body).toMatch(/if \(filter === null\) return;/);
    expect(body.indexOf("if (filter === null) return;")).toBeLessThan(body.indexOf("confirmDeleteDead("));
    expect(s).toMatch(/confirmDeleteDead\(\s*askWithAlert\("Delete"\),\s*clientRef\.current,\s*filter\s*\)/);
    expect(s.includes("confirmDeleteDead(askWithAlert(\"Delete\"), clientRef.current, null)")).toBe(false);
  });
});

describe("M63g-AC3: feature cards never name a project (FR111)", () => {
  it("M63g-AC3: jobs.tsx has no feature-card-project testID and no projectLabel", () => {
    expect(s.includes("feature-card-project-")).toBe(false);
    expect(s.includes("projectLabel")).toBe(false);
    expect(s).toMatch(/testID=\{`feature-card-title-\$\{card\.id\}`\}/);
    expect(s).toMatch(/testID=\{`feature-card-arrow-\$\{card\.id\}`\}/);
  });
});
