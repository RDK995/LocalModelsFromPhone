/**
 * Job worktrees (FR67/FR68, component C16): each job gets its own git worktree on a new branch
 * ken-code/<job id>, made from the project's current commit. Nothing here touches the owner's
 * working tree or index: only `rev-parse` and `worktree add` run in the project folder.
 */

import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

export interface JobWorktree {
  path: string;
  branch: string;
  base_commit: string;
}

export const WORKTREE_COMMAND_TIMEOUT_MS = 120_000;

async function run(label: string, cwd: string, cmd: string[]): Promise<string> {
  const proc = Bun.spawn(cmd, { cwd, stdout: "pipe", stderr: "pipe", stdin: "ignore", timeout: WORKTREE_COMMAND_TIMEOUT_MS });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  if (code !== 0) {
    throw new Error(`${label} failed (exit ${code})${err.trim() ? `: ${err.trim()}` : ""}`);
  }
  return out;
}

export async function createJobWorktree(
  projectFolder: string,
  language: "typescript" | "python",
  jobId: string,
  worktreesDir: string,
  /** FR104: a feature job starts from this ref (the feature branch) instead of the project's HEAD. */
  baseRef?: string
): Promise<JobWorktree> {
  const ref = baseRef ?? "HEAD";
  const base_commit = (await run(`git rev-parse ${ref}`, projectFolder, ["git", "rev-parse", ref])).trim();
  const branch = `ken-code/${jobId}`;
  const path = join(worktreesDir, jobId);
  await run("git worktree add", projectFolder, ["git", "worktree", "add", "-b", branch, path, base_commit]);
  const install = language === "typescript" ? ["bun", "install", "--frozen-lockfile"] : ["uv", "sync", "--frozen"];
  await run(install.join(" "), path, install);
  return { path, branch, base_commit };
}

/**
 * FR104: the feature's branch, ken-code/feature-<id>, at the project's current commit. Only `rev-parse` and `branch` run in the
 * project folder: no checkout, worktree, stash or add, so the owner's branch, working tree, index and uncommitted changes stay as they are.
 */
export async function createFeatureBranch(projectFolder: string, featureId: string): Promise<{ branch: string; base_commit: string }> {
  const base_commit = (await run("git rev-parse HEAD", projectFolder, ["git", "rev-parse", "HEAD"])).trim();
  const branch = `ken-code/feature-${featureId}`;
  await run("git branch", projectFolder, ["git", "branch", branch, base_commit]);
  return { branch, base_commit };
}

/**
 * FR105: runs `fn` on a temporary detached worktree of `branch` (under the system temp directory), so the code as it is on the branch
 * can be read without touching the project folder's own checkout. The worktree is always removed, also when `fn` throws.
 */
export async function withBranchCheckout<T>(projectFolder: string, branch: string, fn: (dir: string) => Promise<T>): Promise<T> {
  const holder = mkdtempSync(join(tmpdir(), "branch-checkout-"));
  const dir = join(holder, "checkout");
  try {
    await run("git worktree add", projectFolder, ["git", "worktree", "add", "--detach", dir, `refs/heads/${branch}`]);
    try {
      return await fn(dir);
    } finally {
      await run("git worktree remove", projectFolder, ["git", "worktree", "remove", "--force", dir]).catch(() => {});
    }
  } finally {
    rmSync(holder, { recursive: true, force: true });
    await run("git worktree prune", projectFolder, ["git", "worktree", "prune"]).catch(() => {});
  }
}

/** The commit a local branch points at, in the project folder (`git rev-parse --verify`). */
export async function branchTip(projectFolder: string, branch: string): Promise<string> {
  return (await run("git rev-parse", projectFolder, ["git", "rev-parse", "--verify", `refs/heads/${branch}`])).trim();
}

/**
 * FR104: moves `branch` on to `toCommit` as a fast-forward only: allowed when the branch's current tip is an ancestor of `toCommit`.
 * Only `rev-parse`, `merge-base --is-ancestor` and `update-ref` run in the project folder: no checkout, merge or push.
 * @throws Error in plain words when the branch cannot be moved on
 */
export async function fastForwardBranch(projectFolder: string, branch: string, toCommit: string): Promise<void> {
  const ref = `refs/heads/${branch}`;
  let old: string;
  try {
    old = (await run("git rev-parse", projectFolder, ["git", "rev-parse", "--verify", ref])).trim();
  } catch {
    throw new Error(`the branch ${branch} can no longer be found`);
  }
  if (old === toCommit) return;
  try {
    await run("git merge-base", projectFolder, ["git", "merge-base", "--is-ancestor", old, toCommit]);
  } catch {
    throw new Error(`the branch ${branch} has moved on, so the job's work does not sit on top of it`);
  }
  try {
    await run("git update-ref", projectFolder, ["git", "update-ref", ref, toCommit, old]);
  } catch (error) {
    throw new Error(`the branch ${branch} could not be updated (${error instanceof Error ? error.message : String(error)})`);
  }
}

/** Deletes the job's own branch, ken-code/<job id>, in the project folder. Refuses any other branch name. */
export async function deleteJobBranch(projectFolder: string, jobId: string, branch: string): Promise<void> {
  if (branch !== `ken-code/${jobId}`) throw new Error(`refusing to delete branch ${branch}: it is not ken-code/${jobId}`);
  await run("git branch -D", projectFolder, ["git", "branch", "-D", branch]);
}

/** Removes the job's worktree directory (force: it holds untracked install output). The branch is kept. */
export async function removeJobWorktree(projectFolder: string, worktreePath: string): Promise<void> {
  await run("git worktree remove", projectFolder, ["git", "worktree", "remove", "--force", worktreePath]);
}

/**
 * Puts the job's worktree back at its last commit (FR75 resume): tracked changes are discarded and
 * untracked files removed. Ignored files (install output such as node_modules) are kept: no -x.
 */
export async function resetJobWorktree(worktreePath: string): Promise<void> {
  await run("git reset --hard", worktreePath, ["git", "reset", "--hard", "HEAD"]);
  await run("git clean", worktreePath, ["git", "clean", "-fd"]);
}

/**
 * Takes back the commit a job step made after the job was stopped (FR73): the branch moves back one commit
 * and the changes stay in the worktree, for the stop's reset to discard.
 */
export async function undoLastCommit(worktreePath: string): Promise<void> {
  await run("git reset --soft", worktreePath, ["git", "reset", "--soft", "HEAD~1"]);
}

/**
 * FR67 (amended 2026-10-23, 2026-10-24): puts the job's branch and worktree back at `commit` (the job's starting commit, or a fix
 * round's starting commit) when locked step definitions are sent back. Runs inside the job's own worktree only, so only the job's branch moves; untracked files are removed,
 * ignored install output is kept.
 */
export async function resetJobBranchTo(worktreePath: string, commit: string): Promise<void> {
  await run("git reset --hard", worktreePath, ["git", "reset", "--hard", commit]);
  await run("git clean", worktreePath, ["git", "clean", "-fd"]);
}

/** The worktree's HEAD commit, read synchronously; null when it cannot be read. */
export function headCommitSync(worktreePath: string): string | null {
  try {
    const r = Bun.spawnSync(["git", "rev-parse", "HEAD"], { cwd: worktreePath, stdout: "pipe", stderr: "ignore", stdin: "ignore" });
    const sha = new TextDecoder().decode(r.stdout).trim();
    return r.exitCode === 0 && /^[0-9a-f]{40}$/.test(sha) ? sha : null;
  } catch {
    return null;
  }
}

/** The commits on the worktree's branch after `base`, oldest first, with their subjects. */
export async function commitsSince(worktreePath: string, base: string): Promise<Array<{ sha: string; subject: string }>> {
  const out = await run("git log", worktreePath, ["git", "log", "--reverse", "--format=%H%x1f%s", `${base}..HEAD`]);
  return out
    .split("\n")
    .filter((line) => line.includes("\x1f"))
    .map((line) => {
      const [sha, subject] = line.split("\x1f");
      return { sha, subject };
    });
}

/** The paths that differ between two commits. */
export async function changedPathsBetween(worktreePath: string, from: string, to: string): Promise<string[]> {
  return (await run("git diff --name-only", worktreePath, ["git", "diff", "--name-only", from, to])).split("\n").filter(Boolean);
}

/** A file's content at a commit. */
export async function fileAtCommit(worktreePath: string, commit: string, path: string): Promise<string> {
  return run("git show", worktreePath, ["git", "show", `${commit}:${path}`]);
}
