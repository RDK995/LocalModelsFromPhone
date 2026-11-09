TASK M63zzzf-T3 — sign-off backstop: a job whose branch still has a stale lockfile goes stuck itself; tidy T2's check name and failure event

Tier: Mid (sonnet). Routing: tier mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — small addition in runJob's end-of-job path plus job-API tests on the harness T2 built; no structural risk.

Goal (three parts, all in the files allowed below):

A. Backstop (FR176 (2)). In server/src/jobs/jobs.ts `runJob` (~lines 2685-2712), after `runFinalChecks` passed and before `job.sign_off = await captureSignOff(job.worktree)`: resolve `language` from the project already resolved there (`project?.language === "python" ? "python" : "typescript"`). In the job worktree (`job.worktree.path`), get the changed names `git diff --name-only <job.worktree.base_commit> HEAD` (use the `git` helper from server/src/jobs/taskGuards.ts, already imported by T2). When the list includes `manifestFile(language)`, includes none of `lockFiles(language)`, and `dependencySectionsChanged(language, <manifest at base_commit via git show, null if absent>, <manifest at HEAD via git show, null if absent>)` is true, run `frozenCheckArgv(language)` in the worktree through `(this.limits.installRunner ?? runInstall)(path, argv, this.limits.installTimeoutMs ?? INSTALL_TIMEOUT_MS)`, record it in `job.checks` as check `"lockfile_sync"` (with the task field set the way other job-level, non-task checks set it — read how runFinalChecks' records do it) and save. If it failed (non-zero exit, timed out, or the runner threw), call runJob's existing `stuck(detail)` with a detail whose first line says the job's branch changed the package list (name the manifest) without its lockfile and the frozen check failed, followed by the command and its output; then return — the job must not reach `ready_for_sign_off`. If it passed, or the conditions do not hold, carry on exactly as today (no command runs when the conditions do not hold). A failure to run git here: treat as "conditions do not hold" is NOT acceptable silently — call stuck with the git error (same pattern as the captureSignOff catch).

B. Type tidy. In server/src/jobs/jobStore.ts line 242, `export type JobCheck = CheckRecord | (Omit<CheckRecord, "check"> & { check: "package_install" });` — widen the literal to `"package_install" | "lockfile_sync"`, and remove T2's `"lockfile_sync" as CheckName` cast and its comment in jobs.ts `syncLockfile` (~line 3946). Typecheck must stay clean.

C. Failure event carries the install output (AC175 (b): "a check_failed event carrying the install output"). In guardAndCommit's T2 step (~line 3904), the `check_failed` event detail currently is only the explanation's first line. Make the detail `task ${taskIndex + 1}: <explanation sentence> <failed command>: <first non-empty line of the install output>` on one line (keep it one line; truncate the output line to ~200 chars if longer). The `output` returned to the worker stays as T2 wrote it (explanation, command, full output). Extend T2's test (b) in server/src/http/jobsLockfileSync.test.ts to also assert the check_failed detail contains the fake runner's install output line (e.g. "sync-broke"); do not remove or loosen any of its existing assertions.

Relevant Requirements:
FR176 (1) (event), (2), (3); AC175 (b), (d). .harness/requirements.md lines 2780-2813 and 4217-4226.

Acceptance Criteria:
- M63zzzf-AC3: Through the job API, a job whose branch reaches the end with dependency sections changed from base_commit, bun.lock unchanged and a failing frozen check ends stuck with that output, not ready_for_sign_off (AC175 (d), FR176 (2)).
- (supporting M63zzzf-AC2 (b)): the check_failed event carries the install output.

Tests required — add to server/src/http/jobsLockfileSync.test.ts (T2's file; reuse its setup), named "M63zzzf-AC3":
 (1) A TS job where the task adds a dependency to package.json without bun.lock and the fake runner PASSES `bun install --frozen-lockfile` during the task (so the task commits package.json without bun.lock, as in the real incident's stale state), then FAILS it at the end (e.g. the runner counts frozen-check calls, or switches on a flag after task_committed) with a recognisable output line. Assert: the job ends `stuck` (state via the job API), never had a `ready_for_sign_off` event, its stuck detail/event contains that output line, and a `lockfile_sync` check for the end-of-job frozen check is recorded.
 (2) Same scenario but the end-of-job frozen check passes → the job reaches `ready_for_sign_off`.
 (3) A job whose task changes no dependency section (e.g. scripts-only or no package.json change) → no lockfile command at the end, reaches `ready_for_sign_off` (T2's case (c) may be extended to assert this if it already runs to the end).

Relevant Files:
- server/src/jobs/jobs.ts (runJob ~2649-2712: stuck at ~2653, runFinalChecks ~2691, captureSignOff ~2700; guardAndCommit T2 step ~3897-3912; syncLockfile ~3936-3958)
- server/src/jobs/jobStore.ts (JobCheck line 242; worktree type line 256)
- server/src/jobs/lockfileSync.ts (helper; do not change)
- server/src/http/jobsLockfileSync.test.ts (T2's tests; extend)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/jobStore.ts
- server/src/http/jobsLockfileSync.test.ts

Constraints:
- Red -> Green -> Refactor: write the AC3 tests and the extra (b) assertion first and see them fail, then change the code.
- Do not change any other existing test file or any existing test's assertions elsewhere. Do not change lockfileSync.ts or its tests. No prompt text changes. No change to installPackage, createJobWorktree, the guard rules, interaction-deps install or task checks. No new dependencies. Do not weaken tests.
- Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean (in this repository). Do not commit. Do not switch branches. Do not touch .harness/ except your own log .harness/evidence/M63zzzf-T3-worker.log. Never push. Never contact 127.0.0.1:7789; never restart com.harness.server or use launchctl. Never copy tokens anywhere.
- Tests in the foreground only; never background a command; no polling loops; no full suite.

Tests (run from server/, foreground, one command):
cd server && bun test src/http/jobsLockfileSync.test.ts src/http/jobsPackages.test.ts src/http/jobsProgressFields.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts)
- Unresolved issues
