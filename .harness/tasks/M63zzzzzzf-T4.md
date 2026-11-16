TASK M63zzzzzzf-T4 — milestone validation run: both replays, the focused group, typecheck, and the AC4 diff checks, recorded in one evidence log

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — runs stated commands and records their output; changes no code.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzf-rules.txt and follow it exactly.

Goal:
Run the milestone's validation commands on the committed state and write the results to .harness/evidence/M63zzzzzzf-T4-validation.log. Change no other file.

Relevant Requirements: FR244 (2),(4); AC243. Criteria: M63zzzzzzf-AC2, AC3, AC4 (see .harness/milestones.md "## M63zzzzzzf").

Acceptance Criteria (the log holds, for each item, the exact command, its exit status, and the verbatim key output lines):
1. `cd server && bun scripts/e2e-replay.ts --feature e2e-front-end-screen` — one foreground call, timeout 600000; final PASS/FAIL line, run folder, replay.json pass/durationMs/refusals/modelFailures/remaining, the screen_kit_set event time+commit from the run's feature.json and the first job's created_at, and `grep -ci framework` count on the run's model-messages.jsonl.
2. Same for `--feature e2e-list-screen`.
3. `cd server && bun test scripts/e2e-known-good.test.ts scripts/e2e-scripted-model.test.ts scripts/e2e-replay.test.ts scripts/e2e-replay-verdict.test.ts scripts/e2e-replay-planted.test.ts scripts/e2e-scripted-model-notasked.test.ts` — pass/fail/expect counts.
4. `cd server && bun run typecheck` — exit status.
5. `git diff --stat 24ff7359 HEAD -- server/src kits` (must be empty) and `git diff 24ff7359 HEAD -- server | grep -E '^-.*expect\('` (must be empty: no existing expect line removed/changed), plus `git diff --name-only 24ff7359 HEAD -- server` (expected: only server/scripts/e2e-known-good.test.ts).
Report any FAIL plainly; do not fix anything.

Files Allowed To Change:
- .harness/evidence/M63zzzzzzf-T4-validation.log (new)
- new replay run folders written by the replay command

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-known-good.test.ts scripts/e2e-scripted-model.test.ts scripts/e2e-replay.test.ts scripts/e2e-replay-verdict.test.ts scripts/e2e-replay-planted.test.ts scripts/e2e-scripted-model-notasked.test.ts

Return:
- Summary (one line per item 1-5 with exit status and key numbers)
- Files changed
- Tests run (with counts)
- Test result (PASS / FAIL)
- Unresolved issues
