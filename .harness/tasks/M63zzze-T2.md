TASK M63zzze-T2 — only the first sub-task of a split inherits the parent's ladder

Tier: Mid (sonnet). Routing: tier mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — one-line production change, but the job-API test needs a multi-turn fake-model scenario (fail red three times, split into three, commit sub-task 1, then fail sub-task 2 once) built on the existing ladder/split test harness.

Goal:
In server/src/jobs/jobs.ts climbLadder's split branch (~line 2900, `for (const sub of into) ctx.ladders.set(sub, { ...ladder });`), only into[0] gets `{ ...ladder }`; into[1..] get a fresh ladder `{ attempts: 0, split: true, asked: false, failure: null, checked: null, checkedAttempt: null, chosen: null }` (split: true so a split sub-task is never split again). Update the `interface Ladder` comment (~line 451) / nearby comment to say only the first sub-task inherits the parent's ladder. The cap (MAX_TASK_ATTEMPTS = 5), job budget, same-scenario rule, FR162 worktree reset and protected-test filter are unchanged. Prompts unchanged.

Relevant Requirements:
FR175 (2); AC174 (c). .harness/requirements.md (search "FR175").

Acceptance Criteria:
- M63zzze-AC3: Through the job API, after a task is split into three, sub-task 1's first worker request still carries the parent's last failure, sub-task 2's first worker request carries no "The previous attempt failed" note, and one failed attempt of sub-task 2 is followed by a task_retry event for it, not a task_question.

Relevant Files:
- server/src/jobs/jobs.ts (climbLadder split branch ~2880-2910; interface Ladder ~451; workTask's ladderNotes ~3254 which builds the "previous attempt failed" note)
- server/src/http/jobsLadder.test.ts, server/src/http/jobsSplitReset.test.ts, server/src/http/jobsSplitNewTest.test.ts (fake-model pattern to copy: how a split is triggered, how worker requests and events are captured)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsSplitFreshLadder.test.ts (new)

Constraints:
- Red -> Green -> Refactor: write server/src/http/jobsSplitFreshLadder.test.ts first and see AC3's assertions for sub-task 2 fail against the current code, then change jobs.ts.
- Check the exact note text in the code (grep "previous attempt failed" in jobs.ts) and assert on that real text.
- Do not change any existing test file. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Never git stash/reset/checkout/restore/clean. Do not commit. Do not touch .harness/ or any other file. Do not contact 127.0.0.1:7789.
- Run test files in the foreground; never background a command.

Tests (run from server/, foreground):
cd server && bun test src/http/jobsSplitFreshLadder.test.ts src/http/jobsLadder.test.ts src/http/jobsSplitReset.test.ts src/http/jobsSplitNewTest.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts)
- Unresolved issues
