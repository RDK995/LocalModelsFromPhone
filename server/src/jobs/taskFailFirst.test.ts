import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, existsSync, symlinkSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { git } from "./taskGuards";
import { newTestFiles, runFailFirst, withHeadState } from "./taskFailFirst";

const dirs: string[] = [];
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

async function repo(): Promise<string> {
  const d = mkdtempSync(join(tmpdir(), "failfirst-"));
  dirs.push(d);
  mkdirSync(join(d, "src"));
  writeFileSync(join(d, "src/a.ts"), "old\n");
  writeFileSync(join(d, "src/a.test.ts"), "old test\n");
  await git(d, ["init", "-q"]);
  await git(d, ["add", "-A"]);
  await git(d, ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "init"]);
  return d;
}

/** FR70: the unit command must be on the allow-list; these runs use `true` / `false`, so the project's FR63 commands name them. */
const ALLOW = { commands: { unit: "true", typecheck: "false", lint: "true", scenarios: "true" }, language: "typescript" as const };

describe("fail-first helper", () => {
  it("counts only new (untracked) test files as new tests", async () => {
    const d = await repo();
    writeFileSync(join(d, "src/a.ts"), "new\n");
    writeFileSync(join(d, "src/a.test.ts"), "edited\n");
    writeFileSync(join(d, "src/b.test.ts"), "b\n");
    writeFileSync(join(d, "src/test_c.py"), "c\n");
    writeFileSync(join(d, "src/c.ts"), "c\n");
    const changed = ["src/a.ts", "src/a.test.ts", "src/b.test.ts", "src/test_c.py", "src/c.ts", "src/gone.test.ts"];
    expect(await newTestFiles(d, changed)).toEqual(["src/b.test.ts", "src/test_c.py"]);
  });

  it("puts the other files back to HEAD during the run and restores them byte-identical afterwards", async () => {
    const d = await repo();
    const bytes = Buffer.from([0, 1, 2, 255, 10, 13]);
    writeFileSync(join(d, "src/a.ts"), bytes);
    writeFileSync(join(d, "src/new.ts"), "brand new\n");
    rmSync(join(d, "src/a.test.ts"));
    let during: Record<string, string | null> = {};
    await withHeadState(d, ["src/a.ts", "src/new.ts", "src/a.test.ts"], async () => {
      const read = (p: string) => (existsSync(join(d, p)) ? readFileSync(join(d, p), "utf-8") : null);
      during = { a: read("src/a.ts"), n: read("src/new.ts"), t: read("src/a.test.ts") };
    });
    expect(during).toEqual({ a: "old\n", n: null, t: "old test\n" });
    expect(readFileSync(join(d, "src/a.ts")).equals(bytes)).toBe(true);
    expect(readFileSync(join(d, "src/new.ts"), "utf-8")).toBe("brand new\n");
    expect(existsSync(join(d, "src/a.test.ts"))).toBe(false);
  });

  it("restores the files even when the body throws", async () => {
    const d = await repo();
    writeFileSync(join(d, "src/a.ts"), "worker\n");
    await expect(withHeadState(d, ["src/a.ts"], async () => { throw new Error("boom"); })).rejects.toThrow("boom");
    expect(readFileSync(join(d, "src/a.ts"), "utf-8")).toBe("worker\n");
  });

  it("does nothing when the task adds no new test file", async () => {
    const d = await repo();
    writeFileSync(join(d, "src/a.ts"), "new\n");
    const r = await runFailFirst({ worktree: d, changed: ["src/a.ts"], unitTestCommand: "false", taskFiles: ["src/a.ts"], ...ALLOW });
    expect(r).toEqual({ newTests: [], rejected: false, output: "" });
  });

  it("rejects a new test that passes before the change and accepts one that fails", async () => {
    const d = await repo();
    writeFileSync(join(d, "src/b.test.ts"), "b\n");
    const pass = await runFailFirst({ worktree: d, changed: ["src/b.test.ts"], unitTestCommand: "true", taskFiles: [], ...ALLOW });
    expect(pass).toMatchObject({ rejected: true, exitStatus: 0, command: "true" });
    expect(pass.output).toContain("passed before the change");
    const fail = await runFailFirst({ worktree: d, changed: ["src/b.test.ts"], unitTestCommand: "false", taskFiles: [], ...ALLOW });
    expect(fail).toMatchObject({ rejected: false, exitStatus: 1, newTests: ["src/b.test.ts"] });
  });
});

describe("fail-first unit command through a symlink pointing outside (M44a review cycle 2, Finding 1)", () => {
  it("is refused and recorded with exit 126, and the outside test is not run", async () => {
    const d = await repo();
    const out = mkdtempSync(join(tmpdir(), "failfirst-outside-"));
    dirs.push(out);
    const marker = join(out, "marker");
    writeFileSync(join(out, "a.test.ts"), `import { test } from "bun:test";\nimport { writeFileSync } from "fs";\ntest("outside", () => writeFileSync(${JSON.stringify(marker)}, "ran"));\n`);
    symlinkSync(out, join(d, "link"));
    writeFileSync(join(d, "src/b.test.ts"), "b\n");
    const r = await runFailFirst({ worktree: d, changed: ["src/b.test.ts"], unitTestCommand: "bun test ./link/a.test.ts", taskFiles: [], ...ALLOW });
    expect(r).toMatchObject({ rejected: true, exitStatus: 126, command: "bun test ./link/a.test.ts" });
    expect(r.output).toContain('"./link/a.test.ts"');
    expect(existsSync(marker)).toBe(false);
  }, 30000);
});

describe("fail-first run of a bare Python tool (M51zc-AC2)", () => {
  it("runs and records `uv run pytest ...` for a project whose commands use uv run", async () => {
    const d = await repo();
    writeFileSync(join(d, "src/test_b.py"), "b\n");
    const commands = { unit: "uv run pytest", typecheck: "uv run pyright", lint: "uv run ruff check", scenarios: "uv run behave" };
    const r = await runFailFirst({ worktree: d, changed: ["src/test_b.py"], unitTestCommand: "pytest src/test_b.py", taskFiles: [], commands, language: "python" });
    expect(r.command).toBe("uv run pytest src/test_b.py");
    expect(r.exitStatus).not.toBe(126);
  }, 60000);
});
