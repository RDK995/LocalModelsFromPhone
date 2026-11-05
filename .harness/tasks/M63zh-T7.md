TASK M63zh-T7 — pre-mark the FR131 send-back in 4 stale test files (covered class-A edits, assertions unchanged)

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — the exact edit is stated per file (copy of the existing covered edit in server/src/http/jobsStuckExits.test.ts:95-100), test-only, oracle is each file passing alone.

Goal:
Since FR131 (commit bf1b68e0) a job whose 4 step-definition attempts all fail is sent back once instead of being made stuck. These tests still expect stuck at the first exhaustion. Bring them up to FR131 the covered way: mark the one send-back as already used by writing `proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] }` into the job's saved file after the proposal is waiting for approval and before it is approved. Add NO other change. Do not add, remove or change any `expect(...)` line, any wait/timeout value, any scripted reply, or any test name.

Context:
- Diagnosis with exact edit locations: .harness/evidence/M63zh-T6-diagnosis.md, section "Minimal class-A edits". Read it, then read each file in full before editing.
- Model edit: server/src/http/jobsStuckExits.test.ts:95-100 (helper alreadySentBackOnce) and its call near :230.
- Files and edits (paths under server/src/http/):
  1. jobActionsServed.test.ts — add `readFileSync` to the fs import if missing; add helper alreadySentBackOnce(id) using `join(base, "jobs", `${id}.json`)` (jobsDir is join(base,"jobs"), ~:39); in test "a stuck job with a work space but no frozen checks offers throw away but not send back" call `alreadySentBackOnce(job.id);` after its waitUntil(... "approval") and before its replies.push(...) / approve (~:199-200).
  2. jobsJobModel.test.ts — in helper `awaitingApproval()` (~:225-230), after its waitUntil, add `editRecord(job.id, (r) => { r.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] }; });` (editRecord already exists ~:367; if it is declared after, that is fine for a function declaration; if it is a const, move nothing — instead inline an equivalent read/modify/write). Adjust the variable name to whatever awaitingApproval uses for the job id.
  3. jobsLibraryStepReplacement.test.ts — add helper alreadySentBackOnce(id) using jobsDir (~:31); call it in helper `approved()` (~:95-102) right after `await waitFor(job.id, "waiting_for_you")`, and in the "M51zl-AC1 (Then lint)" test right after its own `await waitFor(created.id, "waiting_for_you");` (~:201) if that test does not use approved().
  4. jobsProposals.test.ts — add helper alreadySentBackOnce(id) using jobsDir (~:28); call `alreadySentBackOnce(job.id);` after `const job = await proposed();` in test "AC3: approving moves the job to checking ..." (~:270), before its approve. (The failing test there is the next one, AC4; it fails only because AC3's job no longer ends stuck. Do NOT edit AC4.)
- Where the helper's file name or id variable differs from the above, follow the file's own names.

Acceptance Criteria:
1. Each of the 4 files passes when run alone (0 fail).
2. `git diff` of the 4 files shows only added lines (imports may be a changed line for adding readFileSync) — no expect line, timeout, reply or test name removed or changed.
3. Server typecheck passes.

Files Allowed To Change:
- server/src/http/jobActionsServed.test.ts
- server/src/http/jobsJobModel.test.ts
- server/src/http/jobsLibraryStepReplacement.test.ts
- server/src/http/jobsProposals.test.ts

Constraints:
- No source (non-test) change. No other test file. No commit, no git stash, no checkout/reset.
- Every test run FOREGROUND, Bash timeout 600000, from /Users/ryankenny/Projects/CodingHarnessv2/server: `pgrep -fl "bun test"` must be empty first (if not, report it; do not kill processes you did not start), then `perl -e 'alarm 580; exec @ARGV' bun test <one file>`. One file per run. Never background, never poll.
- If a file still fails after the stated edit, do NOT change any assertion or reply to make it pass: stop and return FAIL with the failing test name and its first error.
- Never touch the live Mac (no server restart, no HTTP to the running server); do not touch reports/ or research_notes/.

Tests:
cd server && bun run typecheck && for f in src/http/jobActionsServed.test.ts src/http/jobsJobModel.test.ts src/http/jobsLibraryStepReplacement.test.ts src/http/jobsProposals.test.ts; do perl -e 'alarm 580; exec @ARGV' bun test $f; done   (each file run on its own, foreground)

Return:
- Per file: the pass/fail counts and exit status of its run
- The diff summary (lines added per file)
- Result PASS / FAIL / CONTINUE (handoff at .harness/tasks/M63zh-T7.md.handoff.md)
