import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { KNOWN_REPAIRS, type RepairContext } from "./knownRepairs";
import { blockDecision } from "./offLimits";

// FR243 (3), M63zzzzzzc-AC3: one ordered list of named known repairs; each applies only to its own file and output.
const dir = mkdtempSync(join(tmpdir(), "known-repairs-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const TEST = "src/loud.test.ts";
const MESSAGE = 'import { expect, test } from "bun:test";\ntest("x", () => {\n  expect(1).toBe(1, "one");\n});\n';
const PLAIN = 'import { expect, test } from "bun:test";\ntest("x", () => {\n  expect(1).toBe(1);\n});\n';
const repair = (name: string) => KNOWN_REPAIRS.find((r) => r.name === name)!;
const ctxOf = (over: Partial<RepairContext> = {}): RepairContext => ({ worktree: dir, output: "", lockedRedTest: TEST, serverFiles: ["test/happydom.ts"], changedFiles: [], taskFiles: ["src/greet.ts"], screenKit: false, ...over });
const decide = (output: string, ctx: RepairContext) =>
  blockDecision({ output, ctx: { lockedRedTest: ctx.lockedRedTest, lockedChecks: [], jobFiles: ctx.taskFiles, serverFiles: ctx.serverFiles } });
const TS_TEST = `${TEST}(3,20): error TS2554: Expected 1 arguments, but got 2.`;
const TS_JSX = "tsconfig.json(2,5): error TS6046: Argument for '--jsx' option must be 'react-jsx'.";
const TS_OPT = "tsconfig.json(3,5): error TS6046: Argument for '--target' option must be 'es5' or 'es2022'.";
const TS_DOM = `${TEST}(2,1): error TS2584: Cannot find name 'document'. Do you need to change your target library? Try changing the 'lib' compiler option to include 'dom'.`;
const TS_SRV = "test/happydom.ts(1,1): error TS2304: Cannot find name 'GlobalRegistrator'.";

describe("the known repairs list (FR243 (3))", () => {
  it("names the repairs in order", () => {
    expect(KNOWN_REPAIRS.map((r) => r.name)).toEqual(["react-tsconfig-settings", "tsconfig-dom-lib", "server-files-commit", "fr223-fixed-rules", "matcher-message-dropped", "container-text-widened"]);
  });

  it("applies() table", () => {
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, TEST), MESSAGE);
    const rows: Array<[string, string, string, Partial<RepairContext>, boolean]> = [
      ["react-tsconfig-settings", "tsconfig.json", TS_JSX, {}, true],
      ["react-tsconfig-settings", "tsconfig.json", TS_OPT, { taskFiles: ["src/view.tsx"] }, true],
      ["react-tsconfig-settings", "tsconfig.json", TS_OPT, {}, false],
      ["react-tsconfig-settings", "tsconfig.json", TS_JSX, { screenKit: true }, false],
      ["tsconfig-dom-lib", TEST, TS_DOM, {}, true],
      ["tsconfig-dom-lib", "tsconfig.json", TS_OPT, {}, false],
      ["tsconfig-dom-lib", TEST, TS_DOM, { screenKit: true }, false],
      ["server-files-commit", "test/happydom.ts", TS_SRV, { changedFiles: ["test/happydom.ts"] }, true],
      ["server-files-commit", "test/happydom.ts", TS_SRV, {}, false],
      ["server-files-commit", "tsconfig.json", TS_OPT, { changedFiles: ["tsconfig.json"] }, false],
      ["fr223-fixed-rules", TEST, TS_TEST, {}, false],
      ["fr223-fixed-rules", "tsconfig.json", TS_OPT, {}, false],
      ["matcher-message-dropped", TEST, TS_TEST, {}, true],
      ["matcher-message-dropped", TEST, TS_TEST, { lockedRedTest: undefined }, false],
      ["matcher-message-dropped", "tsconfig.json", TS_OPT, {}, false],
    ];
    for (const [name, file, output, over, want] of rows) {
      const ctx = ctxOf({ output, ...over });
      expect([name, file, output, want, repair(name).applies(file, decide(output, ctx), ctx)]).toEqual([name, file, output, want, want]);
    }
    writeFileSync(join(dir, TEST), PLAIN);
    const ctx = ctxOf({ output: TS_TEST });
    expect(repair("matcher-message-dropped").applies(TEST, decide(TS_TEST, ctx), ctx)).toBe(false);
  });

  it("matcher-message-dropped rewrites the locked test and hands back its new content", async () => {
    writeFileSync(join(dir, TEST), MESSAGE);
    const ctx = ctxOf({ output: TS_TEST });
    const run = await repair("matcher-message-dropped").run(TEST, decide(TS_TEST, ctx), ctx);
    const now = readFileSync(join(dir, TEST), "utf-8");
    expect(now).toContain('toBe(1); // one');
    expect(run).toEqual({ outcome: "changed", lockedTestContent: now });
  });
});
