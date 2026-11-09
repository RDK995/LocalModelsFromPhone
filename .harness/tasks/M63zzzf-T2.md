TASK M63zzzf-T2 — commit-time lockfile sync in guardAndCommit, with job-API tests

Tier: Mid (sonnet). Routing: tier mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — ordinary wiring of a settled helper into the job runner's commit path, but the job-API tests need multi-turn fake-model scenarios plus a fake install runner on the existing jobsPackages.test.ts harness.

Goal:
In server/src/jobs/jobs.ts `guardAndCommit` (~lines 3855-3912), after the fail-first block (`if (ff.rejected) {...}`) and before `commitUnlessStopped`, add the FR176 (1) lockfile step, using the helper committed in T1, server/src/jobs/lockfileSync.ts (read it; its exports are `LockLanguage`, `manifestFile`, `lockFiles`, `lockfileToCommit`, `dependencySectionsChanged`, `frozenCheckArgv`, `syncArgvs`). `language` is already computed in guardAndCommit.

Step, exactly:
1. Run it only when ALL hold: `result.changed` includes `manifestFile(language)`; `manifestFiles.length === 0` (no owner-allowed install in this task); no path of `lockFiles(language)` is in `result.changed`; and `dependencySectionsChanged(language, headCopy, worktreeCopy)` is true, where `headCopy` is the manifest's content at the job worktree's HEAD (`git show HEAD:<manifest>` in the worktree, null if that fails — the `git` helper exported from server/src/jobs/taskGuards.ts line 39 may be imported) and `worktreeCopy` is the file read from the worktree (null if missing). Otherwise do nothing new: no command runs and the commit is exactly as today.
2. Run the frozen check `frozenCheckArgv(language)` in the job worktree through `(this.limits.installRunner ?? runInstall)(worktree, argv, this.limits.installTimeoutMs ?? INSTALL_TIMEOUT_MS)` (same pattern as installPackage ~line 3775). Push to `job.checks` `{ at: now(), task: taskIndex, check: "lockfile_sync", command: argv.join(" "), exit_status, output }` and save. If it passes (exit 0 and not timed out), commit exactly as today.
3. If it fails, run each argv of `syncArgvs(language)` in order through the same runner and timeout, recording each as a `lockfile_sync` check; stop at the first failure (non-zero exit or timed_out).
4. All sync steps succeeded: commit `[...result.changed, lockfileToCommit(language)]` (deduplicated) instead of `result.changed`. Everything else after the commit (protected tests, guard record, task_committed event) is unchanged.
5. A sync step failed or timed out: reject the task the same way the fail-first rejection does — nothing committed; push `{ kind: "check_failed", detail: \`task ${taskIndex + 1}: ${output.split("\n")[0]}\` }` and save; return `{ ok: false, output }` where `output` starts with a one-line explanation (e.g. "The package list changed without its lockfile, and bringing the lockfile up to date failed, so nothing was committed.") followed by the failed command and its install output, so the worker's next attempt sees it. If the runner throws, treat it as a failure with the error message as output (the existing catch block also covers this; either is fine as long as nothing is committed).

Unchanged (FR176 (3)): every prompt text, the package-request path (installCommand/runInstall/installPackage, FR70), the file guard's rules (runGuard inputs), createJobWorktree, interaction-deps install (FR166), task checks, fail-first. Do not move the step before the guard or fail-first.

Relevant Requirements:
FR176 (1), (3); AC175 (a), (b), (c), (e). .harness/requirements.md lines 2780-2813 and 4217-4226.

Acceptance Criteria:
- M63zzzf-AC2: Through the job API with a fake install runner: a task whose worker adds a dependency to package.json without bun.lock, frozen check failing and sync writing bun.lock, is committed with bun.lock and package.json (runner saw the frozen check then `bun install` in the job worktree, lockfile_sync recorded); with the sync failing the task commits nothing and a check_failed event carries the install output; a scripts-only package.json change and an owner-allowed install run no lockfile command; the Python path commits uv.lock (AC175 (a)-(c), (e), FR176 (1)).

Tests required — new file server/src/http/jobsLockfileSync.test.ts, built on server/src/http/jobsPackages.test.ts's pattern (fake model, fake `installRunner` passed to createServer with `installTimeoutMs`, createProject for "typescript" and "python" projects, `waitUntil`, `approved`, git helpers). Name each test with "M63zzzf-AC2". Cases:
 (a) TS: the fake worker writes package.json adding a dependency (and no bun.lock), the fake runner fails `bun install --frozen-lockfile` and, for `bun install`, writes a bun.lock file into its cwd and exits 0. Assert: the task's commit (git show --name-only of the task commit on the job branch) contains both package.json and bun.lock; the runner's lockfile calls, in order, were ["bun","install","--frozen-lockfile"] then ["bun","install"], each with cwd equal to the job worktree path; job.checks (via the job API) has `lockfile_sync` entries for both.
 (b) TS: same, but `bun install` exits non-zero with a recognisable output line. Assert: no task_committed event for that attempt (and the task commit does not exist on the branch at that point), a `check_failed` event whose detail contains the explanation's first line, and the worker's next model request contains the install output (if the job retries; assert whichever the existing retry path actually shows — check jobs.ts rather than guessing).
 (c) TS: a scripts-only package.json change → the runner sees no lockfile command and the task commits; and an owner-allowed package request (FR70 path, as in jobsPackages.test.ts) → the runner sees only the package install command, no `--frozen-lockfile` frozen check and no extra `bun install`.
 (d) Python: the fake worker adds an entry to pyproject.toml's [project].dependencies; the runner fails `uv lock --check`, then `uv lock` writes uv.lock and `uv sync` exits 0. Assert the runner saw those three argvs in order and the task commit contains pyproject.toml and uv.lock.
Note: the same `installRunner` may also be called by other paths (createJobWorktree's install, menu checks, package requests). Record all calls and assert on the lockfile commands (frozenCheckArgv/syncArgvs values) by filtering, or on the calls after the task starts; read jobs.ts and worktree.ts to see which paths actually call `limits.installRunner` in the test setup.

Relevant Files:
- server/src/jobs/jobs.ts (guardAndCommit ~3855-3912; installPackage ~3772-3795 for the runner pattern; imports line 20 and 39)
- server/src/jobs/lockfileSync.ts (T1, do not change its exported interface)
- server/src/jobs/packageInstall.ts (InstallRunner type lines 83-88; INSTALL_TIMEOUT_MS)
- server/src/jobs/taskGuards.ts (git helper line 39; commitPaths)
- server/src/http/jobsPackages.test.ts (pattern to copy: fake runner lines 43-62, setup 141-175)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsLockfileSync.test.ts (new)

Constraints:
- Red -> Green -> Refactor: write jobsLockfileSync.test.ts first and see (a), (b), (d) fail against the current code, then change jobs.ts.
- Do not change any existing test file, and no existing test's assertions. Do not change lockfileSync.ts or its test. No new dependencies. Do not weaken tests. Do not change unrelated behaviour.
- Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean (in this repository). Do not commit. Do not switch branches. Do not touch .harness/ except writing your own log under .harness/evidence/M63zzzf-T2-worker.log. Never push. Never contact 127.0.0.1:7789; never restart com.harness.server or use launchctl. Never copy tokens anywhere.
- Tests in the foreground only; never background a command; no polling loops; no full suite.

Tests (run from server/, foreground, one command):
cd server && bun test src/http/jobsLockfileSync.test.ts src/jobs/lockfileSync.test.ts src/http/jobsPackages.test.ts src/http/jobsInteractionDeps.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts)
- Unresolved issues
