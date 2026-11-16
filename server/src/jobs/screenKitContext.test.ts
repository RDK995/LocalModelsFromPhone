import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { hasScreenKit, SCREEN_KIT_CONTEXT_LINE } from "./screenKitLay";

/** M63zzzzzzba-T2 / FR242 (3): the fixed screen kit line and the check that the kit is set up in a tree. */

const base = mkdtempSync(join(tmpdir(), "screen-kit-context-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
const dirWith = (packageJson?: string): string => {
  const dir = join(base, `d${n++}`);
  Bun.spawnSync(["mkdir", "-p", dir]);
  if (packageJson !== undefined) writeFileSync(join(dir, "package.json"), packageJson);
  return dir;
};
const kitDir = join(import.meta.dir, "..", "..", "..", "kits", "typescript-screen");

describe("hasScreenKit (M63zzzzzzba-AC2, FR242 (3))", () => {
  it("is true when package.json carries the screen kit marker", () => {
    expect(hasScreenKit(dirWith(JSON.stringify({ name: "x", kenCodeKit: "typescript-screen" })))).toBe(true);
  });
  it("is false with no package.json, invalid JSON, another marker or none", () => {
    expect(hasScreenKit(dirWith())).toBe(false);
    expect(hasScreenKit(join(base, "does-not-exist"))).toBe(false);
    expect(hasScreenKit(dirWith("{ not json"))).toBe(false);
    expect(hasScreenKit(dirWith(JSON.stringify({ kenCodeKit: "typescript" })))).toBe(false);
    expect(hasScreenKit(dirWith(JSON.stringify({ name: "x" })))).toBe(false);
  });
});

describe("SCREEN_KIT_CONTEXT_LINE (M63zzzzzzba-AC2, FR242 (3))", () => {
  it("names the kit's files and libraries", () => {
    for (const word of ["src/App.tsx", "test/happydom.ts", "bunfig.toml", "DOM", "react-jsx", "react", "react-dom", "@testing-library/react", "happy-dom"]) {
      expect(SCREEN_KIT_CONTEXT_LINE).toContain(word);
    }
  });
  it("names only files that exist in kits/typescript-screen/", () => {
    const files = SCREEN_KIT_CONTEXT_LINE.match(/\b[\w./-]+\.(?:tsx?|toml|json)\b/g) ?? [];
    expect(files.length).toBeGreaterThanOrEqual(4);
    for (const f of files) expect(existsSync(join(kitDir, f))).toBe(true);
  });
});
