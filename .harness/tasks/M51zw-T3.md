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

Files Allowed To Change:
- server/src/http/jobsProposalPlainWords.test.ts (add the test; do not change T2's existing tests)

Constraints:
- Do not modify the evidence record. Do not change production code. Do not weaken tests. Never git stash, never commit. Foreground tests only.

Tests (run from /Users/ryankenny/Projects/CodingHarnessv2/server):
bun test src/http/jobsProposalPlainWords.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
