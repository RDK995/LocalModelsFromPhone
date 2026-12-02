TASK — M63zzzzzzzc T2b (tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK: two test assertions stated below, in one new test file)

Goal:
Close two test gaps the verifier found in T2 (packet .harness/tasks/M63zzzzzzzc-T2.md). T2's implementation is in the working tree (uncommitted) and must not be changed.

Relevant Requirements:
- FR263 (3): the job page for a `getting_ready` job "offers Open feature; it offers no Delete or Try again of its own", and says it is waiting for the Mac when the feature's `waiting_for_mac` is set.

Acceptance Criteria:
- M63zzzzzzzc-AC2: ... when the job's feature has `waiting_for_mac` set it says the job is waiting for the Mac instead.
- M63zzzzzzzc-AC3: The job page for a `getting_ready` job offers Open feature (to its feature) and offers no Delete and no Try again of its own.

Relevant Files:
- mobile/src/app-routing/jobGettingReady.structure.test.ts (T2's new structure test; reads mobile/src/app/job/[id].tsx source — follow its existing pattern)
- mobile/src/app/job/[id].tsx (read only; ~line 321 has `gettingReadyView(job, tryFeature, new Date())`; `tryFeature` is the FeatureView fetched with client.getFeature ~line 203-226)

Files Allowed To Change:
- mobile/src/app-routing/jobGettingReady.structure.test.ts (add new `it` cases only; do not change the cases already there)

Constraints:
- Add exactly these new cases:
  1. "passes the fetched feature into gettingReadyView": the page source matches `/gettingReadyView\(\s*job\s*,\s*tryFeature\s*,/` and also contains `client.getFeature(` (the fetch that fills tryFeature).
  2. "offers no Try again on the job page": the page source contains no match for `/try again/i` and no `retryFeatureJob` / `tryAgain` identifier (case-insensitive `/tryagain|retryfeaturejob/i`).
- Do not edit any other file. Do not weaken or edit existing cases. Never `git stash`, never commit.

Tests:
cd mobile && bun test src/app-routing/jobGettingReady.structure.test.ts src/ui/jobGettingReady.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts and exit status)
- Unresolved issues
