TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "run stated commands and record their output; no code change".

Goal:
Run and record the M63zzzzk AC3/AC4 checks at commit a017c29f (branch m63zzzzk-root-render-act-test-setup; Baseline ce196aff). No code change.

Relevant Requirements:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 5711-5718 (AC206 (c)); FR207 (3), (4) at lines 3984-4024.

Acceptance Criteria (record each item's command, exit status (via `; echo "exit=$?"`) and the key output lines in .harness/evidence/M63zzzzk-T3-checks.log):
1. `git -C /Users/ryankenny/Projects/CodingHarnessv2 diff --name-status ce196aff..a017c29f -- server` : list it. Then `git diff ce196aff..a017c29f -- 'server/**/*.test.ts'` restricted to files with status M (existing test files): report every removed or changed line containing `expect(` (expected: none; say "none" if none, and say whether any existing test file is modified at all).
2. Prompts and schemas: `git diff ce196aff..a017c29f -- server | grep -n '^[-+].*\(SCHEMA\|role: "system"\|content:\)'` and list the hits; report whether any schema constant or prompt text changed (the only expected new server reply text is the red-pass feedback line "`root.render` in React 18 is asynchronous; it was wrapped in `act(() => ...)` imported from `react`", appended like the existing correction lines; quote any hit verbatim).
3. From /Users/ryankenny/Projects/CodingHarnessv2/server, each run once in the foreground (no backgrounding, no loops), recording pass/fail counts:
   - group 1: `bun test src/http/jobsJestDomMatchers.test.ts src/http/jobsDomTestPreload.test.ts src/http/jobsJestDomTypes.test.ts src/http/jobsPackagesRestore.test.ts src/http/jobsSplitReset.test.ts src/http/jobsSplitFreshLadder.test.ts src/http/jobsLadder.test.ts src/http/jobsFreshRetryTestSetup.test.ts`
   - group 2: `bun test src/jobs/redContent.test.ts src/jobs/redContentBareName.test.ts src/jobs/redEndings.test.ts src/jobs/domTestPreload.test.ts src/jobs/redPathsDetail.test.ts src/jobs/redRootRender.test.ts`
   - group 3: `bun test src/http/jobsRedGreen.test.ts src/http/jobsRedSendBack.test.ts src/http/jobsTurnCapFinish.test.ts src/http/jobsWorkerActions.test.ts`
   - group 4: `bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts` — also quote the plan replay score line ("accepted N of M ...") and the red replay score line ("good accepted ... fake turned down ...") verbatim from the output.
   - `bun run typecheck`
4. All of the above exit 0; if any fails, report it as FAIL with the output and do not try to fix anything.

Relevant Files:
- none to edit

Files Allowed To Change:
- .harness/evidence/M63zzzzk-T3-checks.log (new)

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
