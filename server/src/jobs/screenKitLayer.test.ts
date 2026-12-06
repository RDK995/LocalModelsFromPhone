import { describe, it, expect } from "bun:test";
import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { DOM_TEST_PRELOAD_FILE, DOM_TEST_PRELOAD_SOURCE } from "./domTestPreload";

// FR242 (1), AC241: the screen kit layer (kits/typescript-screen/) is laid on top of the base kit (kits/typescript/) and must not drift from it.
const KITS = join(import.meta.dir, "..", "..", "..", "kits");
const BASE = join(KITS, "typescript");
const LAYER = join(KITS, "typescript-screen");

const readJson = (path: string) => JSON.parse(readFileSync(path, "utf-8"));
const readText = (path: string) => readFileSync(path, "utf-8");

const basePkg = readJson(join(BASE, "package.json"));
const layerPkg = readJson(join(LAYER, "package.json"));
const baseTsconfig = readJson(join(BASE, "tsconfig.json"));
const layerTsconfig = readJson(join(LAYER, "tsconfig.json"));
const layerDeps: Record<string, string> = { ...(layerPkg.dependencies ?? {}), ...(layerPkg.devDependencies ?? {}) };

describe("screen kit layer keeps step with the base kit (FR242 (1), AC241)", () => {
  it("every base package.json script appears in the layer with the same value", () => {
    const mismatches: string[] = [];
    for (const [name, value] of Object.entries<string>(basePkg.scripts ?? {})) {
      if (layerPkg.scripts?.[name] !== value) mismatches.push(`${name}: base ${JSON.stringify(value)}, layer ${JSON.stringify(layerPkg.scripts?.[name])}`);
    }
    expect(mismatches).toEqual([]);
  });

  it("every base dependency and devDependency appears in the layer with the same version", () => {
    const baseDeps: Record<string, string> = { ...(basePkg.dependencies ?? {}), ...(basePkg.devDependencies ?? {}) };
    const mismatches: string[] = [];
    for (const [name, version] of Object.entries(baseDeps)) {
      if (layerDeps[name] !== version) mismatches.push(`${name}: base ${version}, layer ${layerDeps[name] ?? "missing"}`);
    }
    expect(mismatches).toEqual([]);
  });

  it("the layer carries the screen libraries", () => {
    for (const name of ["react", "react-dom", "@types/react", "@types/react-dom", "@happy-dom/global-registrator", "@testing-library/react"]) {
      expect(layerDeps[name]).toBeDefined();
    }
  });

  it("every layer dependency and devDependency is an exact pin (x.y.z)", () => {
    const notExact = Object.entries(layerDeps).filter(([, version]) => !/^\d+\.\d+\.\d+$/.test(version));
    expect(notExact).toEqual([]);
  });

  it("the layer package.json marks itself as typescript-screen", () => {
    expect(layerPkg.kenCodeKit).toBe("typescript-screen");
  });

  it("the layer tsconfig.json adds DOM and react-jsx, keeps every other base compilerOptions value, and keeps every base include", () => {
    const lib: string[] = layerTsconfig.compilerOptions?.lib ?? [];
    expect(lib.some((entry) => entry.toLowerCase() === "dom")).toBe(true);
    expect(lib).toContain("ES2022");
    expect(layerTsconfig.compilerOptions?.jsx).toBe("react-jsx");
    const mismatches: string[] = [];
    for (const [key, value] of Object.entries<unknown>(baseTsconfig.compilerOptions ?? {})) {
      if (key === "lib") continue;
      if (JSON.stringify(layerTsconfig.compilerOptions?.[key]) !== JSON.stringify(value)) {
        mismatches.push(`compilerOptions.${key}: base ${JSON.stringify(value)}, layer ${JSON.stringify(layerTsconfig.compilerOptions?.[key])}`);
      }
    }
    expect(mismatches).toEqual([]);
    const layerInclude: string[] = layerTsconfig.include ?? [];
    const missingInclude = (baseTsconfig.include ?? []).filter((entry: string) => !layerInclude.includes(entry));
    expect(missingInclude).toEqual([]);
  });

  it("the layer has its files and the proof script sits beside it", () => {
    for (const file of ["package.json", "tsconfig.json", "bunfig.toml", "test/happydom.ts", "src/App.tsx", "src/App.test.tsx", "README.md"]) {
      expect(existsSync(join(LAYER, file))).toBe(true);
    }
    expect(existsSync(join(KITS, "typescript-screen.proof.sh"))).toBe(true);
  });

  it("bunfig.toml preloads ./test/happydom.ts, and that file is the DOM preload source", () => {
    expect(readText(join(LAYER, "bunfig.toml"))).toContain(`"./${DOM_TEST_PRELOAD_FILE}"`);
    expect(readText(join(LAYER, DOM_TEST_PRELOAD_FILE))).toBe(DOM_TEST_PRELOAD_SOURCE);
  });

  it("README.md mentions kenCodeKit and typescript-screen", () => {
    const readme = readText(join(LAYER, "README.md"));
    expect(readme).toContain("kenCodeKit");
    expect(readme).toContain("typescript-screen");
  });
});
