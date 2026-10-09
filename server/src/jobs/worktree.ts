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
  worktreesDir: string
): Promise<JobWorktree> {
  const base_commit = (await run("git rev-parse HEAD", projectFolder, ["git", "rev-parse", "HEAD"])).trim();
  const branch = `ken-code/${jobId}`;
  const path = join(worktreesDir, jobId);
  await run("git worktree add", projectFolder, ["git", "worktree", "add", "-b", branch, path, base_commit]);
  const install = language === "typescript" ? ["bun", "install", "--frozen-lockfile"] : ["uv", "sync", "--frozen"];
  await run(install.join(" "), path, install);
  return { path, branch, base_commit };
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
