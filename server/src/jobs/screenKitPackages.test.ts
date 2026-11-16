import { describe, it, expect } from "bun:test";
import { readFileSync } from "fs";
import { join } from "path";
import { kitsDir } from "./createProject";
import { isScreenKitPackage, screenKitPackages } from "./screenKitLay";

/** FR242 (3): the screen kit's packages count as allowed. */
describe("screenKitPackages (FR242 (3))", () => {
  it("names the kit's libraries and happy-dom, not other packages", () => {
    const set = screenKitPackages();
    for (const name of ["react", "react-dom", "@testing-library/react", "happy-dom", "@happy-dom/global-registrator"]) {
      expect(set.has(name)).toBe(true);
      expect(isScreenKitPackage(name)).toBe(true);
    }
    expect(set.has("zod")).toBe(false);
    expect(isScreenKitPackage("zod")).toBe(false);
  });

  it("every name except happy-dom is a dependency or devDependency of the real kit's package.json", () => {
    // the server's tests point the kits folder at a small fixture; this one checks the real kit
    const before = process.env.KEN_CODE_KITS_DIR;
    process.env.KEN_CODE_KITS_DIR = join(import.meta.dir, "..", "..", "..", "kits");
    try {
      const pkg = JSON.parse(readFileSync(join(kitsDir(), "typescript-screen", "package.json"), "utf-8"));
      const listed = new Set([...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})]);
      for (const name of screenKitPackages()) if (name !== "happy-dom") expect(listed.has(name)).toBe(true);
      for (const name of listed) expect(screenKitPackages().has(name)).toBe(true);
    } finally {
      if (before === undefined) delete process.env.KEN_CODE_KITS_DIR;
      else process.env.KEN_CODE_KITS_DIR = before;
    }
  });
});
