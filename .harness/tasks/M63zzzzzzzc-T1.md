TASK — M63zzzzzzzc T1 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: whether the feature screen's data path already shows the live label for a getting_ready job is not known in advance, so a fix may be needed)

Goal:
Prove (and, only if it does not already happen, make it so) that a feature whose current job is in the new job state `getting_ready` shows the label "Getting ready" on that job's row on the feature screen, and on the job's line in the Jobs tab.

Relevant Requirements:
- FR263 (1): ".harness/requirements.md" lines 5817-5824 — "The feature's job row and the Jobs tab show it immediately with the label "Getting ready"."
- AC262 (".harness/requirements.md" line 7863): "the app shows "Getting ready" on the feature row, Jobs tab and job page".
- The `getting_ready` JobState already exists in shared/api.ts (~line 169) and `JOB_STATE_LABELS.getting_ready = "Getting ready"` already exists in mobile/src/ui/jobsScreen.ts (~line 26). Do NOT change the server or shared/.

Acceptance Criteria:
- M63zzzzzzzc-AC1: A feature whose current job is `getting_ready` shows "Getting ready" on that job's row on the feature screen and on the job's line in the Jobs tab (FR263 (1), AC262).
- M63zzzzzzzc-AC4 (part): Tests are new or added cases only; existing tests' assertions unchanged; app typecheck and the focused tests pass.

Relevant Files:
- mobile/src/ui/featurePlan.ts (tryState ~line 75: live polled label, else outcome words, else "In progress"; feature job rows)
- mobile/src/ui/featureCards.ts (~line 90: stateWords)
- mobile/src/ui/featureScreen.ts, mobile/src/app/feature/ (the feature screen: find which helper builds the job rows it renders and whether it passes the polled jobs map)
- mobile/src/ui/jobsScreen.ts (toJobRows ~line 79, JOB_STATE_LABELS)
- mobile/src/app/jobs.tsx (Jobs tab renders item.stateLabel ~line 438)
- Existing tests for patterns: mobile/src/ui/featurePlan.test.ts, mobile/src/ui/featureLatestTry.test.ts, mobile/src/ui/jobsScreen.test.ts

Files Allowed To Change:
- mobile/src/ui/featureGettingReadyRow.test.ts (new — put all new test cases here)
- mobile/src/ui/featurePlan.ts, mobile/src/ui/featureCards.ts, mobile/src/ui/featureScreen.ts, mobile/src/app/feature/[id].tsx — ONLY if a test you write shows the label is not shown today; keep any change minimal

Constraints:
- Follow existing repository patterns (bun test, pure helpers in mobile/src/ui tested directly).
- Exercise the same helpers the feature screen and the Jobs tab actually use to build their rows, with a FeatureView whose current job (in `feature.jobs`, with a polled JobView in state `getting_ready`, as the screen gets it from listJobs/getJob) — and also a case where the feature's job entry has no outcome and no polled job yet, if the screen can render that way; state in Unresolved issues what the screen shows in that case.
- Do NOT edit any existing test file or any existing assertion. New test file only.
- Do not change server/ or shared/. Do not change unrelated behaviour. No new dependencies.
- Never `git stash`, never commit (the orchestrator commits).

Tests:
cd mobile && bun test src/ui/featureGettingReadyRow.test.ts src/ui/featurePlan.test.ts src/ui/featureLatestTry.test.ts src/ui/jobsScreen.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts and exit status)
- Unresolved issues
