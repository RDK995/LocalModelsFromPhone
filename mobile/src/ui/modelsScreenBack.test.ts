/**
 * M27e-AC2 (FR55): the models screen must never cancel a removal the phone
 * has already carried out natively (native-stack cannot cancel a native back;
 * M27d's beforeRemove + preventDefault showed a red error screen on the
 * iPhone). Checked on the source text because .tsx screens are not
 * bun-importable (see src/app-routing/rootIndexRoute.test.ts).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const source = readFileSync(join(import.meta.dir, "..", "app", "models.tsx"), "utf8");

describe("models screen back handling", () => {
  for (const banned of [
    "beforeRemove",
    "preventDefault",
    "usePreventRemove",
    "gestureEnabled: false",
    "headerBackButtonMenuEnabled",
  ]) {
    it(`M27e-AC2: does not use ${banned}`, () => {
      expect(source).not.toContain(banned);
    });
  }

  it("M27e-AC2: rewrites the stack at flip time through stackAfterFlip", () => {
    expect(source).toContain("stackAfterFlip");
  });
});
