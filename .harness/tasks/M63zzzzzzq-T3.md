TASK (M63zzzzzzq T3, Cheap / haiku, reason_code BOUNDED_LOW_RISK: widen one optional field's type in two files and drop an untyped workaround; typecheck settles it)

Read first: .harness/tasks/_M63zzzzzzq-rules.txt.

Goal:
The Feature record's `pause_suggested` field is typed to allow "replan" as well as "try_again", so T2's planning-clash pause (server/src/jobs/featureJobs.ts ~350-353, which sets pause_suggested "replan" through an untyped `Object.assign(patch, {...})`) is type-checked. Nothing else changes.

Relevant Requirements:
FR254 (2): "the feature pauses with 'try again' left out of its choices and re-plan suggested".

Acceptance Criteria:
- M63zzzzzzq-AC2 (the part this task covers): the feature pauses with pause_choices without "try_again" and "replan" suggested.

Exact change:
1. server/src/jobs/featureStore.ts line ~157: `pause_suggested?: "try_again";` -> `pause_suggested?: "try_again" | "replan";` (keep the doc comment above it; you may append " FR254: \"replan\" for a planning clash." to it).
2. shared/api.ts line ~527: same change.
3. server/src/jobs/featureJobs.ts ~345-353 in onFeatureJobEnded: make the planning-clash branch type-checked — the patch object is `Partial<Feature>`, so after step 1 a direct typed assignment works (e.g. `patch.pause_choices = ...; patch.pause_suggested = "replan";` or a typed spread). Behaviour must stay identical: same choices (pauseChoices(...) without "try_again"), same "replan" suggestion, same condition. Do not touch any other pause site.
Do not change server/src/jobs/featureLegacyPause.ts, featureRoutes.ts or any test file.

Relevant Files:
- server/src/jobs/featureStore.ts, shared/api.ts, server/src/jobs/featureJobs.ts

Files Allowed To Change:
- server/src/jobs/featureStore.ts
- shared/api.ts
- server/src/jobs/featureJobs.ts

Constraints:
- Follow existing patterns. No other behaviour change. Do not weaken tests.

Tests:
cd server && bun run typecheck
cd mobile && bun run typecheck   (shared/api.ts is also used by mobile)
cd server && bun test src/http/featureFinalScenariosClash.test.ts src/http/featureJobs.test.ts

Return:
- Summary
- Files changed
- Tests run (with counts)
- Test result
- Unresolved issues
