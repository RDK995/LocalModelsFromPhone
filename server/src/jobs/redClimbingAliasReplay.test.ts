import { describe, it, expect } from "bun:test";
import { readFileSync } from "fs";
import { join } from "path";
import { redContentCheck } from "./redContent";

const FIXTURE = join(import.meta.dir, "../../fixtures/red-tests/tests/2026-11-11T08-06-04-160Z-dv17lz__7b19b353__t2-a1.json");
const TASK = ["index.html", "src/main.tsx", "index.css", "tsconfig.json"];

describe("FR204 (1): the committed alias-climb red test is corrected, not turned down", () => {
  it("rewrites all six climbing folder-alias paths and keeps the test", () => {
    const fixture = JSON.parse(readFileSync(FIXTURE, "utf8")) as { text: string };
    const r = redContentCheck({
      testFile: "index.test.ts",
      source: fixture.text,
      taskFiles: TASK,
      exists: () => false,
    });
    expect(r.reason).toBeNull();
    expect(r.pathsCorrected?.length).toBe(6);
    expect(r.source).not.toContain('"../');
    expect(r.source).not.toContain("'../");
  });
});
