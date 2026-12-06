TASK M51zzq-T7 — the send-back reason names the attempts actually compared, and the phone note does not repeat the scenario (review cycle 1, OPTIONAL finding)

Tier: Cheap (haiku). Routing: BOUNDED_LOW_RISK — one message string plus a value threaded to it, one display function, and this milestone's own test assertions updated to the new wording.

Goal:
The locked-check send-back reason (server/src/jobs/jobs.ts, `sendBackLockedChecks`, the `const reason = ...` line, around line 2066) currently reads:
  Scenario "X" failed the same way on the retry and the fresh retry of task N, so its step definitions were sent back to be rewritten.
Change it to exactly:
  Scenario "X" kept failing on task N (attempts A and 3), so its step definitions were sent back to be rewritten.
where A is the 1-based attempt number of the earlier attempt actually compared by the rung (the latest earlier attempt that reached any check: 2 normally, 1 when attempt 2 reached no check), and 3 is the fresh retry. Thread A from `climbLadder` (where the rung compares the earlier failure with attempt 3) into `sendBackLockedChecks` as a parameter; find where the earlier failure is kept (added by M51zzq T5) and how its attempt number can be known.

Phone: mobile/src/ui/jobsScreen.ts `lockedCheckSentBackNote` currently shows `${scenario}: ${reason}`; the reason already names the scenario. Make it show just the reason.

The finding (read it yourself): .harness/reviews/M51zzq-cycle1.md, "## Findings", the second (OPTIONAL) finding.

Tests to update (these are this milestone's own tests; change only the expected wording, not what they check):
- server/src/http/jobsLockedCheckSendBack.test.ts line ~180: exact-string expectation of the reason for a task-2 send-back. Update it to the new wording with the correct attempt numbers for that test's scenario (read the test to see which attempts failed).
- server/src/http/jobsLockedCheckReplay02.test.ts line ~108 and jobsLockedCheckReplay05.test.ts line ~112: `toContain(\`Scenario "${scenario}" failed the same way\`)`. Update to assert the new wording including "(attempts 1 and 3)" (in both try 7 records attempt 2 reached no check).
- Add (or update) one assertion in jobsLockedCheckSendBack.test.ts for the out-of-turns case (attempt 2 reached no check) that the reason says "(attempts 1 and 3)", if such a test exists there ("fires when attempt 2 ran out of turns before any check").
- mobile/src/ui/jobsScreen.test.ts: the lockedCheckSentBackNote tests — update expectations so the note is the reason alone (no "scenario: " prefix). Keep every other check they make.
- grep the repo (server/src, mobile/src) for "failed the same way" and for lockedCheckSentBackNote to find any other expectation; list any you find in your return.

Relevant Requirements:
- M51zzq-AC3 (.harness/milestones.md, M51zzq section): "the phone shows the sent-back note naming the scenario and why". The reason names the scenario, so the note still does.

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsLockedCheckSendBack.test.ts
- server/src/http/jobsLockedCheckReplay02.test.ts
- server/src/http/jobsLockedCheckReplay05.test.ts
- mobile/src/ui/jobsScreen.ts
- mobile/src/ui/jobsScreen.test.ts
- .harness/evidence/M51zzq-T7-worker.log

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests: only the expected wording changes.
- Never run the full server suite; never run anything in the background (no `&`, no run_in_background). No git stash. Commit nothing.
- Save the final output of the Tests commands to .harness/evidence/M51zzq-T7-worker.log.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsLockedCheckSendBack.test.ts src/http/jobsLockedCheckReplay02.test.ts src/http/jobsLockedCheckReplay05.test.ts && bun run typecheck && cd ../mobile && bun test src/ui/jobsScreen.test.ts src/app-routing/jobsScreens.structure.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
