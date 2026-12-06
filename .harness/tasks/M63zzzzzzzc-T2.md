TASK — M63zzzzzzzc T2 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: new pure helper plus wiring into a 1100-line screen)

Goal:
The job page (mobile/src/app/job/[id].tsx) for a feature job in state `getting_ready` says in plain words that it is fitting the job to the code as it is now, with the time elapsed since the job was made; when the job's feature has `waiting_for_mac` set it says the job is waiting for the Mac instead; it offers Open feature (to its feature) and offers no Delete and no Try again of its own.

Relevant Requirements:
- FR263 (3), ".harness/requirements.md" lines 5817-5824: "The job page for a `getting_ready` job says in plain words that it is fitting the job to the code as it is now, with the elapsed time; when the feature model call is waiting for the Mac (FR101 `waiting_for_mac`) it says so. It offers Open feature; it offers no Delete or Try again of its own."
- AC262 (line 7863): "the app shows "Getting ready" on the feature row, Jobs tab and job page (with the waiting-for-the-Mac wording when set)".
- `getting_ready` is already in JobState (shared/api.ts ~169); FeatureView has `waiting_for_mac?: boolean` (shared/api.ts ~502). Do NOT change server/ or shared/.

Acceptance Criteria:
- M63zzzzzzzc-AC2: The job page for a `getting_ready` job says in plain words that it is fitting the job to the code as it is now, with the time elapsed since the job was made; when the job's feature has `waiting_for_mac` set it says the job is waiting for the Mac instead (FR263 (3), AC262).
- M63zzzzzzzc-AC3: The job page for a `getting_ready` job offers Open feature (to its feature) and offers no Delete and no Try again of its own (FR263 (3), AC262).
- M63zzzzzzzc-AC4 (part): Tests are new or added cases only; existing tests' assertions unchanged; app typecheck and the focused tests pass.

Design (decided — implement this):
- New file mobile/src/ui/jobGettingReady.ts exporting:
  - `GETTING_READY_LINE = "Getting this job ready: fitting it to the code as it is now."`
  - `GETTING_READY_WAITING_LINE = "Getting this job ready: waiting for the Mac."`
  - `gettingReadyView(job: Pick<JobView, "state" | "feature" | "created_at">, feature: Pick<FeatureView, "waiting_for_mac"> | null, now: Date): { line: string; elapsed: string; featureId: string } | null`
    - null unless `job.state === "getting_ready"` and `job.feature !== undefined`.
    - `line` is GETTING_READY_WAITING_LINE when `feature?.waiting_for_mac === true`, else GETTING_READY_LINE.
    - `elapsed` is `formatElapsed(now - Date.parse(job.created_at))` using the existing `formatElapsed` from mobile/src/ui/jobsScreen.ts (do not write a second formatter).
    - `featureId` is `job.feature.id`.
  - `canDeleteOnJobPage(job)` (or an equivalently named helper): false when `job.state === "getting_ready"`, otherwise the existing `canDelete(job)` from mobile/src/ui/jobDelete.ts — so Delete is hidden even if the Mac's `actions.delete` says true.
- Wire into mobile/src/app/job/[id].tsx: compute the view with the feature the page already fetches (`tryFeature`, ~line 203-226, a FeatureView with `waiting_for_mac`); when non-null render a section (testIDs `job-getting-ready-line`, `job-getting-ready-elapsed`) showing the line and the elapsed time, plus an "Open feature" button (testID `job-getting-ready-feature-link`) that does `router.push(`/feature/${featureId}`)` like the existing stuck-feature link (~line 985-999). Replace the `canDelete(job)` guard on the "Delete job" button (~line 1075) with the new helper. The page has no Try again button today; do not add one, and make sure no Try again appears for this state.
- The page already re-renders every second (~line 169) so the elapsed time ticks.

Relevant Files:
- mobile/src/app/job/[id].tsx
- mobile/src/ui/jobsScreen.ts (formatElapsed ~140, stuckFeatureJobLink ~589, jobActions ~541)
- mobile/src/ui/jobDelete.ts (canDelete ~18)
- Pattern for structural tests of the page source: mobile/src/app-routing/jobStuckFeatureLink.structure.test.ts, mobile/src/app-routing/jobDelete.structure.test.ts
- Pattern for helper tests: mobile/src/ui/jobsScreen.test.ts

Files Allowed To Change:
- mobile/src/ui/jobGettingReady.ts (new)
- mobile/src/ui/jobGettingReady.test.ts (new)
- mobile/src/app-routing/jobGettingReady.structure.test.ts (new)
- mobile/src/app/job/[id].tsx

Constraints:
- Red first: write the helper tests and the structure test, see them fail, then implement.
- Helper tests must cover: not-getting_ready -> null; non-feature job -> null; getting_ready with feature not waiting -> GETTING_READY_LINE and the elapsed string for a fixed created_at/now; waiting_for_mac true -> GETTING_READY_WAITING_LINE; feature null (not fetched yet) -> GETTING_READY_LINE; featureId; delete helper false for getting_ready even with `actions.delete: true`, and unchanged (equals canDelete) for other states.
- Structure test asserts the page uses gettingReadyView, renders the three testIDs, routes Open feature to /feature/, and guards "Delete job" with the new helper.
- Do NOT edit any existing test file or existing assertion. Do not change server/ or shared/. No new dependencies. Do not change unrelated behaviour.
- Never `git stash`, never commit (the orchestrator commits).

Tests:
cd mobile && bun test src/ui/jobGettingReady.test.ts src/app-routing/jobGettingReady.structure.test.ts src/app-routing/jobStuckFeatureLink.structure.test.ts src/app-routing/jobDelete.structure.test.ts src/app-routing/jobsScreens.structure.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts and exit status)
- Unresolved issues
