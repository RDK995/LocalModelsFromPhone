TASK M63zzzw-T4 — AC4 evidence: unchanged areas, replays at Baseline and HEAD, focused groups and typecheck (FR193 (4), (5); AC192 (d))

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "evidence-only: runs stated commands and git diffs, writes one log; no code change".

Goal:
Produce the evidence for M63zzzw-AC4 in one log file, .harness/evidence/M63zzzw-T4-evidence.log. Baseline is 4e1a4af38e331626eeaf45a4e42d03cf3d830270; the milestone is the commits on the current branch after it (git log --oneline 4e1a4af3..HEAD).
Record, with the exact command and its output/exit status for each:
1. `git diff --name-status 4e1a4af3..HEAD -- server/` — the full list. Every file listed with status M that ends in .test.ts, or any file under server/fixtures/, must be reported; then `git diff 4e1a4af3..HEAD -- <each such file> | grep -n '^-.*expect('` (expect: no removed/changed expect line). New (A) test files are fine.
2. Unchanged areas: `git diff --stat 4e1a4af3..HEAD -- server/src/jobs/taskPlanDerive.ts server/src/jobs/packageInstall.ts server/src/jobs/lockfileSync.ts` and print `git diff 4e1a4af3..HEAD -- server/src/jobs/packageInstall.ts` in full; confirm `installCommand`'s body lines are not in the diff. Run `git diff 4e1a4af3..HEAD -- server/src/jobs/ | grep -n '^[-+].*\(prompt\|PROMPT\)'` and record the output (expected: none, or only comments — list whatever appears). Print `git diff 4e1a4af3..HEAD -- server/src/jobs/jobs.ts | grep -n 'splitRetries\|SPLIT_RETR\|split prompt\|MAX_SPLIT'` (expected none).
3. Replays at HEAD: `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts` — record pass/fail and the score lines printed (plan "accepted N of M, K context incomplete" and red "red tests: ..."). Then at Baseline: create a detached worktree `git worktree add /tmp/m63zzzw-base 4e1a4af3` (this does NOT switch the current branch), symlink or copy nothing else; run `cd /tmp/m63zzzw-base/server && bun install --frozen-lockfile` only if node_modules is needed (or symlink /Users/ryankenny/Projects/CodingHarnessv2/server/node_modules into it), then `bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts` there and record the score lines. Then remove it with `git worktree remove --force /tmp/m63zzzw-base`. Note the fixtures are identical at both refs (step 1), so the plan score and red score must match; report any difference verbatim, especially any plan reply accepted at Baseline that is rejected at HEAD (expected: only the 7j7v7s split-2 reply may move from accepted to rejected if it was counted accepted at Baseline — say which).
4. Focused groups at HEAD, each command once in the foreground from server/, recording pass/fail counts and exit status:
   g1: `bun test src/jobs/lockfileSync.test.ts src/jobs/packageInstall.test.ts src/jobs/taskPlanDerive.test.ts src/jobs/planAccept.test.ts src/jobs/planAcceptSplitGoalFiles.test.ts src/jobs/reactPairInstall.test.ts src/jobs/planAcceptProjectCommand.test.ts`
   g2a: `bun test src/http/jobsDependencyEditSync.test.ts src/http/jobsLockfileSync.test.ts`
   g2b: `bun test src/http/jobsPackages.test.ts src/http/jobsReactTsconfig.test.ts src/http/jobsReactPairInstall.test.ts`
   g2c: `bun test src/http/jobsRedInstall.test.ts src/http/jobsInteractionDeps.test.ts src/http/jobsDomTestPreload.test.ts`
   g2d: from `grep -l "task_split" src/http/*.test.ts` take up to 4 files and run them in one command (list which).
   tc: `bun run typecheck`.
Write everything to the log, then return the summary.

Relevant Files:
- server/ (read only)

Files Allowed To Change:
- .harness/evidence/M63zzzw-T4-evidence.log (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzw-dependency-edit-reinstall); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected; a test server on another port is fine); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, .harness/as-built/M63zzzt.md, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded (keep each bun test command to about 8 files; the shell backgrounds calls over ~180s); never copy tokens into any file, log or message.
- Other tasks of this milestone may be running at the same time in this working tree on other files. Touch only your own Files Allowed To Change.
- Tests: only the focused tests named under Tests, each bun test command in the foreground from server/. Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests (new files) is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- No prompt text changes (no change to any model prompt string).
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.
- Do not edit anything under .harness/ except where Files Allowed To Change says so.
- Downloads of a needed package from the normal npm registry are allowed.
- This task changes no code. If any command fails, record it and report FAIL with the output; do not fix anything.
- `git worktree add` / `git worktree remove` of /tmp/m63zzzw-base are allowed for step 3 only; never switch the main working tree's branch.

Tests:
The commands in Goal steps 1-4.

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (pass/fail counts and exit status per command)
- Unresolved issues
