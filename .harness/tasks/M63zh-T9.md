TASK M63zh-T9 — review-bench end to end: expect 8 step-definition reviews of the bad job, not 4 (owner OK 2026-11-05)

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — the exact two-number edit and a comment are stated, test-only, oracle is one filtered run of the file.

Goal:
Since FR131 (commit bf1b68e0) a job whose 4 step-definition attempts all fail has its checks sent back once and then gets a fresh 4 attempts. In server/scripts/review-bench.test.ts, test "end to end against the fake Ollama > captures a held-out job's reviews through the real server, builds cases from them and runs the bench", the bad job therefore now produces 8 step_definition_review captures, not 4. The owner agreed on 2026-11-05 ("Change 4 to 8 (Recommended)") to update the expected count. Make exactly these edits:
- line ~384, the comment `// the bad step definitions are sent back by the review 4 times: 4 identical calls` -> say the review sends them back 4 times, then (FR131) the checks are sent back once and the review sends the fresh 4 back too: 8 calls.
- line ~386 `expect(bad).toHaveLength(4);` -> `expect(bad).toHaveLength(8);`
- line ~400 `.occurrences).toHaveLength(4);` -> `.occurrences).toHaveLength(8);`
Change NOTHING else: not the case list at ~:393-398, not the tallies at ~:404, not any other expect, reply, timeout or test name.

Context:
- Diagnosis: .harness/evidence/M63zh-T6-diagnosis.md (review-bench section, class B).
- Read the test (~:360-410) in full before editing.

Acceptance Criteria:
1. `git diff server/scripts/review-bench.test.ts` shows only the three lines above changed (comment, and 4 -> 8 at the two toHaveLength calls).
2. One run of the end-to-end test passes (0 fail).
3. Server typecheck passes.

If the run still fails after the edit (for example at the case list ~:393-398 or the tallies ~:404 because the second round's requests differ): do NOT change those lines. Return FAIL with the failing expect's line, its "Expected" and "Received" text verbatim, and the list of files under the capture's bad/h06-py-punctuation folder if the output shows it.

Files Allowed To Change:
- server/scripts/review-bench.test.ts

Constraints:
- No other file. No commit, no git stash, no checkout/reset.
- Runs FOREGROUND, Bash timeout 600000, from /Users/ryankenny/Projects/CodingHarnessv2/server. `pgrep -fl "bun test"` must be empty first (if not, report it; do not kill processes you did not start). Never background, never poll.
- Never touch the live Mac (no server restart, no HTTP to the running server); do not touch reports/ or research_notes/.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && perl -e 'alarm 580; exec @ARGV' bun test scripts/review-bench.test.ts -t "end to end"

Return:
- The typecheck exit status; the test run's pass/fail counts and exit status
- The diff (3 lines)
- Result PASS / FAIL / CONTINUE (handoff at .harness/tasks/M63zh-T9.md.handoff.md)
