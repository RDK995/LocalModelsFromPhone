TASK M51zw-T3 — replay of M51zs job 01's model exchange shows I call farewell("Ken") refused

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: one test written from assertions stated here, against a settled interface.

Goal:
Add a test to server/src/http/jobsProposalPlainWords.test.ts (created by T2, committed) that replays job 01's M51zs model exchange through the server API: read `.harness/evidence/M51zs/records/01-ts-farewell.json` (repo root relative; from the test file use join(import.meta.dir, "..", "..", "..", ".harness", "evidence", "M51zs", "records", "01-ts-farewell.json") — check the depth against the existing M51za test in server/src/jobs/scenarios.test.ts, which uses three ".." from src/jobs), take its `model_calls[].reply` strings in recorded order, and serve them in that order from the scripted fake Ollama for a new TypeScript-kit job whose request is the record's `request` field. Recorded order: call 0 questions reply `{"questions": []}`; call 1 a proposal refused by the library-match rule; call 2 the proposal containing the new When step `I call farewell("Ken")` (which was approved in M51zs); later calls are step-definition replies.

Assertions:
- The proposal model call made with recorded reply 2 is refused (the job does NOT reach waiting_for approval with that proposal; no proposal containing `I call farewell("Ken")` appears in job.proposals).
- The proposal request that follows it (the third proposal request captured by the fake, i.e. attempt 3) carries the new reason: it contains `I call farewell("Ken")`, the `"("` character naming (use the exact text produced by the reason function exported from server/src/jobs/scenarios.ts, e.g. newStepPlainWordsReason, or at minimum assert it contains the scenario name `new farewell function returns correct message`, the step, `"("` and NEW_STEP_PLAIN_WORDS_RULE).
- The recorded model_calls for the job show that proposal call with outcome "invalid" and a detail containing the reason.
After the three proposal attempts the job may end stuck (the remaining recorded replies are step-definition JSON, not proposals) — that is fine and may be asserted.

Relevant Requirements:
- AC62: "A replay of job 01's M51zs model exchange shows I call farewell("Ken") refused with that reason."

Acceptance Criteria (M51zw-AC4):
- A test replays job 01's M51zs model exchange (the recorded replies served in order by the scripted fake Ollama) through the server API and shows the proposal with `I call farewell("Ken")` refused with the new reason (the scenario, the step and the `(` character named) in the request that follows it.

Relevant Files:
- server/src/http/jobsProposalPlainWords.test.ts (T2's file: reuse its fake Ollama / server / project setup)
- .harness/evidence/M51zs/records/01-ts-farewell.json (read-only input)
- server/src/jobs/scenarios.ts (reason function / constants to import)

Second, small item (added 2026-10-20 before the first attempt): in server/src/jobs/scenarios.test.ts two tests from T1 are titled "M51zw-AC2: ..." (around lines 270 and 279: "a new_step with a double-quoted value and no special character is accepted..." and "library steps with {placeholders} are not affected...") but they test M51zw-AC1's clauses. Change only the "M51zw-AC2" prefix in those two titles to "M51zw-AC1". Nothing else in that file changes.

Files Allowed To Change:
- server/src/http/jobsProposalPlainWords.test.ts (add the test; do not change T2's existing tests)
- server/src/jobs/scenarios.test.ts (only the two title prefixes above)

Constraints:
- Do not modify the evidence record. Do not change production code. Do not weaken tests. Never git stash, never commit. Foreground tests only. Another worker may concurrently edit server/src/http/jobsProposalRetryFixes.test.ts — do not touch it, and ignore its changes in git status.

Tests (run from /Users/ryankenny/Projects/CodingHarnessv2/server):
bun test src/http/jobsProposalPlainWords.test.ts src/jobs/scenarios.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues

Previous Attempt (attempt 1, Cheap, judged FAIL on one gap; its work is still uncommitted in the working tree — keep it and build on it):
- Done and verified: replay describe block (own setup project `plain-replay-typescript`, 30000 ms timeout), recorded-call assertions (outcome "invalid", detail with scenario name, step, "(" and NEW_STEP_PLAIN_WORDS_RULE), no proposal contains the step; two AC1 title relabels in scenarios.test.ts. 70 pass/0 fail.
- Gap: the verifier showed the request-side assertions (scenario name, step, "(" in the third proposal request) are also satisfied by earlier-attempt text, so they would not catch the new reason being absent. AC4 requires the new reason to be shown "in the request that follows it".
- Attempt 2: in the AC4 test only, make the request-side check specific: assert the third proposal request (the one following the refused proposal) contains the exact reason text checkProposal produced for that step — e.g. the full string from the exported reason function in server/src/jobs/scenarios.ts for scenario `new farewell function returns correct message`, step `I call farewell("Ken")`, character `(`, or at minimum the phrase `this new step contains the character "("` — and that the first and second proposal requests do NOT contain that phrase. Change nothing else. Same files allowed; same test command.
