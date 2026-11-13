import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { checkRedStage } from "./taskRedGreen";
import { outsideEnoentOnly } from "./redCrash";
import { outsideEnoentReason } from "./redRules";
import { TYPESCRIPT_COMMANDS } from "./createProject";

const BUN_SYNC_ENOENT = `a.test.ts:
3 | test("a", () => { expect(readFileSync("/tmp/other/nope.txt", "utf8")).toBe("x"); });
                             ^
error: ENOENT: no such file or directory, open '/tmp/other/nope.txt'
      at <anonymous> (/private/tmp/a.test.ts:3:26)
(fail) a [0.15ms]

 0 pass
 1 fail
`;
const BUN_ASYNC_ENOENT = `a.test.ts:
ENOENT: no such file or directory, open '/tmp/other/n2.txt'
    path: "/tmp/other/n2.txt",
   errno: -2,
    code: "ENOENT"

(fail) b [0.74ms]

 0 pass
 1 fail
`;

describe("outsideEnoentOnly (FR189 (4))", () => {
  it("reads the path from a sync and an async bun ENOENT", () => {
    expect(outsideEnoentOnly(BUN_SYNC_ENOENT, ["/work"])).toEqual(["/tmp/other/nope.txt"]);
    expect(outsideEnoentOnly(BUN_ASYNC_ENOENT, ["/work"])).toEqual(["/tmp/other/n2.txt"]);
  });
  it("is null for a path inside a root, in either spelling of the root", () => {
    const out = BUN_SYNC_ENOENT.split("/tmp/other").join("/private/var/w");
    expect(outsideEnoentOnly(out, ["/var/w", "/private/var/w"])).toBeNull();
    expect(outsideEnoentOnly(BUN_SYNC_ENOENT.split("/tmp/other").join("/var/w"), ["/var/w"])).toBeNull();
  });
  it("is null when another error is mixed in, when nothing failed, or when the path is relative", () => {
    expect(outsideEnoentOnly(`${BUN_SYNC_ENOENT}error: expect(received).toBe(expected)\n(fail) c\n`, ["/work"])).toBeNull();
    expect(outsideEnoentOnly(" 0 pass\n 0 fail\n", ["/work"])).toBeNull();
    expect(outsideEnoentOnly(BUN_SYNC_ENOENT.split("/tmp/other/nope.txt").join("nope.txt"), ["/work"])).toBeNull();
  });
  it("does not treat a sibling folder with the same prefix as inside", () => {
    expect(outsideEnoentOnly(BUN_SYNC_ENOENT.split("/tmp/other").join("/work2"), ["/work"])).toEqual(["/work2/nope.txt"]);
  });
  it("builds a plain reason", () => {
    const r = outsideEnoentReason("a.test.ts", ["/x/y.txt"]);
    expect(r.startsWith("Red stage:")).toBe(true);
    expect(r).toContain("a.test.ts");
    expect(r).toContain("/x/y.txt");
    expect(r).toContain("outside");
  });
});

describe("checkRedStage climbing paths and outside reads (FR189 (3), (4))", () => {
  const dirs: string[] = [];
  afterAll(() => {
    for (const d of dirs) rmSync(d, { recursive: true, force: true });
  });
  const git = (cwd: string, ...args: string[]) => {
    const r = Bun.spawnSync(["git", ...args], { cwd });
    if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.toString()}`);
  };
  function repoWith(file: string, source: string): string {
    const dir = mkdtempSync(join(tmpdir(), "red-climb-"));
    dirs.push(dir);
    git(dir, "init", "-q");
    git(dir, "config", "user.name", "t");
    git(dir, "config", "user.email", "t@example.com");
    writeFileSync(join(dir, "README.md"), "base\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", "base");
    writeFileSync(join(dir, file), source);
    return dir;
  }
  const stage = (worktree: string, testFile: string, taskFiles?: string[]) =>
    checkRedStage({ worktree, testFile, unitTestCommand: `bun test ${testFile}`, commands: TYPESCRIPT_COMMANDS, language: "typescript", lintFile: "", taskFiles });
  const head = 'import { test, expect } from "bun:test";\nimport { readFileSync } from "fs";\nimport { resolve, join } from "path";\n';

  it("corrects a climbing path on disk before the run and is a valid red", async () => {
    const src = `${head}test("x", () => {\n  expect(readFileSync(resolve(import.meta.dir, '..', 'x.ts'), 'utf8')).toContain('a');\n});\n`;
    const dir = repoWith("a.test.ts", src);
    const r = await stage(dir, "a.test.ts", ["x.ts"]);
    expect(readFileSync(join(dir, "a.test.ts"), "utf8")).toContain("resolve(import.meta.dir, 'x.ts')");
    expect(r.pathsCorrected).toEqual([{ before: "resolve(import.meta.dir, '..', 'x.ts')", after: "resolve(import.meta.dir, 'x.ts')" }]);
    expect(r.ok).toBe(true);
  }, 60000);

  it("turns down a test whose only failure is a read outside the project", async () => {
    const src = `${head}test("x", () => {\n  expect(readFileSync(join("/tmp", "no-such-dir-zzq", "gone.txt"), 'utf8')).toContain('a');\n});\n`;
    const r = await stage(repoWith("a.test.ts", src), "a.test.ts");
    expect(r.ok).toBe(false);
    expect(r.reason.startsWith("Red stage:")).toBe(true);
    expect(r.reason).toContain("a.test.ts");
    expect(r.reason).toContain("/tmp/no-such-dir-zzq/gone.txt");
    expect(r.reason).toContain("outside");
  }, 60000);

  it("keeps a read of a missing file inside the worktree as a valid red", async () => {
    const dir = repoWith("a.test.ts", "");
    const src = `${head}test("x", () => {\n  expect(readFileSync(${JSON.stringify(join(dir, "missing.txt"))}, 'utf8')).toContain('a');\n});\n`;
    writeFileSync(join(dir, "a.test.ts"), src);
    const r = await stage(dir, "a.test.ts");
    expect(r.ok).toBe(true);
  }, 60000);

  it("turns down an outside read plus an assertion failure", async () => {
    const src = `${head}test("x", () => {\n  expect(readFileSync(join("/tmp", "no-such-dir-zzq", "gone.txt"), 'utf8')).toContain('a');\n});\ntest("y", () => {\n  expect(1).toBe(2);\n});\n`;
    const r = await stage(repoWith("a.test.ts", src), "a.test.ts");
    expect(r.ok).toBe(false);
    expect(r.reason).toContain("/tmp/no-such-dir-zzq/gone.txt");
    expect(r.reason).toContain("outside");
    expect(r.pathsCorrected).toBeUndefined();
  }, 60000);
});
