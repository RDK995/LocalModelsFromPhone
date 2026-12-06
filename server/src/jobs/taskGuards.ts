/**
 * The file guard and the commit for one finished task (FR69, FR67, component C16). After the four
 * checks pass, the server looks at what changed in the job worktree: only the task's files may have
 * changed, no frozen or protected file may have changed or gone, and no test may be newly skipped.
 * A task that passes is committed as one commit on the job branch; one that fails is restored to a
 * state the worker can continue from. Git runs without a shell; nothing is pushed, merged or reset.
 */

import { createHash } from "crypto";
import { existsSync, readFileSync, rmSync } from "fs";
import { join } from "path";
import { pathKey } from "./projectPath";

export interface HashedFile {
  path: string;
  sha256: string;
}

export interface GuardResult {
  ok: boolean;
  /** One line per violation; empty when ok. */
  violations: string[];
  /** Paths changed against HEAD (tracked modified or deleted, and untracked not ignored). */
  changed: string[];
}

const MAX_VIOLATION_CHARS = 2000;
const IDENTITY = ["-c", "user.name=Ken Code", "-c", "user.email=ken-code@localhost"];

/** Skip markers (TypeScript and Python) that may not newly appear in a test file. */
const SKIP_MARKERS: RegExp[] = [
  /\b(?:test|it|describe)\.skip\s*\(/,
  /\.todo\s*\(/,
  /\b(?:xit|xdescribe)\s*\(/,
  /@pytest\.mark\.skip\b/,
  /@unittest\.skip/,
  /\bpytest\.skip\s*\(/,
];

export async function git(cwd: string, args: string[]): Promise<{ code: number; out: string; err: string }> {
  const proc = Bun.spawn(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { code, out, err };
}

export const sha256Of = (file: string) => createHash("sha256").update(readFileSync(file)).digest("hex");

/** The JavaScript and TypeScript extensions the server treats as source (taskPlan.ts builds SOURCE_EXT from this list). */
export const JS_TS_EXTS = ["ts", "tsx", "js", "jsx", "mjs", "cjs"] as const;

const JS_TS_TEST_NAME = new RegExp(`\\.(test|spec)\\.(${JS_TS_EXTS.join("|")})$`);

export const isTestFile = (path: string): boolean => {
  const name = path.split("/").pop() ?? path;
  return JS_TS_TEST_NAME.test(name) || /^test_.*\.py$/.test(name) || /_test\.py$/.test(name);
};

/** Added lines of `text` (a unified diff, -U0) that carry a skip marker. */
export function skipLinesInDiff(diff: string): string[] {
  return diff
    .split("\n")
    .filter((l) => l.startsWith("+") && !l.startsWith("+++"))
    .map((l) => l.slice(1))
    .filter((l) => SKIP_MARKERS.some((m) => m.test(l)));
}

/** Changed paths against HEAD: tracked modified/deleted plus untracked files that are not ignored. */
export async function changedPaths(worktree: string): Promise<string[]> {
  const r = await git(worktree, ["status", "--porcelain", "-z", "--untracked-files=all"]);
  if (r.code !== 0) throw new Error(`git status failed: ${r.err.trim()}`);
  const parts = r.out.split("\0").filter((p) => p !== "");
  const paths: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const status = parts[i].slice(0, 2);
    paths.push(parts[i].slice(3));
    // a rename or copy is followed by its source path
    if (status.includes("R") || status.includes("C")) paths.push(parts[++i]);
  }
  return [...new Set(paths)].sort();
}

export async function isTracked(worktree: string, path: string): Promise<boolean> {
  return (await git(worktree, ["ls-files", "--error-unmatch", "--", path])).code === 0;
}

/** Runs every guard rule and reports all violations together. Changes nothing. */
export async function runGuard(input: {
  worktree: string;
  taskFiles: string[];
  frozen: HashedFile[];
  protectedTests: HashedFile[];
}): Promise<GuardResult> {
  const { worktree, taskFiles } = input;
  const changed = await changedPaths(worktree);
  const violations: string[] = [];
  const taskKeys = new Set(taskFiles.map((f) => pathKey(f)));
  for (const p of changed) {
    if (!taskKeys.has(pathKey(p))) violations.push(`${p} was changed but is not one of this task's files (${taskFiles.join(", ")}); the change was undone.`);
  }
  const check = (list: HashedFile[], what: string) => {
    for (const f of list) {
      const full = join(worktree, f.path);
      if (!existsSync(full)) violations.push(`${what} file ${f.path} was deleted; it was restored.`);
      else if (sha256Of(full) !== f.sha256) violations.push(`${what} file ${f.path} was changed; it was restored.`);
    }
  };
  check(input.frozen, "Frozen check");
  check(input.protectedTests, "Protected test");
  for (const p of changed) {
    if (!isTestFile(p) || !existsSync(join(worktree, p))) continue;
    let added: string[];
    if (await isTracked(worktree, p)) {
      added = skipLinesInDiff((await git(worktree, ["diff", "HEAD", "-U0", "--", p])).out);
    } else {
      added = readFileSync(join(worktree, p), "utf-8").split("\n").filter((l) => SKIP_MARKERS.some((m) => m.test(l)));
    }
    for (const line of added) violations.push(`${p} newly skips a test: ${line.trim()}. Do not skip tests; make them pass.`);
  }
  return { ok: violations.length === 0, violations, changed };
}

/** The violation text sent to the worker, capped. */
export function violationText(violations: string[]): string {
  const text = `The file guard rejected the task and nothing was committed.\n- ${violations.join("\n- ")}`;
  return text.length <= MAX_VIOLATION_CHARS ? text : `${text.slice(0, MAX_VIOLATION_CHARS)}...`;
}

/**
 * After a rejection: out-of-list tracked changes and frozen/protected files go back to HEAD,
 * out-of-list untracked files are removed. Allowed-file changes stay for the worker to fix.
 */
export async function restoreAfterRejection(input: {
  worktree: string;
  taskFiles: string[];
  frozen: HashedFile[];
  protectedTests: HashedFile[];
  changed: string[];
}): Promise<void> {
  const { worktree } = input;
  const guarded = new Set([...input.frozen, ...input.protectedTests].map((f) => f.path));
  const targets = new Set(input.changed.filter((p) => !input.taskFiles.some((f) => pathKey(f) === pathKey(p))));
  for (const p of guarded) targets.add(p);
  for (const p of targets) {
    if (await isTracked(worktree, p)) {
      await git(worktree, ["checkout", "HEAD", "--", p]);
    } else if (!guarded.has(p)) {
      rmSync(join(worktree, p), { recursive: true, force: true });
    }
  }
}

/** Commit exactly `paths` (and nothing else) on the worktree's branch. Returns the new commit's sha. */
export async function commitPaths(worktree: string, paths: string[], message: string): Promise<string> {
  if (paths.length > 0) {
    const add = await git(worktree, ["add", "-A", "--", ...paths]);
    if (add.code !== 0) throw new Error(`git add failed: ${add.err.trim()}`);
  }
  const commit = await git(worktree, [...IDENTITY, "commit", "-q", "--allow-empty", "--no-verify", "-m", message]);
  if (commit.code !== 0) throw new Error(`git commit failed: ${(commit.err || commit.out).trim()}`);
  const head = await git(worktree, ["rev-parse", "HEAD"]);
  return head.out.trim();
}
