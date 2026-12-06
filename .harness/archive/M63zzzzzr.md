## M63zzzzzr — After a resume, packages the owner already allowed are installed again, and a task cannot commit code that imports an installed package its package list leaves out

Status: DONE

### Outcome

FR234 (AC233). Fix loop round 3's fix (FR137 steps 3 and 4). Run 2026-11-15T07-43-52-754Z-dgvikd, diagnosis `.harness/evidence/e2e/2026-11-15T07-43-52-754Z-dgvikd/diagnosis.md`, its proposed fixes 1 and 2 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: feature e2e-front-end-screen resumed job 1 at task 2 from the run 2026-11-14T22-01-46 checkpoint; in that run the owner allowed @testing-library/react@16.3.2 and @vitejs/plugin-react@4.6.0 during task 2 (exit 0, never committed). resume() (server/src/jobs/jobs.ts ~1456) reset the worktree, putting package.json and bun.lock back to ca9b1e4 while the git-ignored node_modules kept the packages; runJob's RunContext starts with restorePackages: false (~2917) and only the fresh retry (~3194) and split (~3235) set it, so restoreAllowedPackages (FR206 (2), ~4677) never ran (no packages_restored after resumed). Task 2 passed on the leftover node_modules and committed src/App.test.tsx importing @testing-library/react with a package list lacking it (680f2df). Job 2's clean worktree install lacked it and its red gate failed at once on tsc (TS2307), compile_error, job stuck, feature paused. Fix (FR234 (1)): when runJob runs with `from` set (resumed, FR75) and the job has a worktree, the first task attempt of that run calls restoreAllowedPackages (same rules: latest allowed exit-0 request per registry and package missing from the manifest; one packages_restored event; the "Already installed for this job" prompt line). Use a separate RunContext flag (e.g. restoreOnResume) so testSetupAfterReset's afterReset (FR207 (1)) stays as today on a resume. Fix (FR234 (2)): in the task commit path (~5150-5196, after fail-first and before the FR176 (1) lockfile step), TypeScript projects with a root package.json: take bare import/require/export-from specifiers in the task's changed .ts/.tsx/.js/.jsx/.mjs/.cjs files, reduce to package names, skip relative/absolute, node:/bun: prefixes, `bun`, Node built-in module names and names packageInManifest finds; a remaining name with node_modules/<name>/package.json present is a gap. Gap with the job's latest allowed exit-0 request: install again via installPackage (+ setUpAfterInstall as restoreAllowedPackages does), add manifest and lockfile files to the commit, one packages_restored event (detail "task N: put back in the package list before the commit: <spec>"). Gap with no such request: no commit; one check_failed event; failure output "The package list does not name <name>, which <file> imports. Ask for it with add_package." A package absent from both manifest and node_modules is ignored by the guard. Python unchanged. Put the import-name parsing in a small pure helper with unit tests. Existing test assertions: none to change. Checked at planning: jobsPackagesRestore.test.ts covers retry and split only; of the resume tests only jobsJobModel.test.ts (i) has an allowed package (left-pad, fake installer that writes no manifest), so a restore on its resume may run the fake installer once more and add a packages_restored event; its asserted model ops (unload, load, job_chat) are not install calls, so unaffected. The guard acts only on a package on disk in node_modules and missing from the list; tests that write fixture node_modules (jobsDomTestPreload, jobsJestDomMatchers, jobsJestDomTypes, jobsFreshRetryTestSetup, jobsPlaywrightSpecs, jobsWorkerActions, jobsChecks, jobsWorktree) are in the regression groups. Any existing expect line changing is a stop for the owner. Planned tasks: T1 FR234 (1) restore on resume + new test src/http/jobsResumeRestorePackages.test.ts replaying run 2026-11-15T07-43-52-754Z-dgvikd's shape (allowed exit-0 install written to the manifest but not committed, stop, resume: one packages_restored after resumed, prompt line, committed package.json lists it; resume with no allowed request: none) (Mid); T2 FR234 (2) commit guard + pure helper and its unit test, cases in the same new test file (put back from an allowed request and committed with the task; refused with check_failed when no request; listed packages, relative, node:/bun:, built-ins never trip it) (Expensive: changes the commit path); T3 AC checks and focused groups (Cheap). Signals: none (one outcome, about 2 production files). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). The owner's real server (127.0.0.1:7789) is read-only and the fix-loop driver is not started by the build. No live step; the fix loop runs the same test again once this is DONE.

Owns: FR234. Traces to: FR234, AC233, FR206, FR75, FR176, FR70, FR137, FR150. Depends on: M63zzzzzq.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzzzr.md` — RECORDED: 10 of 69 files attributed (rest untracked/uncommitted pre-existing work); C16 and C9 observed (C4 context); 1 edge; 2 claim mismatches: uncommitted C9 working-tree files not claimed by the milestone, C16 has only a Deviations entry (D-M36-1).

### Acceptance Criteria

- [x] **M63zzzzzr-AC1**: Restore on resume: a replay of run 2026-11-15T07-43-52-754Z-dgvikd (task 2's allowed, exit-0 install written to package.json but not committed; job stopped and resumed so the worktree resets while node_modules keeps the package) records one packages_restored event after resumed naming the package, the first worker prompt after the resume holds the "Already installed for this job" line, and the task's commit lists the package in package.json; a resume with no allowed request records no packages_restored (AC233, FR234 (1)).
- [x] **M63zzzzzr-AC2**: Commit guard: a task whose changed test file imports a package present in node_modules but missing from package.json is put back from the job's allowed exit-0 request before the commit (manifest and lockfile in the task's commit, one packages_restored event); with no such request nothing is committed and one check_failed names the package and the file; imports of listed packages, relative paths, node:/bun: specifiers, bun and Node built-ins never trip it; Python projects unchanged (AC233, FR234 (2)).
- [x] **M63zzzzzr-AC3**: Git diff of existing test files from Baseline changes no expect line; prompts and schemas unchanged; server typecheck and the focused test groups pass with counts recorded (AC233).

### Baseline

be7f75630b81c38e6ca0c74068888b6eca5e6f28 on m63zzzzzr-resume-restore-packages

### Evidence

- M63zzzzzr-AC1: jobsResumeRestorePackages.test.ts T1 cases (a) resume restores allowed package (one packages_restored after resumed, prompt line, committed package.json lists it) and (b) no request -> none; pass - .harness/evidence/M63zzzzzr-T1-verifier.log; rerun pass in G1 17/0 - .harness/evidence/M63zzzzzr-T2-verifier.log
- M63zzzzzr-AC2: jobsResumeRestorePackages.test.ts (c) put back before commit (packages_restored 'put back in the package list before the commit: left-pad@1.3.0', package.json and bun.lock in the commit), (d) refused (check_failed 'The package list does not name left-pad, which src/loud.test.ts imports. Ask for it with add_package.', no task_committed), (e) relative/node:/bun:/bun/path/fs/promises no trip - .harness/evidence/M63zzzzzr-T2-verifier.log
- M63zzzzzr-AC2: (e2) listed and installed never trips; (f) Python project guard not run, task commits; importedPackages.test.ts 5 unit tests; G1 19/0 - .harness/evidence/M63zzzzzr-T2b-verifier.log
- M63zzzzzr-AC3: 0 expect lines added/removed in the 4 existing test files vs be7f7563 and none removed in jobsResumeRestorePackages.test.ts vs 0142154f; no prompt or schema file changed; typecheck 0; G1 17/0, G2 26/0, G3 19/0, G4 20/0, G5 17/0, R 16/0 - .harness/evidence/M63zzzzzr-T2-verifier.log; G1 19/0 after T2b - .harness/evidence/M63zzzzzr-T2b-verifier.log

Tasks:
- T1 FR234 (1) restore on resume: Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS, verifier PASS; commit 0142154f
- T2 FR234 (2) commit guard: Top (CROSS_CUTTING), attempt 4 (two worker continuations), worker PASS; verifier FAIL on test coverage only (case (f) Python missing, (e) listed skip unproven), all groups green
  -> T2b test-only gap closure: Mid (NOT_CLEARLY_SPECIFIED), attempt 3, PASS, verifier PASS; T2+T2b committed together 4de72a06
- T3 AC checks and focused groups: Cheap; covered by the T2/T2b verifiers, no separate dispatch

### Validation

- `cd server && bun test src/http/jobsResumeRestorePackages.test.ts src/http/jobsPackagesRestore.test.ts src/jobs/importedPackages.test.ts`
- `cd server && bun test src/http/jobsJobModel.test.ts src/http/jobsStop.test.ts src/http/jobsRestart.test.ts`
- `cd server && bun test src/http/jobsLockedCheckResume.test.ts src/http/jobsRedGreenOldJob.test.ts src/http/jobsWorkerActions.test.ts`
- `cd server && bun test src/http/jobsDomTestPreload.test.ts src/http/jobsJestDomMatchers.test.ts src/http/jobsJestDomTypes.test.ts src/http/jobsFreshRetryTestSetup.test.ts`
- `cd server && bun test src/http/jobsPlaywrightSpecs.test.ts src/http/jobsChecks.test.ts src/http/jobsWorktree.test.ts`
- `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1: PASS, tier Top (opus), reason TOP_ROUTED_TASK_IN_DIFF; scope whole milestone (`git diff be7f75630b81c38e6ca0c74068888b6eca5e6f28 90778f5f`). AC1-AC3 PASS; 0 BLOCKER, 0 IMPORTANT, 1 OPTIONAL (see Follow-ups). Reviewer re-ran: G1 19/0, G2 26/0, G3 19/0, G4 20/0, G5 17/0, planReplay+redReplay 16/0, typecheck 0; full suite not run (owner 2026-10-18 focused tests only). Log `.harness/evidence/M63zzzzzr-review.log`.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-15 from fix loop round 3 (FR137 steps 3 and 4), run 2026-11-15T07-43-52-754Z-dgvikd, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"); diagnosis fixes 1 and 2 as one milestone. 3 criteria; no complexity signals.
- Existing test assertions: none to change (checked at planning; see Outcome). Any existing expect line changing is a stop for the owner.
- Interpretation (recorded): restore on resume uses its own run-context flag so the FR207 (1) test set-up step is unchanged on a resume; the guard is TypeScript-only and flags only a package present in node_modules but missing from the list; the new pure helper file is server/src/jobs/importedPackages.ts (name may differ if a fitting module exists). No plan-reply or red-test fixtures added: the regression test scripts the worker replies itself.
- Pre-existing untracked/modified files left alone and not committed (ownership unclear), as at M63zzzzzq planning.
- T2 made setup-only edits to 4 existing test files (jobsDomTestPreload, jobsJestDomMatchers, jobsJestDomTypes, jobsFreshRetryTestSetup): fixture package lists now name packages their fake installs leave in node_modules, as a real install does; one jobsDomTestPreload test runs on a separately created project with a real bun add of @testing-library/react@16.3.0. No expect line changed.
- Guard interpretation (T2): when re-installing a gap fails, the refusal gains a second line ('The server tried to put ... back ...').
- Observation (T2 verifier): when some gaps are put back and another is refused in the same commit, the guard returns the refusal without the file guard's restoreAfterRejection, so the restored manifest/lockfile may stay uncommitted in the worktree until the next attempt; no test covers this mixed case.
- milestones.md is ~4500 lines, far over the archiving threshold; the only settled milestone not yet archived appears to be M63zzzzzq (most recently settled, so not archivable now) - archive on a later phase.
- Review cycle 1 OPTIONAL: mixed gaps in one commit (one allowed, one with no request) - packageListGuard installs the allowed one before refusing for the other, leaving package.json/bun.lock changes uncommitted and a packages_restored event recorded; next attempt may lose an attempt to the file guard. Fix: classify all gaps first and refuse before installing; add a mixed-case test. Not implemented.
