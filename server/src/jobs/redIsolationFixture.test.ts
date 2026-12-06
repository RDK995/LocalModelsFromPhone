import { describe, it, expect } from "bun:test";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "fs";
import { join } from "path";
import { failingTestNames, runIsolated } from "./redIsolation";
import { run } from "./taskChecks";

const fx = (p: string) => join(import.meta.dir, "../../fixtures/red-tests", p);
const locked = JSON.parse(readFileSync(fx("tests/2026-11-11T00-26-16-109Z-ipthuz__962ab0f9__t1-a2.json"), "utf8")) as { text: string; test_file: string };
const app = JSON.parse(readFileSync(fx("sources/2026-11-11T00-26-16-109Z-ipthuz__962ab0f9__call70__src-App.json"), "utf8")) as { path: string; content: string };
const NAME = "App > POSTs message to /api/message on submit";

describe("run ipthuz locked test: fails in the full file, passes alone (FR201 (1), AC200 (a), (b))", () => {
  it("finds the name in the full run and passes it alone; an unknown name is not ok", async () => {
    // Under server/ so happy-dom and testing-library resolve from server/node_modules without an install.
    const dir = mkdtempSync(join(import.meta.dir, "../../.tmp-red-isolation-"));
    try {
      writeFileSync(join(dir, "bunfig.toml"), `[test]\npreload = ["./dom.ts"]\n`);
      writeFileSync(join(dir, "dom.ts"), `import { GlobalRegistrator } from "@happy-dom/global-registrator";\nGlobalRegistrator.register();\n`);
      mkdirSync(join(dir, "src"));
      writeFileSync(join(dir, locked.test_file), locked.text);
      writeFileSync(join(dir, app.path), app.content);
      symlinkSync(join(import.meta.dir, "../../node_modules"), join(dir, "node_modules"));

      const full = await run(["bun", "test", locked.test_file], dir, 60_000);
      expect(full.code).not.toBe(0);
      expect(failingTestNames(full.output)).toContain(NAME);

      const alone = await runIsolated({ worktree: dir, testFile: locked.test_file, name: NAME, unitCommand: "bun test", timeoutMs: 60_000 });
      expect(alone.output).toContain("1 pass");
      expect(alone.ok).toBe(true);

      const none = await runIsolated({ worktree: dir, testFile: locked.test_file, name: "App > matches nothing", unitCommand: "bun test", timeoutMs: 60_000 });
      expect(none.ok).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120_000);
});
