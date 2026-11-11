TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — ordinary change to the job runner's red stage plus a new job-API test.

Goal:
A red-stage `finish` that leaves the task's test file unchanged (or still missing) is sent back to the worker once inside the same attempt (no ladder attempt used); a second one in the same attempt fails the attempt exactly as today.

Relevant Requirements:
FR208 (1)-(4) and AC207 (a)-(c) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (FR208 starts at line 4025; AC207 at line 5748). Read both in full.

Acceptance Criteria:
- `RedResult` (server/src/jobs/taskRedGreen.ts) gets an optional `noTestChange?: true` field (documented like `passedAtOnce`), set ONLY on the "Red stage: there was no test change; ..." turn-down (currently line ~100). The reason text is unchanged. That turn-down already covers a test file that does not exist (it is not in changedPaths).
- In server/src/jobs/jobs.ts, the `if (finished && stage === "red")` branch (line ~3624): when the red result has `noTestChange` and this attempt has not already been bounced this way (track with a local per-attempt variable declared alongside the other per-attempt locals in the same function, e.g. near `let stage`), the attempt goes on:
  - no `failed(...)`, no ladder step, no `recordStage(...)` call, no `job.checks` red entry for the bounce;
  - exactly one event `{ kind: "red_no_test_change", detail: \`task ${index + 1}: ${testFile} was not written; the worker was told and goes on\` }`;
  - the worker's next message (feedback, pushed as the user message like other turns, with `isError = true`) is today's reason, then a newline, then `${testFile} has not been written yet. Send an edit action for ${testFile} with a failing test, then send finish.`, then a newline and `Edit form: ${editFormNote(worktree, testFile, 0)}` (same shape as the other red correction lines in that function);
  - the conversation then continues through the normal `history.push` / `detectLoop` / turn cap path.
- For the bounce, do NOT reset the worktree and do NOT push the `check_failed` event that `checkRed` (jobs.ts ~4353) pushes for a rejection. Suggested way: give `checkRed` an extra optional parameter (e.g. `noTestChangeBounce?: boolean`) and, when `result.noTestChange && noTestChangeBounce`, save and return the result before the reset/`check_failed` block. Any equivalent that meets the above is fine.
- A second no-test-change `finish` in the same attempt: today's handling exactly (checkRed resets + check_failed event, recordStage "red" "failed", `return failed(red.reason)`).
- Every other red turn-down (other files changed, lint, passes at once, content checks, alreadyDone) unchanged. No prompt text, schema, reason text, MAX_TASK_TURNS, detectLoop, split or ladder change.
- New job-API test file server/src/http/jobsRedNoTestChange.test.ts, following server/src/http/jobsRedSendBack.test.ts's set-up (fake Ollama with scripted `replies`, `createServer` with `taskLimits: { taskAttemptCap: 3, redGreen: true }`), with tests:
  (a) red-stage finish with no test edit, then an edit of the test file with a failing test, then finish → red passes in the same attempt: no `task_retry` event / ladder attempt count unchanged (attempt 1), exactly one `red_no_test_change` event, the worker request after the bounce contains today's "no test change" reason and the fixed "has not been written yet. Send an edit action for <testFile> with a failing test, then send finish." line, and no red `job.checks` entry or red stage entry from the bounce (only the passing one).
  (b) two no-test-change finishes in one attempt → that attempt fails as today (red stage entry "failed" with today's reason; next attempt/ladder step happens).
  (c) a task whose test file does not exist yet gets the same single send-back.
- Add to server/src/jobs/taskRedGreen.test.ts (new `it` blocks only; do not edit existing ones) a check that `noTestChange` is true on the no-test-change turn-down and absent on another turn-down (e.g. other files changed).

Relevant Files:
- server/src/jobs/taskRedGreen.ts (RedResult ~41-66, checkRedStage ~68-105)
- server/src/jobs/jobs.ts (attempt function: per-attempt locals and `failed` ~3450; red finish branch ~3624-3650; checkRed ~4353-4425)
- server/src/http/jobsRedSendBack.test.ts, server/src/http/jobsRedGreen.test.ts (patterns for scripted red/green jobs, reading job events/checks/stages and `requests`)
- server/src/jobs/taskRedGreen.test.ts

Files Allowed To Change:
- server/src/jobs/taskRedGreen.ts
- server/src/jobs/jobs.ts
- server/src/http/jobsRedNoTestChange.test.ts (new)
- server/src/jobs/taskRedGreen.test.ts (add tests only)

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour.
- Do not introduce dependencies unless required.
- Do not weaken tests. Do not edit any other existing test file — other existing tests are expected to break (they script one bare finish to spend a red attempt) and are fixed in a later task; do not fix them here.
- No full test suite run. Never background a test run; no shell polling loops. Never git stash/reset/restore/clean/checkout -- <path>. Do not commit.
- Do not touch the owner's server (127.0.0.1:7789) or launchctl.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedNoTestChange.test.ts src/jobs/taskRedGreen.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
