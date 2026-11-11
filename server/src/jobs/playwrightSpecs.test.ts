import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { findPlaywrightSpecs, setPlaywrightSpecsIgnored } from "./domTestPreload";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function worktree(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "pwspecs-"));
  dirs.push(dir);
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), content);
  }
  return dir;
}

const SPEC = 'import { test } from "@playwright/test"; test.describe("x", () => {});\n';
const bunfig = (dir: string): string => readFileSync(join(dir, "bunfig.toml"), "utf-8");

function runBunTest(cwd: string) {
  // A passing non-TTY run does not name its files, so the junit report (which lists every file that ran) is read too.
  const report = join(mkdtempSync(join(tmpdir(), "pwreport-")), "junit.xml");
  dirs.push(dirname(report));
  const r = Bun.spawnSync(["bun", "test", "--reporter=junit", `--reporter-outfile=${report}`], { cwd, timeout: 60000 });
  const xml = existsSync(report) ? readFileSync(report, "utf-8") : "";
  return { code: r.exitCode, out: r.stdout.toString() + r.stderr.toString() + xml };
}

describe("playwright spec ignore (FR209/AC208)", () => {
  test("(a) bun test fails before, passes after, naming only the ordinary test", () => {
    const dir = worktree({
      "tests/e2e.spec.ts": SPEC,
      "node_modules/@playwright/test/package.json": '{"name":"@playwright/test","version":"0.0.0","main":"index.js"}',
      "node_modules/@playwright/test/index.js": 'throw new Error("playwright stub");\n',
      "src/sum.test.tsx": 'import { expect, test } from "bun:test";\ntest("sum", () => { expect(1 + 1).toBe(2); });\n',
      "bunfig.toml": '[test]\npreload = ["./test/happydom.ts"]\n',
      "test/happydom.ts": "export {};\n",
    });
    expect(runBunTest(dir).code).not.toBe(0);
    expect(setPlaywrightSpecsIgnored(dir)).toEqual({ kind: "set", paths: ["tests/e2e.spec.ts"] });
    const after = runBunTest(dir);
    expect(after.code).toBe(0);
    expect(after.out).toContain("sum.test.tsx");
    expect(after.out).not.toContain("e2e.spec.ts");
    expect(bunfig(dir)).toContain('preload = ["./test/happydom.ts"]');
    expect(bunfig(dir)).toContain('pathIgnorePatterns = ["tests/e2e.spec.ts"]');
  });

  test("(b) finder ignores comments, strings, node_modules and .git; accepts subpaths", () => {
    const dir = worktree({
      "a.spec.ts": '// import { test } from "@playwright/test";\n/* import "@playwright/test" */\nexport {};\n',
      "b.spec.ts": 'const s = "@playwright/test";\nexport { s };\n',
      "node_modules/x/c.spec.ts": SPEC,
      "sub/node_modules/x/c.spec.ts": SPEC,
      ".git/d.spec.ts": SPEC,
      "e.spec.ts": 'import { x } from "@playwright/test/reporter";\n',
      "z/f.test.mjs": 'const t = require("@playwright/test");\n',
      "g.txt": SPEC,
    });
    expect(findPlaywrightSpecs(dir)).toEqual(["e.spec.ts", "z/f.test.mjs"]);
    const none = worktree({ "a.spec.ts": 'const s = "@playwright/test";\n' });
    expect(setPlaywrightSpecsIgnored(none)).toEqual({ kind: "none" });
    expect(existsSync(join(none, "bunfig.toml"))).toBe(false);
  });

  test("(c) a second call is unchanged and writes nothing", () => {
    const dir = worktree({ "tests/e2e.spec.ts": SPEC });
    expect(setPlaywrightSpecsIgnored(dir)).toEqual({ kind: "set", paths: ["tests/e2e.spec.ts"] });
    expect(bunfig(dir)).toBe('[test]\npathIgnorePatterns = ["tests/e2e.spec.ts"]\n');
    const before = bunfig(dir);
    expect(setPlaywrightSpecsIgnored(dir)).toEqual({ kind: "unchanged" });
    expect(bunfig(dir)).toBe(before);
  });

  test("(d) unhandled shapes are not_set and leave bunfig.toml byte-identical", () => {
    const cases: [string, string][] = [
      ['test.preload = ["./a.ts"]\n', "bunfig.toml sets test options with dotted keys (test.preload ...)"],
      ["[test]\npreload = []\n\n[test]\nx = 1\n", "bunfig.toml has more than one [test] table"],
      ['[test]\npathIgnorePatterns = [\n "a",\n]\n', "bunfig.toml's [test] pathIgnorePatterns is not a plain one-line list"],
    ];
    for (const [text, reason] of cases) {
      const dir = worktree({ "tests/e2e.spec.ts": SPEC, "bunfig.toml": text });
      expect(setPlaywrightSpecsIgnored(dir)).toEqual({ kind: "not_set", reason });
      expect(bunfig(dir)).toBe(text);
    }
  });

  test("an unreadable bunfig.toml is not_set", () => {
    const dir = worktree({ "tests/e2e.spec.ts": SPEC });
    mkdirSync(join(dir, "bunfig.toml"));
    expect(setPlaywrightSpecsIgnored(dir)).toEqual({ kind: "not_set", reason: "bunfig.toml cannot be read" });
  });

  test("merges into existing shapes keeping other lines", () => {
    const two = { "tests/e2e.spec.ts": SPEC, "tests/b.spec.ts": SPEC };
    const noTable = worktree({ ...two, "bunfig.toml": "[install]\nx = 1" });
    expect(setPlaywrightSpecsIgnored(noTable)).toEqual({ kind: "set", paths: ["tests/b.spec.ts", "tests/e2e.spec.ts"] });
    expect(bunfig(noTable)).toBe('[install]\nx = 1\n\n[test]\npathIgnorePatterns = ["tests/b.spec.ts", "tests/e2e.spec.ts"]\n');

    const noKey = worktree({ ...two, "bunfig.toml": '[test]\npreload = ["./p.ts"]\n' });
    setPlaywrightSpecsIgnored(noKey);
    expect(bunfig(noKey)).toBe('[test]\npathIgnorePatterns = ["tests/b.spec.ts", "tests/e2e.spec.ts"]\npreload = ["./p.ts"]\n');

    const existing = worktree({ ...two, "bunfig.toml": "[test]\npathIgnorePatterns = ['old/**', \"./tests/e2e.spec.ts\"] # keep\npreload = []\n" });
    expect(setPlaywrightSpecsIgnored(existing)).toEqual({ kind: "set", paths: ["tests/b.spec.ts"] });
    expect(bunfig(existing)).toBe("[test]\npathIgnorePatterns = ['old/**', \"./tests/e2e.spec.ts\", \"tests/b.spec.ts\"] # keep\npreload = []\n");
    expect(setPlaywrightSpecsIgnored(existing)).toEqual({ kind: "unchanged" });
  });
});
