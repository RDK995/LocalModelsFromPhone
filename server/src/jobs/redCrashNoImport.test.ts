import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addMissingBunTestImports } from "./redCrash";
import { redContentCheck } from "./redContent";
import { redEditRepairs } from "./redEditCheck";

/** FR218 (1), (3) and AC217: a test file with no bun:test import gets one new import line. */

const base = mkdtempSync(join(tmpdir(), "red-crash-no-import-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const SERVER_DIR = join(import.meta.dir, "../..");
const TSC = join(SERVER_DIR, "node_modules/typescript/bin/tsc");
const KIT_TSCONFIG = join(SERVER_DIR, "../kits/typescript/tsconfig.json");
const FIXTURE = JSON.parse(
  readFileSync(join(SERVER_DIR, "fixtures/red-tests/tests/2026-11-12T15-25-06-342Z-ihrhde__933708ab__t0-a1.json"), "utf-8"),
) as { text: string; test_file: string };
const LINE = `import { describe, it, expect } from "bun:test";\n`;
const add = (source: string, file = "a.test.ts") => addMissingBunTestImports(file, source);
const unchanged = (source: string, file = "a.test.ts") => expect(add(source, file)).toEqual({ source, added: [] });

describe("FR218 (1): the ihrhde draft", () => {
  it("gets the import line on top and names describe, it, expect", () => {
    expect(FIXTURE.test_file).toBe("src/word-count.test.ts");
    expect(add(FIXTURE.text, FIXTURE.test_file)).toEqual({ source: LINE + FIXTURE.text, added: ["describe", "it", "expect"] });
  });

  it("redContentCheck and redEditRepairs report the names and no supplied globals", () => {
    const input = { testFile: FIXTURE.test_file, source: FIXTURE.text, taskFiles: ["src/word-count.ts"], exists: () => false };
    const r = redContentCheck(input);
    expect(r.source).toBe(LINE + FIXTURE.text);
    expect(r.importsAdded).toEqual(["describe", "it", "expect"]);
    const red = redEditRepairs(input);
    expect(red.namesAdded).toEqual(["describe", "it", "expect"]);
    expect(red.globalsSupplied).toEqual([]);
  });

  function project(testSource: string): string {
    const dir = join(base, `p${Math.random().toString(36).slice(2)}`);
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "package.json"), '{"type":"module"}\n');
    // The kit's tsconfig; the server's node_modules carries the bun types as "bun-types", not "@types/bun".
    const tsconfig = JSON.parse(readFileSync(KIT_TSCONFIG, "utf-8"));
    tsconfig.compilerOptions.types = ["bun-types"];
    writeFileSync(join(dir, "tsconfig.json"), JSON.stringify(tsconfig, null, 2));
    writeFileSync(join(dir, "src/word-count.ts"), "export const countWords = (t: string): number => t.split(/\\s+/).filter(Boolean).length;\n");
    writeFileSync(join(dir, "src/word-count.test.ts"), testSource);
    symlinkSync(join(SERVER_DIR, "node_modules"), join(dir, "node_modules"));
    return dir;
  }
  function runTsc(dir: string) {
    const proc = Bun.spawnSync([process.execPath, TSC, "--noEmit", "-p", dir], { cwd: dir, timeout: 120000, stdout: "pipe", stderr: "pipe" });
    return { exitCode: proc.exitCode, output: proc.stdout.toString() + proc.stderr.toString() };
  }

  it("a real tsc fails on the unrepaired file with TS2593 or TS2304", () => {
    const { exitCode, output } = runTsc(project(FIXTURE.text));
    expect(exitCode).not.toBe(0);
    expect(output).toMatch(/TS2593|TS2304/);
  }, 180000);

  it("a real tsc exits 0 on the repaired file", () => {
    const { exitCode, output } = runTsc(project(add(FIXTURE.text, FIXTURE.test_file).source));
    expect(output).toBe("");
    expect(exitCode).toBe(0);
  }, 180000);
});

describe("FR218 (1): bounds", () => {
  it("one named import adds names exactly as before", () => {
    const source = `import { test } from "bun:test";\ndescribe("x", () => { it("y", () => { expect(1).toBe(1); }); });\n`;
    expect(add(source)).toEqual({
      source: `import { test, describe, it, expect } from "bun:test";\ndescribe("x", () => { it("y", () => { expect(1).toBe(1); }); });\n`,
      added: ["describe", "it", "expect"],
    });
  });

  it("two named imports are unchanged", () => {
    unchanged(`import { test } from "bun:test";\nimport { mock } from "bun:test";\ndescribe("x", () => {});\n`);
  });

  it("only a star, default, side-effect or require bun:test import is unchanged", () => {
    unchanged(`import * as b from "bun:test";\ndescribe("x", () => {});\n`);
    unchanged(`import b from "bun:test";\ndescribe("x", () => {});\n`);
    unchanged(`import "bun:test";\ndescribe("x", () => {});\n`);
    unchanged(`const b = require("bun:test");\ndescribe("x", () => {});\n`);
  });

  it("a locally declared name or a name bound by another import is not added", () => {
    const local = `function describe(n: string, f: () => void) { f(); }\nit("y", () => {});\n`;
    expect(add(local)).toEqual({ source: `import { it } from "bun:test";\n` + local, added: ["it"] });
    const bound = `import { it } from "./helpers";\ndescribe("x", () => { it("y", () => {}); });\n`;
    expect(add(bound)).toEqual({ source: `import { describe } from "bun:test";\n` + bound, added: ["describe"] });
    unchanged(`function describe() {}\nfunction it() {}\ndescribe();\nit();\n`);
  });

  it("a shebang and a leading comment block stay above the new line", () => {
    const body = `describe("x", () => {});\n`;
    expect(add(`#!/usr/bin/env bun\n${body}`).source).toBe(`#!/usr/bin/env bun\nimport { describe } from "bun:test";\n${body}`);
    expect(add(`// a note\n// more\n${body}`).source).toBe(`// a note\n// more\nimport { describe } from "bun:test";\n${body}`);
    expect(add(`/* block\n * text\n */\n${body}`).source).toBe(`/* block\n * text\n */\nimport { describe } from "bun:test";\n${body}`);
    expect(add(`#!/usr/bin/env bun\n// note\n\n${body}`).source).toBe(`#!/usr/bin/env bun\n// note\n\nimport { describe } from "bun:test";\n${body}`);
  });

  it("a Python test file is unchanged", () => {
    unchanged(`describe("x")\n`, "test_a.py");
  });

  it("a file with no bun:test import that calls no bun:test name is unchanged", () => {
    unchanged(`import { x } from "./x";\nconsole.log(x());\n`);
  });

  it("a wrong-package move still makes the new line and adds nothing else twice", () => {
    const source = `import { expect } from "vitest";\ndescribe("x", () => { expect(1).toBe(1); });\n`;
    expect(add(source)).toEqual({
      source: `import { expect, describe } from "bun:test";\ndescribe("x", () => { expect(1).toBe(1); });\n`,
      added: ["expect", "describe"],
    });
  });
});
