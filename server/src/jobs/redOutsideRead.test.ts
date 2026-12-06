import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { checkRedStage } from "./taskRedGreen";
import { outsideEnoentReads } from "./redCrash";
import { outsideReadsReason } from "./redRules";
import { TYPESCRIPT_COMMANDS } from "./createProject";

const FIXTURE = join(import.meta.dir, "../../fixtures/red-outputs/2026-11-12T08-02-22-353Z-vs5mqp__78026487__t0-a1.txt");

const enoent = (path: string, test: string) =>
  `ENOENT: no such file or directory, open '${path}'\n    path: "${path}",\n    code: "ENOENT"\n(fail) ${test} [0.79ms]\n`;
const MIXED_FAILURES =
  "a.test.ts:\nerror: expect(received).toBe(expected)\nExpected: 2\nReceived: 1\n(fail) sum [0.1ms]\n" +
  "TypeError: f is not a function. (In 'f()', 'f' is undefined)\n(fail) call [0.1ms]\n";

describe("outsideEnoentReads (FR214)", () => {
  it("returns relative outside reads with their test names, mixed with genuine failures", () => {
    const out = MIXED_FAILURES + enoent("../package.json", "pkg > has start") + enoent("../x.txt", "other read");
    const reads = outsideEnoentReads(out, ["/work"], "/work");
    expect(reads).toEqual([
      { path: "../package.json", test: "pkg > has start" },
      { path: "../x.txt", test: "other read" },
    ]);
    const reason = outsideReadsReason("a.test.ts", reads ?? []);
    expect(reason.startsWith("Red stage:")).toBe(true);
    expect(reason).toContain("a.test.ts");
    expect(reason).toContain("pkg > has start");
    expect(reason).toContain("other read");
    expect(reason).toContain("../package.json");
    expect(reason).toContain("../x.txt");
    expect(reason).toContain("outside");
  });

  it("is null for a relative path inside the project, mixed with genuine failures", () => {
    const out = MIXED_FAILURES + enoent("package.json", "p") + enoent("src/x.txt", "q");
    expect(outsideEnoentReads(out, ["/work"], "/work")).toBeNull();
  });

  it("turns down an absolute path outside every root, mixed with genuine failures", () => {
    const out = MIXED_FAILURES + enoent("/tmp/other/n.txt", "abs read");
    expect(outsideEnoentReads(out, ["/work"], "/work")).toEqual([{ path: "/tmp/other/n.txt", test: "abs read" }]);
  });

  it("treats a path inside either spelling of the root as inside, and a same-prefix sibling as outside", () => {
    const inside = enoent("/private/var/w/a.txt", "t") + enoent("/var/w/b.txt", "u");
    expect(outsideEnoentReads(inside, ["/var/w", "/private/var/w"], "/var/w")).toBeNull();
    expect(outsideEnoentReads(enoent("/work2/nope.txt", "t"), ["/work"], "/work")).toEqual([{ path: "/work2/nope.txt", test: "t" }]);
  });

  it("is null when nothing failed, and names the path alone when no test name follows", () => {
    expect(outsideEnoentReads("ENOENT: no such file or directory, open '../x'\n 0 pass\n 0 fail\n", ["/work"], "/work")).toBeNull();
    expect(outsideReadsReason("a.test.ts", [{ path: "../x", test: null }])).toContain("../x");
  });

  it("dedupes the same path and test", () => {
    const twice = enoent("../x.txt", "t") + enoent("../x.txt", "t");
    expect(outsideEnoentReads(twice, ["/work"], "/work")).toEqual([{ path: "../x.txt", test: "t" }]);
  });

  it("turns down the real red output of run vs5mqp job 78026487 task 1", () => {
    const text = readFileSync(FIXTURE, "utf8");
    const reads = outsideEnoentReads(text, ["/work"], "/work");
    expect(reads).toEqual([{ path: "../package.json", test: "package.json start script > package.json contains a start script" }]);
    const reason = outsideReadsReason("src/index.test.ts", reads ?? []);
    expect(reason).toContain("package.json start script > package.json contains a start script");
    expect(reason).toContain("../package.json");
  });
});

describe("checkRedStage outside reads mixed with other failures (FR214)", () => {
  const dirs: string[] = [];
  afterAll(() => {
    for (const d of dirs) rmSync(d, { recursive: true, force: true });
  });
  const git = (cwd: string, ...args: string[]) => {
    const r = Bun.spawnSync(["git", ...args], { cwd });
    if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.toString()}`);
  };
  function repoWith(file: string, source: string): string {
    const dir = mkdtempSync(join(tmpdir(), "red-outside-"));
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
  const stage = (worktree: string, testFile: string) =>
    checkRedStage({ worktree, testFile, unitTestCommand: `bun test ${testFile}`, commands: TYPESCRIPT_COMMANDS, language: "typescript", lintFile: "" });
  const head = 'import { test, expect } from "bun:test";\nimport { readFileSync } from "fs";\nimport { join } from "path";\n';
  const failing = 'test("y", () => {\n  expect(1).toBe(2);\n});\n';

  it("turns down a Bun.file('../x').json() read plus an assertion failure and records the run", async () => {
    const src = `${head}test("pkg", async () => {\n  const p = await Bun.file("../nope-zzq.json").json();\n  expect(p).toBeDefined();\n});\n${failing}`;
    const r = await stage(repoWith("a.test.ts", src), "a.test.ts");
    expect(r.ok).toBe(false);
    expect(r.runs.length).toBeGreaterThan(0);
    expect(r.reason.startsWith("Red stage:")).toBe(true);
    expect(r.reason).toContain("a.test.ts");
    expect(r.reason).toContain("../nope-zzq.json");
    expect(r.reason).toContain("pkg");
    expect(r.reason).toContain("outside");
  }, 60000);

  it("turns down a readFileSync('../x') read plus an assertion failure", async () => {
    const src = `${head}test("rd", () => {\n  expect(readFileSync("../nope-zzq.txt", "utf8")).toContain("a");\n});\n${failing}`;
    const r = await stage(repoWith("a.test.ts", src), "a.test.ts");
    expect(r.ok).toBe(false);
    expect(r.runs.length).toBeGreaterThan(0);
    expect(r.reason).toContain("../nope-zzq.txt");
    expect(r.reason).toContain("outside");
  }, 60000);

  it("keeps a read of a missing file inside the worktree plus an assertion failure as a valid red", async () => {
    const src = `${head}test("rd", () => {\n  expect(readFileSync("missing-zzq.txt", "utf8")).toContain("a");\n});\n${failing}`;
    const r = await stage(repoWith("a.test.ts", src), "a.test.ts");
    expect(r.ok).toBe(true);
  }, 60000);

  it("still turns down a test whose only failure is an absolute outside read", async () => {
    const src = `${head}test("x", () => {\n  expect(readFileSync(join("/tmp", "no-such-dir-zzq", "gone.txt"), "utf8")).toContain("a");\n});\n`;
    const r = await stage(repoWith("a.test.ts", src), "a.test.ts");
    expect(r.ok).toBe(false);
    expect(r.reason.startsWith("Red stage:")).toBe(true);
    expect(r.reason).toContain("a.test.ts");
    expect(r.reason).toContain("/tmp/no-such-dir-zzq/gone.txt");
    expect(r.reason).toContain("outside");
  }, 60000);
});
