import { describe, it, expect, beforeEach, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { commitPaths, git, runGuard } from "./taskGuards";
import { applyEdit } from "./workerTurn";

const base = mkdtempSync(join(tmpdir(), "worker-path-tidy-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));
let repo = "";
let n = 0;
const put = (path: string, content: string) => {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), content);
};

beforeEach(async () => {
  repo = join(base, `r${n++}`);
  mkdirSync(repo, { recursive: true });
  await git(repo, ["init", "-q"]);
  put("src/a.ts", "export const a = 1;\n");
  put("src/b.ts", "export const b = 1;\n");
  await commitPaths(repo, ["."], "start");
});

const whole = (path: string) => ({ action: "edit" as const, path, content: "export const x = 2;\n" });

describe("applyEdit path tidy (FR196 (4))", () => {
  it("allows ./src/a.ts for a task listing src/a.ts and writes the real file", () => {
    const r = applyEdit(repo, ["src/a.ts"], whole("./src/a.ts"), new Map());
    expect(r.ok).toBe(true);
    expect(readFileSync(join(repo, "src/a.ts"), "utf-8")).toBe("export const x = 2;\n");
  });
  it("allows src/a.ts for an old job that stored /src/a.ts", () => {
    expect(applyEdit(repo, ["/src/a.ts"], whole("src/a.ts"), new Map()).ok).toBe(true);
  });
  it("still rejects src/b.ts with the same text", () => {
    const r = applyEdit(repo, ["src/a.ts"], whole("src/b.ts"), new Map());
    expect(r.ok).toBe(false);
    expect(r.text).toBe(`Rejected: "src/b.ts" is not one of this task's files (src/a.ts).`);
    expect(readFileSync(join(repo, "src/b.ts"), "utf-8")).toBe("export const b = 1;\n");
    expect(existsSync(join(repo, "src/a.ts"))).toBe(true);
  });
});

describe("runGuard path tidy (FR196 (4))", () => {
  it("accepts a changed src/a.ts for a task listing ./src/a.ts, still flags src/b.ts", async () => {
    put("src/a.ts", "export const a = 2;\n");
    const ok = await runGuard({ worktree: repo, taskFiles: ["./src/a.ts"], frozen: [], protectedTests: [] });
    expect(ok.violations.join("\n")).not.toContain("not one of this task's files");
    put("src/b.ts", "export const b = 2;\n");
    const bad = await runGuard({ worktree: repo, taskFiles: ["./src/a.ts"], frozen: [], protectedTests: [] });
    expect(bad.violations.join("\n")).toContain("src/b.ts was changed but is not one of this task's files");
  });
});
