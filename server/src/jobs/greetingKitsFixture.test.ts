import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createProject } from "./createProject";

const FIXTURES = join(import.meta.dir, "..", "..", "fixtures", "greeting-kits");

const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
function setup() {
  const d = mkdtempSync(join(tmpdir(), "greeting-kits-fixture-"));
  dirs.push(d);
  const configFile = join(d, "projects.json");
  writeFileSync(configFile, JSON.stringify({ projects_root: join(d, "root"), projects: [] }));
  return { d, configFile, root: join(d, "root") };
}

describe("greeting kits fixture (FR114)", () => {
  it("M63k-AC3: under the test preload, createProject without a kitDir copies the fixture's greeting sample", async () => {
    expect(process.env.KEN_CODE_KITS_DIR).toBe(FIXTURES);
    const { configFile, root } = setup();
    const p = await createProject(configFile, { name: "fx-default", language: "typescript" });
    for (const f of ["src/greet.ts", "src/greet.test.ts", "features/greet.feature", "features/steps/greet.steps.ts"]) {
      expect(existsSync(join(p.folder, f))).toBe(true);
    }
    expect(p.folder).toBe(join(root, "fx-default"));
  }, 180000);

  it("M63k-AC3: KEN_CODE_KITS_DIR points createProject at another kits directory", async () => {
    const { d, configFile } = setup();
    const other = join(d, "other-kits");
    mkdirSync(join(other, "typescript", "src"), { recursive: true });
    writeFileSync(join(other, "typescript", "package.json"), JSON.stringify({ name: "other", scripts: {} }));
    writeFileSync(join(other, "typescript", "src", "marker.ts"), "export const marker = 1;\n");
    const saved = process.env.KEN_CODE_KITS_DIR;
    process.env.KEN_CODE_KITS_DIR = other;
    try {
      const p = await createProject(configFile, { name: "fx-other", language: "typescript" });
      expect(existsSync(join(p.folder, "src", "marker.ts"))).toBe(true);
      expect(existsSync(join(p.folder, "src", "greet.ts"))).toBe(false);
    } finally {
      if (saved === undefined) delete process.env.KEN_CODE_KITS_DIR;
      else process.env.KEN_CODE_KITS_DIR = saved;
    }
  }, 180000);

  it("M63k-AC3: an explicit kitDir still wins over the override", async () => {
    const { d, configFile } = setup();
    const explicit = join(d, "explicit-kit");
    mkdirSync(join(explicit, "src"), { recursive: true });
    writeFileSync(join(explicit, "package.json"), JSON.stringify({ name: "explicit", scripts: {} }));
    writeFileSync(join(explicit, "src", "explicit.ts"), "export const x = 1;\n");
    const p = await createProject(configFile, { name: "fx-explicit", language: "typescript" }, explicit);
    expect(existsSync(join(p.folder, "src", "explicit.ts"))).toBe(true);
    expect(existsSync(join(p.folder, "src", "greet.ts"))).toBe(false);
  }, 180000);
});
