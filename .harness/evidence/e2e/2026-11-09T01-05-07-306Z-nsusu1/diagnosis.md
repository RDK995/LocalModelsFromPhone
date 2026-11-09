# Diagnosis: run 2026-11-09T01-05-07-306Z-nsusu1 (e2e-front-end-screen)

## Where it went wrong

Job 1 (815d6033, "boot sequence") finished all three tasks, passed every check and reached sign-off. Job 2
(d2c33180, "Add the screen layout and CSS") then could not even start: making its worktree from the feature
branch runs `bun install --frozen-lockfile` (`server/src/jobs/worktree.ts:41`), and bun refused with
"lockfile had changes, but lockfile is frozen". The feature paused with job 2 stuck. The owner's real server
stayed idle the whole run, so this is not a busy-server stall.

The branch job 1 handed over has a `package.json` that does not match its `bun.lock`. Job 1's sign-off diff
changes `package.json` (adds `react`/`react-dom` `^19.0.0`, `@types/react`/`@types/react-dom` `^19.0.0` and
`vite` `^6.0.0`) but contains **no `bun.lock` change at all**.

## Why

Two things in the code combined; the model's hand edit was the trigger, but the code let it through unchecked.

1. **The reset threw away the allowed installs but kept their packages on disk.** In task 2 the model asked for
   react, react-dom, @types/react-dom and @types/react at 18.2.0; all four were allowed and `bun add --exact`
   updated `package.json` and `bun.lock` in the worktree. The typecheck then failed twice, so the ladder did the
   fresh retry: `resetJobWorktree` (`worktree.ts:123`) runs `git reset --hard HEAD` and `git clean -fd`. That
   reverted `package.json` and `bun.lock` to the last commit (no react), but `node_modules` is ignored and
   `clean -fd` (no `-x`) leaves it, so react 18 stayed installed. The fresh attempt passed typecheck against those
   leftover packages, and task 2 was committed with no dependency recorded anywhere. Checks were now passing on
   packages the committed project does not declare.

2. **Hand-editing `package.json` is allowed and never checked against the lockfile.** Task 3's planned files were
   `["vite.config.ts", "package.json"]` ("Add vite, react, and react-dom dependencies"). With `package.json` in the
   task's files, the file guard (`guardAndCommit`, `jobs.ts:3839`) accepted the model writing dependency entries by
   hand instead of using `add_package`. Nothing ran an install after that edit: lint, typecheck, unit tests and the
   final scenarios all ran against the stale `node_modules`, so everything passed. Only `package.json` was
   committed. The first time anything ran `bun install --frozen-lockfile` on the committed branch was job 2's
   worktree setup, which is where it blew up.

So the model chose to edit `package.json` by hand (a model answer), but the failure class (a committed manifest
whose lockfile does not match, invisible to every check) is a code gap: the harness neither blocks nor detects it.

## Proposed fix

Code fix, deterministic, in three small parts (the first alone would have caught this run):

1. **Lockfile consistency gate before every task commit.** In `guardAndCommit` (`server/src/jobs/jobs.ts`), when
   the task's changed files include a manifest (`package.json` / `pyproject.toml`), run the same frozen install
   used at worktree creation (`bun install --frozen-lockfile` / `uv sync --frozen`) in the job worktree before
   committing. If it fails, reject the task like a guard violation (restore the files, nothing committed) with
   plain feedback: "package.json lists dependencies that are not in the lockfile; dependencies can only be added
   with the add_package action." The same frozen install should also run once at the final checks before
   sign-off, so a job can never hand a branch to the next job that the next job cannot install.

2. **Treat dependency fields as install-only.** In the guard, a hand edit to `dependencies` /
   `devDependencies` / `optionalDependencies` / `peerDependencies` in `package.json` (or `[project].dependencies`
   in `pyproject.toml`) that is not the result of an allowed install in this task is a violation, even when
   `package.json` is in the task's files. Scripts and other fields stay editable. The plan validator can also
   reject a task whose goal is to add dependencies by listing `package.json`/`bun.lock` as files, pointing it at
   `add_package` instead.

3. **Make the reset restore installed packages too.** After `resetJobWorktree`'s `git reset --hard` and
   `git clean -fd`, re-run the frozen install (or clean ignored files with `-x` and reinstall) so `node_modules`
   matches the committed lockfile. Then checks after a fresh retry or a split test the committed project, not
   packages left over from a discarded attempt; here task 2's fresh retry would have failed honestly on the
   missing react and asked for it again.

Tests: a unit test where a task hand-adds a dependency to `package.json` with no lockfile change and is rejected
with nothing committed; one where an allowed `add_package` install (manifest + lockfile) commits cleanly; and one
where a reset after an install leaves `node_modules` without the discarded package.
