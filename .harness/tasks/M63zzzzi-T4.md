TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "run stated commands and record their output; no code change".

Goal:
Record the M63zzzzi-AC5 evidence (milestone section "## M63zzzzi" in .harness/milestones.md) in one log file, /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzi-T4-checks.log. Change no other file.

Acceptance Criteria:
- The log holds, each with the exact command, its exit status and the pass/fail/file counts lines:
  1. `cd /Users/ryankenny/Projects/CodingHarnessv2 && git diff 014c233981ac53c1ef43d1323dd0947ac458a0ff HEAD --name-status -- server` (full list) and `git diff 014c233981ac53c1ef43d1323dd0947ac458a0ff HEAD -- server | grep -E '^-.*expect\('` (must print nothing: no removed or changed expect line; existing test files with status M must be none) and `git diff 014c233981ac53c1ef43d1323dd0947ac458a0ff HEAD --name-only | grep -Ei 'prompt|schema'` (must print nothing).
  2. Group 1: `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redContent.test.ts src/jobs/redContentBareName.test.ts src/jobs/redTestShape.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/taskRedGreenKeepsWorking.test.ts src/jobs/redUnrenderedProps.test.ts src/jobs/redUnrenderedPropsReplay.test.ts` and then `bun test src/jobs/unitFailingFiles.test.ts`
  3. Group 2: `bun test src/http/jobsRedGreen.test.ts src/http/jobsRedSendBack.test.ts src/http/jobsCheckOnlyTask.test.ts src/http/jobsRedTestShape.test.ts`
  4. Group 3: `bun test src/http/jobsRedScenariosClash.test.ts src/http/jobsRedIsolationClash.test.ts src/http/jobsRedGate.test.ts src/jobs/planReplay.test.ts src/http/jobsRedAlreadyDone.test.ts src/http/jobsRedForcedSendBack.test.ts`
  5. `bun run typecheck`
  Include the red replay's summary line ("red tests: good accepted ...") and the plan replay's result lines verbatim.
- Report every non-zero exit and failing test name; do not fix anything.

Relevant Files:
- .harness/milestones.md (M63zzzzi section, AC5) — read only

Files Allowed To Change:
- .harness/evidence/M63zzzzi-T4-checks.log (new)

Constraints:
- No code, test, fixture or state edits. No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean, push).
- Run each command once in the foreground with a timeout of 600000 ms; never background; no sleep/poll loops; no full test suite.
- Never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (you need none). Never copy tokens anywhere.

Tests:
The five items above, from /Users/ryankenny/Projects/CodingHarnessv2/server (item 1 from the repository root).

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts per command)
- Unresolved issues
