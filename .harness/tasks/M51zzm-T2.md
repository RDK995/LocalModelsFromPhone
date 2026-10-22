TASK

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new replay test reconstructing a recorded model exchange; follows an existing replay pattern but must map a large record correctly"

Goal:
Add an offline replay test of M51zzi try 2's job 02 record through the server API, proving the AC76 fix (already implemented in task T1, see server/src/jobs/jobs.ts settled-label logic and server/src/http/jobsSettledLabels.test.ts) settles "empty title treated as no title" as keeps working.

Relevant Requirements:
- AC76 (.harness/requirements.md lines 1399-1414), FR67 amended 2026-10-22 (lines 606-646)
- Background: .harness/evidence/M51zzi/try2/diagnosis.md explains what happened in job 02.

Acceptance Criteria:
- M51zzm-AC4: An offline replay of M51zzi try 2's job 02 record (`.harness/evidence/M51zzi/try2/records/02-ts-greet-title.json`) through the server API, with the fake model replying as recorded through the first send-back, shows the next approved proposal with "empty title treated as no title" labelled *keeps working*.
  Concretely: a new test file server/src/http/jobsSettledLabelsReplay02.test.ts, with a test titled including "M51zzm-AC4", that loads the record, scripts the fake Ollama to return the recorded model replies (questions, proposals, scenario reviews, step definitions, step-definition reviews, as needed) in order up to and including the first send-back, then for the rewrite returns the recorded rewrite reply (in which the proposer labels that scenario "new"), approves it through the API, and asserts the approved proposal stored by the server labels the scenario "empty title treated as no title" (match the exact name as it appears in the record) as keeps_working. Red gate outcomes are scripted/faked the same way the existing replay does.
- Red step: run the new test against the code with the T1 settling logic disabled (e.g. reason about it or temporarily) and report that the assertion would fail without the fix; do not leave any disabling in place.

Relevant Files:
- server/src/http/jobsMislabelReplay02.test.ts (107 lines - the existing replay of M51zy job 02 through the server; copy its approach: how it reads a record, fakes Ollama and the red gate)
- server/src/http/jobsMislabelReplay05.test.ts, jobsReviewReplay03.test.ts (other replay patterns)
- .harness/evidence/M51zzi/try2/records/02-ts-greet-title.json (read-only)
- server/src/jobs/jobs.ts (read-only for this task)

Files Allowed To Change:
- server/src/http/jobsSettledLabelsReplay02.test.ts (new)
- a fixture copy under server/src/http/fixtures/ (or wherever existing replays keep their copied records - follow that pattern) if the existing replays copy records rather than reading .harness/ directly

Constraints:
- Do not change production code; if the replay reveals the T1 implementation does not settle the label, stop and report it under Unresolved issues with the evidence (return FAIL), do not fix jobs.ts.
- Do not weaken or edit existing tests. No live Ollama, no server restart. Never run the full server suite. Nothing in the background.
- Do not git commit, stash, reset or checkout. Do not modify .harness/.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsSettledLabelsReplay02.test.ts src/http/jobsMislabelReplay02.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
