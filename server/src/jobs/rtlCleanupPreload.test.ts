import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  DOM_TEST_PRELOAD_FILE,
  DOM_TEST_PRELOAD_SOURCE,
  JEST_DOM_PRELOAD_FILE,
  JEST_DOM_PRELOAD_SOURCE,
  RTL_CLEANUP_PRELOAD_FILE,
  RTL_CLEANUP_PRELOAD_SOURCE,
  setDomTestPreload,
  setJestDomPreload,
  setRtlCleanupPreload,
} from "./domTestPreload";

/** M63zzzzzzm-AC1 (FR250 (1), (4)): the server-owned Testing Library cleanup preload. */

const base = mkdtempSync(join(tmpdir(), "rtl-cleanup-preload-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));
let n = 0;

function worktreeWith(files: Record<string, string> = {}): string {
  const dir = join(base, `w${n++}`);
  mkdirSync(dir, { recursive: true });
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  return dir;
}
const read = (dir: string, name: string) => readFileSync(join(dir, name), "utf-8");

describe("M63zzzzzzm-AC1: setRtlCleanupPreload", () => {
  it("M63zzzzzzm-AC1: constants hold the exact file and source", () => {
    expect(RTL_CLEANUP_PRELOAD_FILE).toBe("test/rtl-cleanup.ts");
    expect(RTL_CLEANUP_PRELOAD_SOURCE).toBe('import { afterEach } from "bun:test";\nimport { cleanup } from "@testing-library/react";\n\nafterEach(() => {\n  cleanup();\n});\n');
  });

  it("M63zzzzzzm-AC1: adds the entry after happydom, writes the file, and a second call is unchanged", () => {
    const dir = worktreeWith({ "bunfig.toml": '[test]\npreload = ["./test/happydom.ts"]\n' });
    expect(setRtlCleanupPreload(dir)).toEqual({ kind: "set", set: ["bunfig.toml", "test/rtl-cleanup.ts"] });
    expect(read(dir, "bunfig.toml")).toBe('[test]\npreload = ["./test/happydom.ts", "./test/rtl-cleanup.ts"]\n');
    expect(read(dir, "test/rtl-cleanup.ts")).toBe(RTL_CLEANUP_PRELOAD_SOURCE);
    expect(setRtlCleanupPreload(dir)).toEqual({ kind: "unchanged" });
  });

  it("M63zzzzzzm-AC1: an existing entry in either spelling leaves bunfig.toml unchanged", () => {
    for (const spelling of ["./test/rtl-cleanup.ts", "test/rtl-cleanup.ts"]) {
      const text = `[test]\npreload = ["./test/happydom.ts", "${spelling}"]\n`;
      const dir = worktreeWith({ "bunfig.toml": text });
      setRtlCleanupPreload(dir);
      expect(read(dir, "bunfig.toml")).toBe(text);
    }
  });

  it("M63zzzzzzm-AC1: with happydom and jest-dom entries the new entry lands right after happydom", () => {
    const dir = worktreeWith({ "bunfig.toml": '[test]\npreload = ["./test/happydom.ts", "./test/jest-dom.ts"]\n' });
    expect(setRtlCleanupPreload(dir).kind).toBe("set");
    expect(read(dir, "bunfig.toml")).toBe('[test]\npreload = ["./test/happydom.ts", "./test/rtl-cleanup.ts", "./test/jest-dom.ts"]\n');
  });

  const REFUSED: Record<string, string> = {
    "dotted test.preload key": 'test.preload = ["./a.ts"]\n',
    "two [test] tables": '[test]\npreload = ["./a.ts"]\n\n[test]\ncoverage = true\n',
    "multi-line preload list": '[test]\npreload = [\n  "./a.ts",\n]\n',
  };
  for (const [name, text] of Object.entries(REFUSED)) {
    it(`M63zzzzzzm-AC1: refuses ${name} and writes nothing`, () => {
      const dir = worktreeWith({ "bunfig.toml": text });
      expect(setRtlCleanupPreload(dir).kind).toBe("not_set");
      expect(read(dir, "bunfig.toml")).toBe(text);
      expect(existsSync(join(dir, "test/rtl-cleanup.ts"))).toBe(false);
    });
  }

  it("M63zzzzzzm-AC1: setDomTestPreload and setJestDomPreload on a fresh worktree behave as before", () => {
    const dom = worktreeWith();
    expect(setDomTestPreload(dom)).toEqual({ kind: "set", set: ["bunfig.toml", "test/happydom.ts"] });
    expect(read(dom, "bunfig.toml")).toBe('[test]\npreload = ["./test/happydom.ts"]\n');
    expect(read(dom, DOM_TEST_PRELOAD_FILE)).toBe(DOM_TEST_PRELOAD_SOURCE);
    const jest = worktreeWith();
    expect(setJestDomPreload(jest)).toEqual({ kind: "set", set: ["bunfig.toml", JEST_DOM_PRELOAD_FILE] });
    expect(read(jest, "bunfig.toml")).toBe('[test]\npreload = ["./test/jest-dom.ts"]\n');
    expect(read(jest, JEST_DOM_PRELOAD_FILE)).toBe(JEST_DOM_PRELOAD_SOURCE);
  });
});
