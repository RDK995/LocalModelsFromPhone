import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { MAX_REFACTOR_TURNS } from "./jobModel";
import { discardTidyUp, refactorMessage } from "./taskRefactor";
import { changedPaths, commitPaths, git } from "./taskGuards";

const base = mkdtempSync(join(tmpdir(), "task-refactor-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

describe("refactor stage helpers (FR118)", () => {
  it("the default turn cap is 4", () => {
    expect(MAX_REFACTOR_TURNS).toBe(4);
  });

  it("the message says this is the refactor stage, names the editable files and the protected test", () => {
    const text = refactorMessage({ goal: "shout", files: ["src/a.ts", "src/b.ts"], testFile: "src/a.test.ts", forms: ["a form"], contents: ["--- src/a.ts\nx"] });
    expect(text.toLowerCase()).toContain("refactor stage");
    expect(text).toContain("src/a.ts, src/b.ts");
    expect(text).toContain("src/a.test.ts");
    expect(text).toContain("protected");
    expect(text).toContain("--- src/a.ts\nx");
    expect(text).toContain("shout");
  });

  it("discardTidyUp puts changed files back to HEAD, deletes created files and restores a deleted one", async () => {
    mkdirSync(join(base, "src"), { recursive: true });
    await git(base, ["init", "-q"]);
    writeFileSync(join(base, "src/a.ts"), "one\n");
    writeFileSync(join(base, "src/a.test.ts"), "test\n");
    await commitPaths(base, ["src/a.ts", "src/a.test.ts"], "green");
    writeFileSync(join(base, "src/a.ts"), "two\n");
    rmSync(join(base, "src/a.test.ts"));
    writeFileSync(join(base, "src/new.ts"), "new\n");
    const changed = await changedPaths(base);
    expect(changed).toEqual(["src/a.test.ts", "src/a.ts", "src/new.ts"]);
    await discardTidyUp(base, changed);
    expect(readFileSync(join(base, "src/a.ts"), "utf-8")).toBe("one\n");
    expect(readFileSync(join(base, "src/a.test.ts"), "utf-8")).toBe("test\n");
    expect(existsSync(join(base, "src/new.ts"))).toBe(false);
    expect(await changedPaths(base)).toEqual([]);
  });
});
