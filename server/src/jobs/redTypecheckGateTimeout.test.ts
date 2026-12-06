import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { checkRedStage } from "./taskRedGreen";
import { TYPESCRIPT_COMMANDS } from "./createProject";

// FR239 (1), AC238: a typecheck gate run that times out is recorded as a red run and does not reject.
// The gate uses the same timeoutMs as the unit run, so the timeout is kept short; the unit run still fits in it.
const TEST = "src/index.test.ts";
const TIMEOUT_MS = 3000;
const SLOW_TYPECHECK = "sleep 30";

const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});
const git = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", ...args], { cwd });
  if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.toString()}`);
};

/** A real git worktree with one baseline commit, then the test file written so it is the only changed path. */
function repoWith(source: string): string {
  const dir = mkdtempSync(join(tmpdir(), "red-typecheck-timeout-"));
  dirs.push(dir);
  git(dir, "init", "-q");
  git(dir, "config", "user.name", "t");
  git(dir, "config", "user.email", "t@example.com");
  writeFileSync(join(dir, "README.md"), "base\n");
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "-m", "base");
  mkdirSync(dirname(join(dir, TEST)), { recursive: true });
  writeFileSync(join(dir, TEST), source);
  return dir;
}

const stage = (worktree: string, over: { typecheckFile?: string; timeoutMs?: number } = {}) =>
  checkRedStage({ worktree, testFile: TEST, unitTestCommand: `bun test ${TEST}`, commands: TYPESCRIPT_COMMANDS, language: "typescript", lintFile: "", ...over });

// A red test that is accepted when nothing else is wrong: it compiles against nothing it imports and fails at run time.
const RED = `import { expect, test } from "bun:test";
function shout(s: string): string {
  return s.toUpperCase();
}
test("shouts", () => {
  expect(shout(5)).toBe("5");
});
`;

describe("checkRedStage typecheck gate timeout (FR239 (1))", () => {
  it("a typecheck that times out is recorded as a red run and does not reject the red test", async () => {
    const baseline = await stage(repoWith(RED), { timeoutMs: TIMEOUT_MS });
    expect(baseline.ok).toBe(true);

    const r = await stage(repoWith(RED), { typecheckFile: SLOW_TYPECHECK, timeoutMs: TIMEOUT_MS });
    // (1) not rejected with typecheck-failed; the outcome matches the run with no typecheck command
    expect(r.reason).toBe("");
    expect(r.reason).not.toContain("typecheck");
    expect(r.ok).toBe(baseline.ok);
    expect(r.ok).toBe(true);

    // (2) the typecheck run is recorded as a red run that did not finish in time, with a non-zero status
    const tc = r.runs.find((x) => x.command === SLOW_TYPECHECK);
    expect(tc).toBeDefined();
    expect(tc?.exit_status).toBe(1);
    expect(tc?.output).toContain(`The typecheck of ${TEST} did not finish within ${TIMEOUT_MS} ms and was stopped.`);
  }, 60000);
});
