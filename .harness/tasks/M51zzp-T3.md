TASK M51zzp-T3

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: API-level replay tests built from two saved live job records through the existing scripted fake Ollama; needs reading record JSON and the existing fake-Ollama test pattern.

Goal:
Add API-level replay tests (through the server HTTP API with the scripted fake Ollama, as server/src/http/jobsProposalRetryFixes.test.ts does, no live Mac) that replay the live job 06 scenario-proposal exchanges from two saved records and prove the new rejection behaviour in the requests the server sends next. Tests only - production code was changed by earlier tasks M51zzp-T1 (server/src/jobs/scenarios.ts: library-match rejection names every matched step in one reason; reword-only with the example `greet returns "Hello, friend!"` and no "use the library step" when using the library step would leave no new step) and M51zzp-T2 (server/src/jobs/jobs.ts: a retry carries every earlier rejection reason of the round, latest last with a precedence sentence, and flags a return to any earlier rejected reply as a repeat naming the step).

Records (read-only inputs):
- Try 6: .harness/evidence/M51zzi/try6/records/06-py-greet-default.json. model_calls[0] is the question call, model_calls[1..3] are the three proposal calls; each holds the request messages sent and the model's reply. Replay: feed the fake Ollama the recorded replies (question reply, then proposal replies 1, 2, 3 verbatim from the record), with the same project/kit setup the record implies (Python kit, library phrases `the name "{name}"`, `I greet them`, `the greeting is "{expected}"` - reuse an existing Python job-06-like fixture in the test suite if one exists, e.g. search tests for "greet-default" / "06-py" / "Hello, friend").
- Try 3: .harness/evidence/M51zzi/try3/records/06-py-greet-default.json. Same approach; its first proposal had more than one new step matching a library step (the record's proposal_rejected events named one step per attempt).
Load the record JSON from disk in the test (path relative to repo root) or copy the needed replies into a fixture file under server/src/http/fixtures/ (whichever the suite already does for replays; search for an existing replay of an evidence record, e.g. M51zzd/M51zw replay tests).

Acceptance Criteria (M51zzp-AC1/AC2/AC3 replay share):
- AC1 replay (try 6): the second proposal request the fake Ollama receives (the one after attempt 1's rejection) contains the reword-only example `greet returns "Hello, friend!"` and does NOT contain "use the library step"; it names the matched step `the greeting is "Hello, friend!"`.
- AC2 replay (try 3): the first library-match rejection (the second proposal request) names EVERY new step of attempt 1 that matches a library step (assert each step text from the record's attempt-1 reply that matches a library step appears in that request's last user message). Derive the expected steps from the record in the test and assert there are at least 2.
- AC3 replay (try 6): attempt 3's reply equals attempt 1's; the job's recorded attempt-3 rejection reason (or any following request, whichever is observable) flags it as a repeat of the attempt-1 answer and names a step; the third proposal request contains attempt 1's rejection reason text before attempt 2's (plain-words) reason with a precedence sentence. The job still ends stuck after exactly 3 proposal attempts (FR66 unchanged).
- New file only: server/src/http/jobsProposalReplayM51zzp.test.ts (plus an optional fixture file). No existing test edited.

Files Allowed To Change:
- server/src/http/jobsProposalReplayM51zzp.test.ts (new)
- server/src/http/fixtures/m51zzp-* (new, optional)

Constraints:
- Tests only; do not change production code. If a criterion cannot be shown because production behaviour is wrong, STOP and report precisely what the request contained.
- No new dependencies. Do not commit. Never git stash. Foreground only; do NOT run the full server suite.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsProposalReplayM51zzp.test.ts src/http/jobsProposalRoundHistory.test.ts src/jobs/scenarios.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts, exit status)
- Unresolved issues
