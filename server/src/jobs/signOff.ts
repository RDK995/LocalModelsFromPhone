/**
 * The sign-off view (FR72, component C16). `captureSignOff` records what the job changed when it becomes
 * ready for sign-off; `signOffView` builds the phone's view from the job record alone. Only read-only git
 * commands run, and only in the job's own worktree.
 */

import { createHash } from "crypto";
import { readFileSync } from "fs";
import { join } from "path";
import type { Job } from "./jobStore";

const GIT_TIMEOUT_MS = 120_000;

async function git(cwd: string, args: string[]): Promise<string> {
  const proc = Bun.spawn(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe", stdin: "ignore", timeout: GIT_TIMEOUT_MS });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  if (code !== 0) throw new Error(`git ${args[0]} failed (exit ${code})${err.trim() ? `: ${err.trim()}` : ""}`);
  return out;
}

export async function captureSignOff(worktree: { path: string; branch: string; base_commit: string }): Promise<NonNullable<Job["sign_off"]>> {
  const { path: cwd, branch, base_commit } = worktree;
  const head_commit = (await git(cwd, ["rev-parse", "HEAD"])).trim();
  const range = `${base_commit}..${head_commit}`;
  const numstat = await git(cwd, ["diff", "--numstat", "--no-renames", "-z", range]);
  const files: NonNullable<Job["sign_off"]>["files"] = [];
  for (const entry of numstat.split("\0").filter(Boolean)) {
    const [added, removed, ...rest] = entry.split("\t");
    const path = rest.join("\t");
    let sha256 = "";
    try {
      sha256 = createHash("sha256").update(readFileSync(join(cwd, path))).digest("hex");
    } catch {
      // deleted by the job: there is no content at the tip
    }
    files.push({
      path,
      added: Number(added) || 0,
      removed: Number(removed) || 0,
      sha256,
      diff: await git(cwd, ["diff", "--no-renames", range, "--", path]),
    });
  }
  return { at: new Date().toISOString(), base_commit, head_commit, branch, files };
}

/** Built from the record only: no git, no filesystem. */
export function signOffView(job: Job) {
  const signOff = job.sign_off!;
  const finalScenarios = job.checks.find((c) => c.check === "final_scenarios");
  const result = finalScenarios?.exit_status === 0 ? "passed" : "failed";
  return {
    branch: signOff.branch,
    base_commit: signOff.base_commit,
    head_commit: signOff.head_commit,
    scenarios: (job.approved_scenarios?.proposal.scenarios ?? []).map((s) => ({ name: s.name, label: s.label ?? "new", result })),
    checks: job.checks,
    files: signOff.files,
  };
}
