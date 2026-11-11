TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "run stated commands and record their output; no code change".

Goal:
Run and record the M63zzzzj AC3/AC4 checks at commit 070de287 (branch m63zzzzj-turn-cap-finish-packages-restore; Baseline 1c29d14e). No code change.

Relevant Requirements:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 5662-5669 (AC205 (c)); FR206 (3), (4) at lines 3944-3983.

Acceptance Criteria (record each item's command, exit status and the key output lines in .harness/evidence/M63zzzzj-T3-checks.log):
1. `git -C /Users/ryankenny/Projects/CodingHarnessv2 diff --name-status 1c29d14e..070de287 -- server` : list it. Then `git diff 1c29d14e..070de287 -- 'server/**/*.test.ts'` restricted to files with status M (existing test files): report every removed or changed line containing `expect(` (expected: none; say "none" if none).
2. Prompts and schemas: `git diff 1c29d14e..070de287 -- server | grep -n '^[-+].*\(SCHEMA\|role: "system"\|content:\)'` and list the hits; report whether any schema constant or prompt text other than the FR206 (2) line "Already installed for this job: ... Do not ask for them again." changed (quote any hit verbatim).
3. From /Users/ryankenny/Projects/CodingHarnessv2/server, each run once in the foreground (no backgrounding, no loops), recording pass/fail counts:
   - group 1: `bun test src/http/jobsWorkerActions.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedSendBack.test.ts src/http/jobsCheckOnlyTask.test.ts src/http/jobsTurnCapFinish.test.ts`
   - group 2a: `bun test src/http/jobsPackages.test.ts src/http/jobsSplitReset.test.ts src/http/jobsPackagesRestore.test.ts src/http/jobsReactPairInstall.test.ts src/http/jobsReactTsconfig.test.ts src/http/jobsRedInstall.test.ts src/http/jobsDomTestPreload.test.ts src/http/jobsJestDomTypes.test.ts`
   - group 2b: `bun test src/http/jobsJestDomMatchers.test.ts src/http/jobsLockfileSync.test.ts src/http/jobsDependencyEditSync.test.ts src/http/jobsChangedFiles.test.ts src/http/jobsChangedFilesApproved.test.ts src/http/jobsCoderModel.test.ts src/http/jobsJobModel.test.ts src/http/jobsProgressFields.test.ts`
   - group 2c: `bun test src/http/jobsDelete.test.ts src/http/featureSlotAnswers.test.ts`
   - group 3: `bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts` — also quote the plan replay score line ("accepted N of M ...") and the red replay score line ("good accepted ... fake turned down ...") verbatim from the output.
   - `bun run typecheck`
4. All of the above exit 0; if any fails, report it as FAIL with the output and do not try to fix anything.

Relevant Files:
- none to edit

Files Allowed To Change:
- .harness/evidence/M63zzzzj-T3-checks.log (new)

Constraints:
- No code or test changes at all.
- Hard rules (no exception): never push; make no git commits, branch switches or worktree changes; never commit on or switch to main/master. Never run git stash, git reset --hard, git checkout -- <path>, git restore, git clean, or anything that discards uncommitted work; the tree has others' uncommitted files — leave them alone. Never restart the owner's server com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (no reason to make any). No shell polling: no while/until loops, no sleep-and-check; run each command once in the foreground with a timeout of up to 10 minutes; never background a test run (macOS has no `timeout` binary; just run the command). Never copy tokens anywhere. Do not run the full server suite.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
