TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "run stated checks and record their output; no code change".

Goal:
Produce the evidence for M63zzzzd-AC4: run the stated checks and write their commands, exit statuses and counts to /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzd-T3-ac4.log. Change no code.

Relevant Requirements:
- AC199 (d), FR200 (3), (4): /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 5383-5392 and 3713-3754.

Acceptance Criteria (each is a section in the log, with the exact command, its exit status and the counts/output lines that settle it):
1. Existing test files unchanged: `cd /Users/ryankenny/Projects/CodingHarnessv2 && git diff --stat 86bb6eb6c98806922da826f38efc89270f85c97e HEAD -- 'server/**/*.test.ts'` and `git diff 86bb6eb6c98806922da826f38efc89270f85c97e HEAD --diff-filter=MD --name-only -- 'server/**/*.test.ts'` (the second must print nothing). List the test files added since Baseline (`--diff-filter=A --name-only`). State: number added, number modified, number removed, and whether any existing expect line changed (it must be none). No made-up model answer in an existing test was edited (state it).
2. Prompts and schemas unchanged: `git diff 86bb6eb6c98806922da826f38efc89270f85c97e HEAD -- server/src | grep -n '^[-+].*\(prompt\|Prompt\|schema\|Schema\)'` - record the lines found (if any) and for each say whether it is a prompt/schema text change or only a code identifier (e.g. an import). Also confirm `git diff --quiet 86bb6eb6c98806922da826f38efc89270f85c97e HEAD -- server/src/jobs/redCrash.ts server/src/jobs/redPaths.ts` exits 0.
3. Replays: `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts` - record pass/fail counts and any printed replay summary lines (accepted counts, "good accepted ..." lines).
4. Unit group: `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redContent.test.ts src/jobs/redContentBareName.test.ts src/jobs/redClimbingPaths.test.ts src/jobs/redPathsDetail.test.ts src/jobs/redOutOfTaskCertain.test.ts src/jobs/redTestShapeRootSlash.test.ts src/jobs/taskRedGreenClimbing.test.ts src/jobs/redEndings.test.ts` - counts.
5. Job-API groups (at most 8 files per run, each run in the foreground, one after the other):
   - G3: `bun test src/http/jobsRedGreen.test.ts src/http/jobsRedClimbingPaths.test.ts src/http/jobsCheckOnlyTask.test.ts src/http/jobsRedScenariosClash.test.ts src/http/jobsRedEndings.test.ts src/http/jobsRedGreenOldJob.test.ts src/http/jobsPlanRedGreen.test.ts`
   - Then the job-API tests of protected tests, splits and task questions: from server/, `grep -l "protected_tests\|task_split\|task_question" src/http/*.test.ts`, drop the 7 files already run in G3, sort the rest, and run them in consecutive groups of at most 8 files. Record each group's file list, exit status and counts.
6. Typecheck: `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck` - exit status.
- If any test fails, do NOT fix anything: record the failing test names and the first lines of their output, and finish the other sections. If a failing test also fails on the Baseline is unknown - just report it.

Relevant Files:
- server/src/jobs/*.test.ts, server/src/http/*.test.ts (run only)

Files Allowed To Change:
- .harness/evidence/M63zzzzd-T3-ac4.log (new)

Constraints:
- Change no code and no test. No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean).
- Run every command in the foreground, one at a time, with no `&`, no background, no sleep/poll loops. Never the full suite. At most ~8 test files per bun test run. If a single run takes longer than your shell allows, split that group in two and run both halves.
- Never push; never contact 127.0.0.1:7789 (the owner's real server); never use launchctl; never copy tokens anywhere.
- Untracked files you did not create (server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts) and others' changes under .harness/evidence/e2e/ are not yours - leave them.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts && bun run typecheck

Return:
- Summary (one line per section 1-6 with the numbers)
- Files changed
- Tests run
- Test result
- Unresolved issues
