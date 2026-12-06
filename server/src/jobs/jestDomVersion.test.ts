import { describe, it, expect } from "bun:test";
import { readFileSync } from "fs";
import { join } from "path";
import { JEST_DOM_VERSION } from "./domTestPreload";

describe("M63zzzzg-AC4: the pinned jest-dom version is the server's own", () => {
  it("JEST_DOM_VERSION equals server/package.json's @testing-library/jest-dom", () => {
    const pkg = JSON.parse(readFileSync(join(import.meta.dir, "../../package.json"), "utf-8"));
    expect(JEST_DOM_VERSION).toBe(pkg.devDependencies["@testing-library/jest-dom"]);
  });
});
