HANDOFF for M63zzzzzze-T3 (written by the orchestrator from repository state; the first Top attempt was cut off by its turn limit while writing the README — INTERRUPTED, not failed)

State on disk at handoff (uncommitted, on top of HEAD 349adc5d):
- .harness/e2e/known-good/e2e-word-count/: manifest.json, README.md (possibly unfinished — the attempt stopped at "Now the README."), reply files 01-feature-questions-1.json .. 14-worker-turn-5-refactor-finish.json.
- Modified (additive per Goal 3, unverified): server/scripts/e2e-scripted-model.ts (+33/-?), server/scripts/e2e-scripted-model.test.ts (+21), server/scripts/e2e-replay.ts (+47), server/scripts/e2e-replay.test.ts (+11).
- Replay run folders .harness/evidence/e2e/replay-2026-11-16T18-19-07-112Z-uubckj .. replay-2026-11-16T18-22-58-041Z-e2m31w. The second-to-last (…18-22-50-290Z-gyz1jl) FAILED: "gate off_limits_block, step worker turns, reason task 1: the red check is blocked: every failure is in .../src/wordCount.test.ts, which the task may not change". The last (…18-22-58-041Z-e2m31w) PASSED in 7.4 s, no refusals, no model failures, no unused replies.
- No .harness/evidence/M63zzzzzze-T3-worker.log yet.

What remains:
1. Explain, in your return, what changed between run gyz1jl and run e2m31w that cleared the off_limits_block, and show it was a genuinely wrong reply being corrected (e.g. a broken red test or a reply that wrote the wrong file), NOT a correct reply bent to slip past a gate. If you conclude the gate refused a correct reply, follow the packet's WRONG REFUSAL RULE (BLOCKED, with details).
2. Review every reply file for correctness against the packet's Goal 2 (real working word-count code and tests a good model would give; exact accepted formats). Check that every FR244 (1) step category is in the manifest with replies or `not_asked: true` (feature checks rewrite, scenario reviews, job splits, review verdicts etc. — say for each not-asked step why the run never asks it).
3. Finish README.md (commit named, how to run, the per-step table).
4. Confirm the script changes are additive (no existing expect line changed — `git diff` the two test files: only added lines) and have their own new tests.
5. Run the packet's Tests (the bun test group, typecheck, then the final replay with the default max), write .harness/evidence/M63zzzzzze-T3-worker.log, and return in the packet's Return format.

---
HANDOFF UPDATE 2026-11-16 (orchestrator, for continuation 2 — the last continuation allowed for this task)

Continuation 1 returned BLOCKED on a wrong refusal: off_limits_block refused the correct red test src/wordCount.test.ts because the job worktree path under /tmp is printed by bun as /private/tmp/... and server/src/jobs/offLimits.ts normalisePath stripped only the literal project root. Default replay run replay-2026-11-16T18-24-54-321Z-iyl7wq exit 1; same replies with TMPDIR=/private/tmp passed (replay-2026-11-16T18-25-37-882Z-5fam8q, 7.4 s).

The owner chose to fix the gate first, as its own milestone. M63zzzzzzda is DONE (commits 13556c49, 62abb120): normalisePath now also strips the symlink-resolved project root. HEAD is now 62abb120. The T3 output from continuation 1 is still uncommitted in the tree, unchanged (backup at .harness/evidence/M63zzzzzze-T3-uncommitted-backup/ — scripts.diff and known-good/).

What remains for continuation 2:
1. Confirm the uncommitted T3 output matches the backup (diff the four scripts against scripts.diff, and known-good/ against the backup copy); report any difference.
2. Items 2-4 of the first handoff above, if not already done: every reply correct and in format; every FR244 (1) step category in manifest.json with replies or not_asked:true (with why); README finished and naming the commit the replies were written for (name 62abb120 as the commit the final passing replay ran on, and keep any earlier commit it already names, saying which is which); script changes additive with their own new tests, no existing expect line changed.
3. Run the packet's Tests, ending with the DEFAULT replay command (no TMPDIR override): `cd server && bun scripts/e2e-replay.ts --feature e2e-word-count`. It must now pass with refusals [] and modelFailures [] and remaining 0. Do NOT edit any reply to make it pass; if it still refuses, follow the WRONG REFUSAL RULE and return BLOCKED.
4. Write .harness/evidence/M63zzzzzze-T3-worker.log (commands, exit codes, counts, run folder, durationMs) and return in the packet's Return format. No server/src change.
