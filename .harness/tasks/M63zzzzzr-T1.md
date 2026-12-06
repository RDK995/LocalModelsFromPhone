TASK M63zzzzzr-T1   (tier: Mid, model sonnet, reason ORDINARY_IMPLEMENTATION - one run-context flag reusing the existing FR206 (2) restore path on a resume)

Read first: .harness/tasks/_M63zzzzzr-rules.txt (session rules, test groups).

Goal:
FR234 (1) only: after a resume resets the worktree, the packages the owner already allowed in the job are installed again before the first worker prompt of that run. Built red -> green -> refactor.

Relevant Requirements:
FR234 (1) and AC233 in .harness/requirements.md (grep -n 'FR234' / 'AC233'; read the full bullets). Milestone M63zzzzzr ### Outcome in .harness/milestones.md (grep -n '^## M63zzzzzr'). Diagnosis: .harness/evidence/e2e/2026-11-15T07-43-52-754Z-dgvikd/diagnosis.md (fix 1 here; fix 2, the commit guard, is task T2 and NOT to be done here).

Exact behaviour (server/src/jobs/jobs.ts):
- RunContext (~561-621) has `restorePackages: boolean`; runJob builds ctx at ~2917 with restorePackages: false; fresh retry (~3194) and split (~3235) set it true; the task attempt at ~3754 reads it as `afterReset`, calls restoreAllowedPackages (~4677) and passes afterReset into testSetupAfterReset (FR207 (1)).
- Add a separate RunContext flag (e.g. `restoreOnResume`). When runJob runs with `from` set (a resumed job, FR75 — find how runJob receives the resume point from resume() ~1456) and the job has a worktree, set it true. The first task attempt of that run calls restoreAllowedPackages when restorePackages OR restoreOnResume is set, then clears both. testSetupAfterReset must still receive afterReset = the old restorePackages value only (so FR207 (1)'s test set-up decision is unchanged on a resume).
- Same rules as today's restore: latest allowed exit-0 request per registry and package, missing from the manifest; one packages_restored event; the "Already installed for this job: ..." prompt line. A resume with no allowed request, or with every allowed package already in the manifest, installs nothing and records nothing.
- The restored manifest/lockfile files must reach the task's commit the same way they do after a fresh retry/split today (check how `restored.files` is used).

New test file server/src/http/jobsResumeRestorePackages.test.ts (reuse the harness of server/src/http/jobsPackagesRestore.test.ts and the stop/resume pattern of jobsJobModel.test.ts / jobsLockedCheckResume.test.ts; scripted worker, fake installer as in jobsPackagesRestore; no fixtures added):
 (a) AC1 replay of run 2026-11-15T07-43-52-754Z-dgvikd's shape: TypeScript job with two tasks; during task 2's attempt the worker asks for a package, the owner allows it, the (fake) install exits 0 and writes the package into package.json (and node_modules/<name>/package.json) but nothing is committed; the job is stopped and resumed at task 2 so resume() resets the worktree (package.json back without it) while node_modules keeps it. Expect: exactly one packages_restored event after the `resumed` event, naming the package; the first worker prompt sent after the resume contains "Already installed for this job"; after task 2 commits, `git show HEAD:package.json` (task 2's commit) lists the package.
 (b) Resume with no allowed request: no packages_restored event at all.
 Show (a) failing before the change (red evidence: failing test names and the failing expectation).

Relevant Files:
- server/src/jobs/jobs.ts (RunContext ~561-621, resume ~1456, runJob ~2917, ~3194, ~3235, task attempt ~3754-3770, restoreAllowedPackages ~4677)
- server/src/http/jobsPackagesRestore.test.ts, server/src/http/jobsJobModel.test.ts, server/src/http/jobsLockedCheckResume.test.ts (patterns; read only)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsResumeRestorePackages.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. All session rules apply.
- Restore after a fresh retry or split, resume's reset and its `resumed` event, prompts and schemas: unchanged.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsResumeRestorePackages.test.ts src/http/jobsPackagesRestore.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsJobModel.test.ts src/http/jobsStop.test.ts src/http/jobsRestart.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsLockedCheckResume.test.ts src/http/jobsFreshRetryTestSetup.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines)
- Test result
- Red evidence (new tests failing before the change: failing test names)
- Setup-only edits to existing tests (should be none)
- Interpretations made
- Unresolved issues
