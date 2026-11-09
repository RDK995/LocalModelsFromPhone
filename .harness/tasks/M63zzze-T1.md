TASK M63zzze-T1 — a worker read without line numbers defaults to lines 1..400, and every read that stops before the file end says where it stopped

Tier: Cheap (haiku). Routing: tier cheap, model haiku, reason_code BOUNDED_LOW_RISK — small isolated parse change and one-line readRange note change with stated input/output and named tests.

Goal:
parseWorkerAction (server/src/jobs/workerTurn.ts, `case "read"`, ~line 73) accepts a read whose `path` is a string and whose `start_line` and/or `end_line` are absent (undefined). Defaults: start_line = 1 when absent; end_line = start_line + MAX_READ_LINES - 1 when absent (MAX_READ_LINES = 400, exported from ./workerActions — workerTurn.ts already imports from that module; add MAX_READ_LINES to that import, export it there only if it is not already exported). A field that is PRESENT but not an integer is still rejected (falls through to the existing "missing a field" style error exactly as today). The 400-line cap, the clamp, USAGE text and WORKER_ACTION_SCHEMA are unchanged. Prompts unchanged.

readRange (server/src/jobs/workerActions.ts ~line 92-105) gains ONE change (owner decision 2026-11-09, "Add the note to every read"): after the existing clamp and cap, whenever the shown range ends before the file (end < total) the reply ends with `\n(Stopped at line ${end} of ${total}; ask for the next range to read more.)` — this REPLACES the old capped-only note `(Stopped at ${MAX_READ_LINES} lines; ...)`, and applies to every read (explicit or defaulted). A read whose end equals total has no note. Nothing else in readRange changes (header text, numbering, clamp, cap).

Relevant Requirements:
FR175 (1), (3)(a)(b); AC174 (a)(b). .harness/requirements.md (search "FR175").

Acceptance Criteria:
- M63zzze-AC1: parseWorkerAction turns {"action":"read","path":"a"} into a read of lines 1-400, one with only start_line 5 into lines 5-404, and one with only end_line 7 into lines 1-7, and still rejects a read whose start_line or end_line is present but not an integer; readRange with the defaulted range returns a short file whole from `1: ` and a file longer than 400 lines stopped at line 400 ending with `(Stopped at line 400 of N; ask for the next range to read more.)`; an explicit read of lines 1-10 of a longer file ends with `(Stopped at line 10 of N; ...)`, and a read that reaches the file's last line has no note.
- M63zzze-AC2: Through the job API (server/src/http/jobsWorkerActions.test.ts pattern), a worker reply {"action":"read","path":"src/greet.ts"} is recorded with a non-invalid outcome and the next worker request carries the file's lines starting at `1: `; the old `rejected` table entry "a read without line numbers" (~line 168) is removed.

Relevant Files:
- server/src/jobs/workerTurn.ts (case "read")
- server/src/jobs/workerActions.ts (MAX_READ_LINES, readRange)
- server/src/jobs/workerActions.test.ts (~line 21-30)
- server/src/http/jobsWorkerActions.test.ts (~line 168 rejected table; follow existing tests there for the job-API read test)

Files Allowed To Change:
- server/src/jobs/workerTurn.ts
- server/src/jobs/workerActions.ts (readRange note only)
- server/src/jobs/workerActions.test.ts
- server/src/http/jobsWorkerActions.test.ts

Constraints:
- Red -> Green -> Refactor: write the new tests first, see them fail, then change the code.
- Existing test assertion changes allowed ONLY these two:
  (a) server/src/http/jobsWorkerActions.test.ts: delete the `rejected` entry `["a read without line numbers", JSON.stringify({ action: "read", path: "src/greet.ts" }), "missing a field"]` and add a new test that a read with only path is not invalid and the next worker request carries the file's lines from `1: ` (owner-approved).
  (b) server/src/jobs/workerActions.test.ts ~line 30: remove `'{"action":"read","path":"a"}'` from the `bad` list. The wrong-type entry `'{"action":"read","path":"a","start_line":"1","end_line":2}'` STAYS.
  No other existing `expect` line may change or be removed. Add new cases beside the existing ones (new `test(...)` blocks).
- New unit cases in server/src/jobs/workerActions.test.ts: {"action":"read","path":"a"} -> {action:"read",path:"a",start_line:1,end_line:400}; start_line 5 only -> 5..404; end_line 7 only -> 1..7; start_line "5" (string) with no end_line rejected; end_line 2.5 with no start_line rejected; readRange over a temp/fixture short file with 1..400 returns text starting `1: `; readRange over a >400-line file with the defaulted range ends with exactly `(Stopped at line 400 of 1000; ask for the next range to read more.)` (or the fixture's real total); an explicit read 1-10 of the long file ends with `(Stopped at line 10 of <total>; ask for the next range to read more.)`; a read reaching the last line (e.g. the short file whole) does NOT contain "Stopped at".
- Existing assertions that check read replies and differ ONLY by the new note may be updated; list each one in your Summary. (Expected: none — the existing long-read test at workerActions.test.ts ~line 153 asserts toContain("Stopped at"), which still holds; do not edit it.)
- Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Never git stash/reset/checkout/restore/clean. Do not commit. Do not touch .harness/ or any other file. Do not contact 127.0.0.1:7789.

Tests (run from server/, foreground):
cd server && bun test src/jobs/workerActions.test.ts src/http/jobsWorkerActions.test.ts && bun run typecheck

Previous Attempt(s):
- Attempt 1 (Cheap): implemented the parse defaults and the tests in the diff currently UNCOMMITTED in the worktree (workerTurn.ts case "read"; workerActions.test.ts new cases and the removed `bad` entry; jobsWorkerActions.test.ts removed rejected entry and new FR175 job-API test). All passed (45 pass, typecheck 0). It failed verification only because the old AC1 asked for a note readRange could not produce; the owner has since changed readRange's note (above). KEEP that existing uncommitted work (inspect it, do not discard or redo it) and add: the readRange note change, plus the note assertions in the long-file default test, the explicit 1-10 test and a no-note assertion for a read reaching the last line.

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts)
- Unresolved issues
