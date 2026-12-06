TASK (M63zzzzzzl T2b, Cheap / haiku, reason_code BOUNDED_LOW_RISK: owner-approved 2026-11-17 "Add the checks, carry on (Recommended)" - add assertions to one new test file only, on top of existing uncommitted T2 code)

Goal:
The T2 code for FR249 (2) is already in the working tree, uncommitted (server/src/jobs/jobs.ts, server/src/jobs/knownRepairs.ts, and the new untracked test server/src/http/jobsContainerTextTurnCap.test.ts). Its verifier failed it ONLY for missing checks. Add those checks to server/src/http/jobsContainerTextTurnCap.test.ts. Do NOT change production code. If an added assertion fails against the existing code, STOP and return FAIL with the failing output (do not "fix" jobs.ts / knownRepairs.ts).

Read first:
- server/src/http/jobsContainerTextTurnCap.test.ts in full (the existing test at ~line 152 is the same-file turn-limit case).
- The uncommitted code change: `git diff -- server/src/jobs/jobs.ts server/src/jobs/knownRepairs.ts` (keepProtectedFileInStep same-file case, containerTextWidenOffer, the turn-limit "unit" failure). Find where the stored red test lives (grep jobs.ts for how the locked red test content is stored/read, e.g. redTests / red test content in the job/task store) and how an existing http test reads it back (grep server/src/http/*.test.ts for an assertion on the stored red test content, and copy that pattern).
- Pattern sources (read only, do not edit): server/src/http/jobsOffLimitsContainerText.test.ts, server/src/http/jobsContainerTextQuestion.test.ts, server/src/http/jobsTurnCapFinish.test.ts.

Acceptance Criteria:
1. In the existing same-file test (~line 152), add an assertion that the STORED red test for the task (the value the server keeps, not the file on disk / committed HEAD content) equals the new widened file content after the repair; and that the protected hash stored for src/App.test.tsx matches the new file content (if it is already asserted, leave it and say where).
2. Add one new `it(...)` for the failed-repair roll-back: same set-up, but the widened re-run still fails (e.g. the fake worker's code makes the earlier-job block fail even under toContain, or another unit failure remains), so the repair is rolled back. Assert the stored red test and the protected hash are restored to their pre-repair values (the file content before widening), and the server falls back to its existing path (the fixed widen question per FR247 (3), or whatever the code does - assert what the code actually does, and report it). If you cannot make the code roll back with any set-up, STOP and return FAIL explaining why.
3. Separate-file case: either add one `it(...)` where the protected earlier-job file is NOT the task's test_file and the attempt ends at the turn limit with the unit run failing on the earlier block (assert the container-text-widened repair event and the re-run passes), or, if an existing test already covers exactly that turn-limit + separate-file case, name it (file:line) in your return instead of adding one.
4. Name every new `it` so its purpose is clear (e.g. "... roll-back ...", "... separate file ...").
5. No existing expect line in any file changes. Only server/src/http/jobsContainerTextTurnCap.test.ts is edited.

Red / Green:
This adds checks for already-written code, so new assertions are expected to pass at once. To show each new check can fail, temporarily change one expected value in each new assertion, run, see it fail, then restore it; paste those failing lines into .harness/evidence/M63zzzzzzl-T2b-red.log.

Files Allowed To Change:
- server/src/http/jobsContainerTextTurnCap.test.ts
- .harness/evidence/M63zzzzzzl-T2b-red.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzl-rules.txt and follow every line.
- Nobody is at the keyboard: never ask a question; anything needing a decision -> return BLOCKED/FAIL with the reason.
- Never commit, never push, never switch branches. Do not touch server/src/jobs/jobs.ts, server/src/jobs/knownRepairs.ts or anything under .harness/evidence/e2e/.
- macOS: there is no `timeout` command; use the Bash tool's own timeout.

Tests (foreground, from server/):
cd server && bun test src/http/jobsContainerTextTurnCap.test.ts src/http/jobsOffLimitsContainerText.test.ts src/http/jobsContainerTextQuestion.test.ts src/http/jobsTurnCapFinish.test.ts
cd server && bun run typecheck
cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, Tests run, Test result (pass/fail counts per command, exit status), Red evidence path, the names (and lines) of the new `it`s, what the roll-back path does, Unresolved issues

Orchestrator note (added after attempt 1 returned CONTINUE; applies to every later attempt):
- The stored red test is in-memory (ctx.redTests) and not readable over HTTP. Assert it INDIRECTLY through behaviour the server already has: the attempt-1 worker observed that a task retry writes the stored red test back to disk. So for AC1, in the same-file success case (or a sibling `it`), arrange that after the successful widen repair the task is retried once more for a reason unrelated to the container text (e.g. a later check fails, or a review reply asks for a redo - whatever the existing helpers support), and assert the file on disk after that retry is the WIDENED content (toContain("New item") block, own block byte-identical), not the original toBe content. That proves the stored red test was kept in step. The roll-back `it` already does the mirror check (disk after retry == pre-repair content). If no such retry set-up is reachable, say so precisely and fall back to the existing protected-hash + HEAD assertions; do not add a production test hook.
- Do not loosen or delete the roll-back `it` written in attempt 1.

Orchestrator note 2 (after attempt 1 = 2 continuations, verifier FAIL .harness/evidence/M63zzzzzzl-T2b-verifier.log; applies to attempt 2):
- Attempt 1 left in the working tree (uncommitted, keep it): server/src/http/jobsContainerTextTurnCap.test.ts with 4 `it`s (setup, same-file success, roll-back, separate-file); all pass; red log .harness/evidence/M63zzzzzzl-T2b-red.log. Do not rewrite or loosen those.
- The ONLY gap: criterion 1 - nothing observes the stored red test (ctx.redTests, in memory, jobs.ts ~645, kept in step at keepProtectedFileInStep ~4050-4064) in the same-file SUCCESS case. Attempt 1 claimed no retry after a successful widen is reachable; that claim is unverified. Your whole job: look for any existing server path that reads ctx.redTests.get(task) AFTER the widen repair cleared in the same task (grep `ctx.redTests.get` in jobs.ts: ~3452, ~3495, ~3645, ~4004, ~4163, ~5585, ~5643) and that a test can reach with the existing fake-worker/review helpers (e.g. a later check in the same attempt, a task-level review asking for a redo, a resumed run). If found, add one `it` (or extend the same-file `it`) whose observable outcome differs when the stored red test is stale (e.g. disk content written back from it, a dispute/red check reading its content). If none exists, return FAIL with a precise list of every ctx.redTests read and why each is unreachable after success - that list is what the owner will read. No production code change, no test hook.

Orchestrator note 3 (after attempt 2 Cheap/haiku returned FAIL; applies to attempt 3, Mid/sonnet, Escalated: tier Cheap -> Mid):
- Attempt 2 added nothing; the test file is unchanged from attempt 1 (4 `it`s, all pass, keep them as they are). It traced every ctx.redTests read in jobs.ts and found exactly one route that re-runs an attempt after a successful same-file widen: a commit rejection by guardAndCommit AFTER the repair cleared (jobs.ts ~4575, ~4661, ~4685) -> the next attempt starts in workTask (~4163), which writes the stored red test back to disk. It did NOT try to build that set-up ("unreachable" is its reading, not a tested result).
- Your whole job: try to build that set-up in server/src/http/jobsContainerTextTurnCap.test.ts with the existing fake-worker / server helpers only: after the same-file widen repair clears, make the commit of that attempt be rejected once (any guard the existing code has - file guard on an out-of-list file the fake worker also writes, package-list guard, etc.), so a retry attempt starts; then assert the file on disk at the start of that retry (or after it) is the WIDENED content (toContain("New item") earlier block, own block byte-identical), not the original toBe content. That is the indirect proof the stored red test was kept in step. Show it can fail (temporarily mutate the expected value, see it fail, restore) and append the failing lines to .harness/evidence/M63zzzzzzl-T2b-red.log (the file is committed; APPEND, never overwrite).
- If no guard can be tripped after the repair with the existing helpers, return FAIL with the exact reason per guard you tried (file:line). No production code change, no test-only hook.
- The red log lines 1-163 are attempt 1's committed evidence, not another process.
