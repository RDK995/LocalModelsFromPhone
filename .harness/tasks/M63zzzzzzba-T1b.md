TASK M63zzzzzzba-T1b — the server-recorded "React (screen kit)" entry is not shown in the owner's commentary as a question they were asked and answered

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — one-line skip in one loop plus a new test with a stated assertion.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzba-rules.txt and follow it exactly.

Goal:
T1 (commit cc98dfa1) stores, for a screen feature, an already-answered entry in `feature.questions` with `server_answer: true` (see server/src/jobs/featureStore.ts FeatureQuestion and SCREEN_KIT_FRAMEWORK_QUESTION / SCREEN_KIT_FRAMEWORK_ANSWER in server/src/jobs/screenKit.ts). The owner-facing commentary in server/src/jobs/featureCommentary.ts:51-53 loops over every `feature.questions` entry and writes "The feature model asked: ..." and `You answered "..."` — so the owner would see a framework question they were never asked and an answer they never gave. FR242 (3): "the owner never sees it". Make that loop skip entries with `server_answer === true`. Nothing else in the commentary changes.

Relevant Requirements:
FR242 (3), AC241; milestone criterion M63zzzzzzba-AC1 ("shows the owner only the other question").

Acceptance Criteria:
- New test file server/src/jobs/featureCommentaryScreenKit.test.ts (model it on how server/src/http/featureCommentaryRoute.test.ts or any existing featureCommentary unit test builds a feature and calls the commentary function — read them; do not edit them): a feature whose questions are [one owner question answered "Send", one entry { question: SCREEN_KIT_FRAMEWORK_QUESTION, options: [{label: SCREEN_KIT_FRAMEWORK_ANSWER, suggested: true}], answer: SCREEN_KIT_FRAMEWORK_ANSWER, server_answer: true, round: 1 }] produces commentary containing the owner question and "Send", and NOT containing SCREEN_KIT_FRAMEWORK_QUESTION nor `You answered "React (screen kit)"`.
- Red first: write the test, run it, see it fail; then change featureCommentary.ts; see it pass.

Relevant Files:
- server/src/jobs/featureCommentary.ts (loop at :51-53)
- server/src/http/featureCommentaryRoute.test.ts (pattern only)
- server/src/jobs/screenKit.ts (constants), server/src/jobs/featureStore.ts (FeatureQuestion type)

Files Allowed To Change:
- server/src/jobs/featureCommentary.ts
- server/src/jobs/featureCommentaryScreenKit.test.ts (new)

Constraints:
- Follow existing patterns; no dependency; do not edit existing test files; no prompt text change.
- If an existing test fails, STOP and return BLOCKED naming file:line.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/featureCommentaryScreenKit.test.ts src/http/featureCommentaryRoute.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts; include the red run)
- Test result
- Unresolved issues
