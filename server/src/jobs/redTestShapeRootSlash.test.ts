import { describe, it, expect } from "bun:test";
import { readFileSync } from "fs";
import { join } from "path";
import type { RedTestFixture } from "../../scripts/red-test-collect";
import { redContentCheck } from "./redRules";
import { outOfTaskPaths } from "./redTestShape";
import { outOfTaskDecision, outOfTaskReason } from "./redRules";

describe("red-stage path tidy (FR196 (4))", () => {
  it("(a) a task file stored as /src/main.tsx is the same file as src/main.tsx", () => {
    const decision = outOfTaskDecision("vite.config.test.ts", ["src/main.tsx"], ["vite.config.ts", "index.html", "/src/main.tsx", "tsconfig.json"]);
    expect(decision.reason).toBeNull();
    expect(decision.dropped).toContain("src/main.tsx");
  });

  it("(b) outOfTaskPaths finds no src/main.tsx when the task lists /src/main.tsx", () => {
    const tasks = ["vite.config.ts", "index.html", "/src/main.tsx", "tsconfig.json"];
    const asImport = `import x from "./src/main.tsx";\n`;
    const asLiteral = `const p = "src/main.tsx";\n`;
    expect(outOfTaskPaths("vite.config.test.ts", asImport, tasks, () => false)).not.toContain("src/main.tsx");
    expect(outOfTaskPaths("vite.config.test.ts", asLiteral, tasks, () => false)).not.toContain("src/main.tsx");
  });

  it("(c) the three Run 48 red tests are not turned down for src/main.tsx", () => {
    for (const n of [1, 2, 3]) {
      const file = join(import.meta.dir, "../../fixtures/red-tests/tests", `2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a${n}.json`);
      const f = JSON.parse(readFileSync(file, "utf8")) as RedTestFixture;
      const known = new Set(f.files);
      const reason = redContentCheck({
        testFile: f.test_file,
        source: f.text ?? "",
        taskFiles: f.task_files,
        fileOwners: new Map(Object.entries(f.file_owners ?? {})),
        exists: (p) => known.has(p),
      }).reason;
      expect(reason ?? "").not.toContain("src/main.tsx");
    }
  });

  it("(d) a climbing-out import is still not a candidate; another task's file is still flagged", () => {
    expect(outOfTaskPaths("a.test.ts", `import x from "../outside.ts";\n`, ["a.ts"], () => false)).toEqual([]);
    const found = outOfTaskPaths("a.test.ts", `import x from "./src/b.ts";\n`, ["a.ts"], () => false);
    expect(found).toEqual(["src/b.ts"]);
    expect(outOfTaskReason("a.test.ts", found, ["a.ts"], new Map([["src/b.ts", 2]]))).toBe(
      "Red stage: a.test.ts reads src/b.ts, which this task may not create (they belong to task 2). Test only this task's files: a.ts.",
    );
  });
});
