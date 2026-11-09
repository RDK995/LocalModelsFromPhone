# Diagnosis: run 2026-11-09T09-27-37-643Z-5qru72 (e2e-front-end-screen)

## Where it went wrong

Job 1 (8a3eaaa7, "add React, react-dom, vite and @vitejs/plugin-react to package.json, plus vite.config.ts") finished both tasks and reached `ready_for_sign_off` at 09:46:00. Its task 1 commit (ef1a843) changed `package.json` only (diff `397930a..f469bf8`, new dependencies and devDependencies plus a `dev` script). `bun.lock` was not touched, and no package request was made (`package_requests: []`, no `bun add` or `bun install` anywhere in the job).

Job 2 (7f64b023, "Add HTML entry point and React mount") was approved at 09:48:49. 0.1 s later it went `stuck`, and the feature paused. The cause: `createJobWorktree` (`server/src/jobs/worktree.ts:41`) runs `bun install --frozen-lockfile` on the feature branch, which now held job 1's commit. Bun stopped with "lockfile had changes, but lockfile is frozen", because `package.json` listed packages that `bun.lock` did not.

The owner's real server stayed idle for the whole run (report.md, runner.log), so this was not a busy-server stall.

## Why

The plan's task 1 named `package.json` as an allowed file. So the worker added the four packages by editing the manifest by hand instead of going through the package request path (`installCommand`/`runInstall` in `server/src/jobs/packageInstall.ts`). That path runs `bun add --exact` and updates `bun.lock` with the manifest.

Nothing in the code caught the mismatch:
- The file guard in `guardAndCommit` (`server/src/jobs/jobs.ts:3855`) only checks *which* files changed. `package.json` was a task file, so it passed, and the commit went in without `bun.lock`.
- The task's checks only *read* `package.json` ("package.json lists the package …", "has the script …"). They passed without anything being installed.
- The first place that runs a frozen install is the *next* job's worktree setup. That job dies before it starts, and the cause is far away from the job that broke it.

The model chose to hand-edit, but the code allowed it and checked nothing. This is a code gap: a job can commit a dependency change in `package.json` with no matching lockfile, and every later job on the feature branch is then blocked.

## Proposed fix

A code fix, deterministic, with no prompt change:

1. **Auto-correct at commit time** (`guardAndCommit`, `server/src/jobs/jobs.ts`). After the guard passes and before the commit, if the changed files include `package.json` (or `pyproject.toml` for Python), run the frozen install check (`bun install --frozen-lockfile` / `uv sync --frozen`, the same command `createJobWorktree` uses) in the job worktree. If it fails, run the non-frozen sync (`bun install` / `uv lock` + `uv sync`) to bring the lockfile up to date, then add `bun.lock` (or `uv.lock`) to the files being committed. If that sync fails too, reject the task with the install output, as any other failed check is rejected, so the worker sees it and can retry. Downloads from the normal registry are already allowed for builds, and the same install runner and time limit (`runInstall`, `INSTALL_TIMEOUT_MS`) can be reused. A side benefit: the packages really get installed, so later checks in the same job run against them.
2. **Backstop before hand-off.** Before a job is marked `ready_for_sign_off` (or before its branch is fast-forwarded into the feature branch), run the same frozen install on the job branch's tip. If it fails, mark *this* job stuck with that output. Then a broken lockfile can never reach the feature branch and stall a different job.

Tests: a fake worker that edits `package.json` dependencies without the lockfile. Expect (1) `bun.lock` committed alongside it and a frozen install passing on the job branch, and (2) with a failing install runner, the task is rejected and nothing is committed.
