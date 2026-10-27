/**
 * Job worktrees (FR67/FR68, component C16): each job gets its own git worktree on a new branch
 * ken-code/<job id>, made from the project's current commit. Nothing here touches the owner's
 * working tree or index: only `rev-parse` and `worktree add` run in the project folder.
 */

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
