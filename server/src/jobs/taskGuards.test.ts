import { describe, it, expect, beforeEach, afterAll } from "bun:test";
import { createHash } from "crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { changedPaths, commitPaths, git, isTestFile, restoreAfterRejection, runGuard, skipLinesInDiff, violationText } from "./taskGuards";

const base = mkdtempSync(join(tmpdir(), "task-guards-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
let repo = "";
let n = 0;
const put = (path: string, content: string) => {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), content);
};
const read = (path: string) => readFileSync(join(repo, path), "utf-8");

beforeEach(async () => {
  repo = join(base, `r${n++}`);
  mkdirSync(repo, { recursive: true });
  await git(repo, ["init", "-q"]);
  put(".gitignore", "node_modules/\n");
  put("src/a.ts", "export const a = 1;\n");
  put("src/b.ts", "export const b = 1;\n");
  put("src/a.test.ts", 'import { it } from "bun:test";\nit("works", () => {});\n');
  put("features/x.feature", "Feature: x\n");
  put("features/steps/x.steps.ts", "// steps\n");
  await commitPaths(repo, ["."], "start");
});

const guard = (over: Partial<Parameters<typeof runGuard>[0]> = {}) =>
  runGuard({ worktree: repo, taskFiles: ["src/a.ts"], frozen: [], protectedTests: [], ...over });
const frozen = [
  { path: "features/x.feature", sha256: sha("Feature: x\n") },
  { path: "features/steps/x.steps.ts", sha256: sha("// steps\n") },
];

describe("taskGuards", () => {
  it("passes when only an allowed file changed, ignoring gitignored files", async () => {
    put("src/a.ts", "export const a = 2;\n");
    put("node_modules/p/index.js", "x");
    const r = await guard({ frozen });
    expect(r.ok).toBe(true);
    expect(r.changed).toEqual(["src/a.ts"]);
  });

  it("rejects a tracked change and an untracked file outside the task's list, then restores both", async () => {
    put("src/a.ts", "export const a = 2;\n");
    put("src/b.ts", "export const b = 2;\n");
    put("src/new.ts", "export const n = 1;\n");
    const r = await guard();
    expect(r.ok).toBe(false);
    expect(r.violations.join("\n")).toContain("src/b.ts");
    expect(r.violations.join("\n")).toContain("src/new.ts");
    expect(violationText(r.violations)).toContain("nothing was committed");
    await restoreAfterRejection({ worktree: repo, taskFiles: ["src/a.ts"], frozen: [], protectedTests: [], changed: r.changed });
    expect(read("src/b.ts")).toBe("export const b = 1;\n");
    expect(existsSync(join(repo, "src/new.ts"))).toBe(false);
    expect(read("src/a.ts")).toBe("export const a = 2;\n");
  });

  it("rejects a changed frozen file even when it is in the task's list, and restores it", async () => {
    put("features/x.feature", "Feature: changed\n");
    const r = await guard({ taskFiles: ["features/x.feature"], frozen });
    expect(r.ok).toBe(false);
    expect(r.violations.join("\n")).toContain("features/x.feature was changed");
    await restoreAfterRejection({ worktree: repo, taskFiles: ["features/x.feature"], frozen, protectedTests: [], changed: r.changed });
    expect(read("features/x.feature")).toBe("Feature: x\n");
  });

  it("rejects a deleted frozen file and restores it", async () => {
    rmSync(join(repo, "features/steps/x.steps.ts"));
    const r = await guard({ frozen });
    expect(r.ok).toBe(false);
    expect(r.violations.join("\n")).toContain("features/steps/x.steps.ts was deleted");
    await restoreAfterRejection({ worktree: repo, taskFiles: ["src/a.ts"], frozen, protectedTests: [], changed: r.changed });
    expect(read("features/steps/x.steps.ts")).toBe("// steps\n");
  });

  it("rejects a changed protected test", async () => {
    const protectedTests = [{ path: "src/a.test.ts", sha256: sha(read("src/a.test.ts")) }];
    put("src/a.test.ts", 'import { it } from "bun:test";\nit("works", () => { throw new Error("x"); });\n');
    const r = await guard({ taskFiles: ["src/a.test.ts"], protectedTests });
    expect(r.ok).toBe(false);
    expect(r.violations.join("\n")).toContain("Protected test file src/a.test.ts was changed");
  });

  it("rejects a newly added skip in a tracked test file but accepts an unchanged one", async () => {
    put("src/a.test.ts", 'import { it } from "bun:test";\nit.skip("works", () => {});\n');
    const r = await guard({ taskFiles: ["src/a.test.ts"] });
    expect(r.ok).toBe(false);
    expect(r.violations.join("\n")).toContain("newly skips a test");
    // a skip already committed is not new
    put("src/a.test.ts", 'import { it } from "bun:test";\nit.skip("works", () => {});\n');
    await commitPaths(repo, ["src/a.test.ts"], "skip");
    put("src/a.test.ts", 'import { it } from "bun:test";\nit.skip("works", () => {});\n// edit\n');
    expect((await guard({ taskFiles: ["src/a.test.ts"] })).ok).toBe(true);
  });

  it("counts every line of an untracked new test file as added", async () => {
    put("tests/test_a.py", "import pytest\n\n@pytest.mark.skip\ndef test_a():\n    pass\n");
    const r = await guard({ taskFiles: ["tests/test_a.py"] });
    expect(r.ok).toBe(false);
    expect(r.violations.join("\n")).toContain("tests/test_a.py newly skips a test");
  });

  it("recognises the skip markers and test file names", () => {
    const diff = ["+++ b/x", "+describe.skip('a', f)", "+xit('a', f)", "+xdescribe('a', f)", "+it.todo('a')", "+pytest.skip('r')", "+@unittest.skip('r')", "+ok()", "-it.skip('old')"].join("\n");
    expect(skipLinesInDiff(diff).length).toBe(6);
    expect(["a.test.ts", "a.spec.ts", "test_a.py", "a_test.py"].every(isTestFile)).toBe(true);
    expect(isTestFile("a.ts")).toBe(false);
  });

  it("commits exactly the given paths as one commit and leaves a clean tree", async () => {
    put("src/a.ts", "export const a = 3;\n");
    put("node_modules/p/index.js", "x");
    const before = Number((await git(repo, ["rev-list", "--count", "HEAD"])).out);
    const head = await commitPaths(repo, await changedPaths(repo), "task");
    expect(Number((await git(repo, ["rev-list", "--count", "HEAD"])).out)).toBe(before + 1);
    expect((await git(repo, ["show", "--name-only", "--format=", head])).out.trim()).toBe("src/a.ts");
    expect((await git(repo, ["status", "--porcelain"])).out.trim()).toBe("");
  });
});
