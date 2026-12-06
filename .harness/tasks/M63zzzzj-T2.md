TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "package re-install after the ladder's two worktree resets reusing installPackage, one prompt line and a free repeat answer, proven by a new job-API test".

Goal:
FR206 (2) "Allowed packages come back after a reset": after the job runner resets the worktree for a fresh-conversation retry or for a split, the packages the owner already allowed (and that installed with exit 0) earlier in the same job are re-installed before the worker's first turn, the worker is told so in one prompt line, and a repeat add_package for one of them is answered at once without using a turn.

Relevant Requirements:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3944-3983 (FR206; read parts (2), (3), (4)) and lines 5662-5669 (AC205 (b), (c)).
- Behaviour, precisely:
  - The two resets in scope are both in `climbLadder` in server/src/jobs/jobs.ts: the fresh retry (`if (n === 2) { await resetJobWorktree(worktree); step("task_retry_fresh", ...) }`, ~2946) and the split (`await resetJobWorktree(worktree); // FR162: the first sub-task starts from the last commit`, ~2981). No other reset (resume, stop, sendRedTestBack, sendBackLockedChecks, the in-loop clash/isolation resets, checkRed) restores anything.
  - Mark the reset on the run context (RunContext; find its definition) so the next `workTask` call (~3342) restores at its start, before the first worker prompt is built, and clears the mark. (Restoring inside workTask is required so the restored manifest files go into that attempt's `manifestFiles` and the task commit accepts them, exactly as an add_package install does: `manifestFiles.push(...MANIFEST_FILES[registry])`.)
  - What to restore: each `job.package_requests` entry (type PackageRequest, server/src/jobs/jobStore.ts:139) with `decision?.kind === "allow"` and `install?.exit_status === 0` (and not timed out), latest entry per registry+package, whose package is NOT in the project manifest at the reset worktree (npm: package.json dependencies/devDependencies/peerDependencies keys; pypi: use the existing manifest knowledge in the codebase, e.g. MANIFEST_FILES / installCommand, name present in pyproject.toml or requirements.txt). Refused, unanswered and failed/timed-out requests are never re-installed. A package already in the manifest at the reset commit is left alone.
  - How: through the existing `installPackage(job, task, worktree, entry)` (~4027) — pass a COPY of the entry so the original request's `install` record is not overwritten — followed by the same set-up the add_package branch runs after an allowed install (~3552-3580: react-dom -> setTsconfigForReact + its events; @testing-library/* -> setUpDomTestPreload; the react pair partner is already inside installPackage; jest-dom types come from wherever they are set today — reuse, do not duplicate). Extract that post-install set-up into one helper used by both the add_package branch and the restore, so the add_package branch's behaviour stays identical.
  - Record exactly one event `{ kind: "packages_restored", detail: \`task ${index + 1}: re-installed after the reset: ${specs.join(", ")}\` }` when at least one package was restored (if any restore install fails, add `; not restored: <spec> (exit N)` to the same detail). No event when nothing needed restoring. Save the job.
  - The attempt's first user prompt (messages[1].content in workTask) gains one line, only when at least one package was restored: `Already installed for this job: <name@version, ...>. Do not ask for them again.` (append it as its own paragraph at the end of the user content, after ladderNotes). No other prompt text changes; no schema changes.
  - Repeat add_package: in the add_package branch, after `validatePackageRequest` succeeds and BEFORE `waitForPackageAnswer`, if the job has an allowed, exit-0 request for the same registry, package and version and the package is in the manifest now, answer at once with feedback `${package}@${version} is already installed` (outcome "ok", not an error, no new package_requests entry, no owner question, no pause), and this turn does not count against `turnCap` (e.g. `turn--`). To keep the loop finite, at most one such free turn per package per attempt; a further repeat is answered the same way but uses a turn. The loop guard / history handling stays as today.
  - Unchanged: a job with no reset, or whose allowed packages are already in the manifest at the reset commit (no event, no prompt line); the owner's package questions and their texts; installPackage's own behaviour; MAX_TASK_TURNS; the split; the ladder; every other prompt and schema; the FR206 (1) cap finish already in workTask (commit 1fdb79ac — do not change it).

Acceptance Criteria:
- New job-API test file server/src/http/jobsPackagesRestore.test.ts (model it on server/src/http/jobsSplitReset.test.ts and server/src/http/jobsPackages.test.ts: scripted fake model, fake `installRunner` in limits that writes the package into package.json and exits 0, owner answers through the API as those tests do) showing:
  (a) after a split: a package allowed and installed in the task's earlier attempt is back in package.json and its install ran (a package_install check / installRunner call) before the sub-task's first worker request, with exactly one packages_restored event and the "Already installed for this job: <name@version>. Do not ask for them again." line in that first worker request;
  (b) the same after a fresh-conversation retry (the ladder's second retry);
  (c) a repeat add_package for a restored package is answered "<name>@<version> is already installed", asks the owner nothing, and uses no turn (with a small taskTurnCap, the attempt gets one more worker request than the cap);
  (d) a refused package is not restored (not in package.json, not named in the event/prompt line);
  (e) a job with an allowed package and no reset gets no packages_restored event.
  Red first: run the new test before implementing and keep the failing output in your return.
- Existing tests pass with assertions unchanged: server/src/http/jobsPackages.test.ts, jobsSplitReset.test.ts, and every other job-API test that uses add_package — run them in groups of at most 8 files: (group A) jobsPackages.test.ts jobsSplitReset.test.ts jobsPackagesRestore.test.ts jobsReactPairInstall.test.ts jobsReactTsconfig.test.ts jobsRedInstall.test.ts jobsDomTestPreload.test.ts jobsJestDomTypes.test.ts; (group B) jobsJestDomMatchers.test.ts jobsLockfileSync.test.ts jobsDependencyEditSync.test.ts jobsChangedFiles.test.ts jobsChangedFilesApproved.test.ts jobsCoderModel.test.ts jobsJobModel.test.ts jobsProgressFields.test.ts; (group C) jobsDelete.test.ts featureSlotAnswers.test.ts jobsTurnCapFinish.test.ts jobsWorkerActions.test.ts. If an existing test's made-up model answers must change (assertions unchanged), that is allowed — list each edit (file:line, old/new) in your return. If any existing expect line would have to change, stop and return BLOCKED with the file:line and why.
- `cd server && bun run typecheck` exits 0.

Relevant Files:
- server/src/jobs/jobs.ts (climbLadder ~2884-3000, workTask ~3342, add_package branch ~3536-3583, installPackage ~4027, waitForPackageAnswer ~3959)
- server/src/jobs/jobStore.ts:139 (PackageRequest)
- server/src/jobs/worktree.ts:123 (resetJobWorktree)
- server/src/http/jobsSplitReset.test.ts, server/src/http/jobsPackages.test.ts (test patterns)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsPackagesRestore.test.ts (new)
- a RunContext type file only if RunContext is defined outside jobs.ts
- existing job-API test files only for made-up model answer edits with assertions unchanged (list each)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Built red, green, refactor.
- Hard rules (no exception): never push; make no git commits, branch switches or worktree changes in the main tree (the orchestrator commits); never commit on or switch to main/master. Never run git stash, git reset --hard, git checkout -- <path>, git restore, git clean, or anything that discards uncommitted work; the tree has others' uncommitted files under .harness/evidence/, reports/, server/fixtures/, server/src/jobs/orkerTurn.ts and server/scripts/e2e-runner-package.test.ts — leave them alone. Never restart the owner's server com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (you have no reason to make any). No shell polling: no while/until loops, no sleep-and-check; run each command once in the foreground with a timeout (up to 10 minutes); never background a test run. Never copy tokens into any file, log or message. Do not run the full server suite. Downloads from the normal package registry are allowed if needed. Write your validation output to .harness/evidence/M63zzzzj-T2-worker.log (and the red-first output to .harness/evidence/M63zzzzj-T2-worker-red.log).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsPackagesRestore.test.ts src/http/jobsPackages.test.ts src/http/jobsSplitReset.test.ts src/http/jobsReactPairInstall.test.ts src/http/jobsReactTsconfig.test.ts src/http/jobsRedInstall.test.ts src/http/jobsDomTestPreload.test.ts src/http/jobsJestDomTypes.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
