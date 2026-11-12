TASK M63zzzzv-T3 (tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK: run two existing replay test files at baseline and save their score lines; no code change)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzv-rules.txt first and follow it exactly.

Goal:
Record the BEFORE score lines of the plan replay and the red replay at the milestone baseline (HEAD 4fc0d105, no code changed yet), so the milestone can show before/after scores.

Relevant Requirements:
- FR218 (4) / AC217: "the plan replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json, with the before/after score line in Evidence".

Acceptance Criteria:
- AC1: both commands below run once each in the foreground, and their full output is saved to /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzv/replay-before.log (append both, each preceded by the command line and followed by its exit status).
- AC2: your return quotes verbatim each score line the replays print (lines like `accepted N of M, K context incomplete` for the plan replay and `red tests: good accepted ..., fake turned down ..., unlabelled accepted ...` for the red replay; grep the log for "accepted" and "turned down"), the pass/fail counts, and exit statuses.

Relevant Files:
- server/src/jobs/planReplay.test.ts, server/src/jobs/redReplay.test.ts, server/src/jobs/redReplayCertain.test.ts (read only)

Files Allowed To Change:
- .harness/evidence/M63zzzzv/replay-before.log (new)

Constraints:
- Change no source or test file. Run before any other task has changed server code: first check `cd /Users/ryankenny/Projects/CodingHarnessv2 && git status --porcelain -- server/src` shows only the pre-existing `?? server/src/jobs/orkerTurn.ts` (if anything else under server/src is modified, say so in your return).

Tests:
- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts 2>&1`
- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts 2>&1`

Return:
- Summary; Files changed; the score lines verbatim; pass/fail counts; exit statuses; Terminal status PASS/FAIL/BLOCKED.
