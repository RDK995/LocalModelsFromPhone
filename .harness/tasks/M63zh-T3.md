TASK M63zh-T3 — feature screen and job screen show the latest try, the tucked-away earlier tries, and the "earlier try" banner

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — wiring settled helpers (M63zh-T2) into two existing React Native screens plus one extra poll; structure tests are the oracle, as for every other screen in this repository.

Goal:
Use the helpers from M63zh-T2 (already in the working tree, mobile/src/ui/featurePlan.ts: `featureJobRows(f, polled?)` with optional `earlier`/`earlierLine` on a row, `EarlierTry`, `earlierTryOf(f, jobId, polled?)`) in the screens:
- mobile/src/app/feature/[id].tsx — one row per planned job, its latest try, with that try's live state; a small "n earlier tries" line under a row that opens (toggles) the list of earlier tries; each earlier try shows its state, when it ran and why it stopped, and tapping it opens its job screen; tapping the row opens the latest try.
- mobile/src/app/job/[id].tsx — when the job belongs to a feature (`job.feature?.id`) and is not its planned job's latest try, a banner at the TOP of the screen content says `An earlier try of job n`, shows the latest try's state and has a link that opens the latest try's job screen.

Relevant Requirements:
FR133 (.harness/requirements.md, search "[FR133]"), FR107, FR108, AC130.

Acceptance Criteria:
1. feature/[id].tsx passes live job state into rows: it gets the jobs list (`client.listJobs()`, the call mobile/src/app/jobs.tsx:128 polls for the feature cards) on the same poll as the feature, or on its own poller using the same `createJobPoller`/poll pattern the screen and jobs.tsx already use, and calls `featureJobRows(feature, polled)` with a `Map` of job id -> JobView. A failing jobs fetch must not blank the feature screen: rows fall back to the outcome words (polled empty). Keep the existing `featureJobRows(` call text so mobile/src/app-routing/featurePlan.structure.test.ts still passes UNCHANGED.
2. The row's press still does `router.push(`/job/${r.id}`)` where `r.id` is the latest try (from the helper); testID `feature-job-${r.number}` unchanged. Under a row that has `earlierLine`, a pressable small text with testID `feature-job-${r.number}-earlier` shows `r.earlierLine` and toggles the list open/closed (state kept in the component, e.g. a Set of open numbers). When open, each `EarlierTry` is a pressable with testID `feature-job-${r.number}-earlier-${i}` that pushes `/job/${t.id}` and shows `t.state`, `t.when` and `t.why` (omit an empty string). Use the screen's existing styles/look tokens (e.g. `styles.line`, `look.textSecondary`); no new colours.
3. job/[id].tsx: when `job.feature` is set, it fetches the feature with `client.getFeature(job.feature.id)` (with the same token setup the screen uses for its other calls) when the job loads/changes, and the jobs list for the live latest state if cheap (otherwise pass no `polled`); computes `earlierTryOf(feature, job.id, polled)`; when non-null, renders as the FIRST child of the scroll content a View with testID `job-earlier-try` containing a Text testID `job-earlier-try-line` with `view.line`, a Text testID `job-earlier-try-latest-state` with the latest try's state (e.g. `Latest try: ${view.latestState}`), and a pressable testID `job-earlier-try-link` (accessibilityRole "link") that does `router.push(`/job/${view.latestId}`)` with text like `Open the latest try`. A failed feature fetch shows no banner and no error.
4. New structure test files (pattern: mobile/src/app-routing/featureScreen.structure.test.ts, jobStuckFeatureLink.structure.test.ts — read the .tsx source and assert with regex/includes):
   - mobile/src/app-routing/featureLatestTry.structure.test.ts, test names prefixed `M63zh-AC1:`/`M63zh-AC2:`: featureJobRows is called with a polled jobs map; listJobs is fetched; the row press pushes `/job/${r.id}`; the earlier line testID and `earlierLine` text; the earlier list testIDs push `/job/${t.id}` and show `t.state`, `t.when`, `t.why`.
   - mobile/src/app-routing/jobEarlierTry.structure.test.ts, test names prefixed `M63zh-AC3:`: getFeature is called with the job's feature id; earlierTryOf is used; the `job-earlier-try` View appears before every other section in the scroll content (assert by source index order against the first existing section testID that follows it); the link pushes `/job/${...latestId}`.
   Red first: write the structure tests, see them fail, then change the screens, then refactor.
5. Mobile typecheck passes and every existing test in the Tests command passes unchanged.

Relevant Files:
- mobile/src/app/feature/[id].tsx (poller ~lines 100-128, `const jobRows = featureJobRows(feature);` ~line 177, job rows block ~lines 584-627)
- mobile/src/app/job/[id].tsx (993 lines; job load/poll near the top, `return (` ~line 359, the scroll content, `featureLink` block ~lines 835-846 as a pattern for a link)
- mobile/src/app/jobs.tsx (~line 120-135, how listJobs is polled)
- mobile/src/ui/featurePlan.ts (helpers from M63zh-T2; do not change them unless a type export is missing — report it if so)
- mobile/src/ui/featureScreen.ts (createFeaturePoller), mobile/src/ui/jobsScreen.ts (createJobPoller)
- mobile/src/app-routing/*.structure.test.ts (patterns; do not edit)

Files Allowed To Change:
- mobile/src/app/feature/[id].tsx
- mobile/src/app/job/[id].tsx
- mobile/src/app-routing/featureLatestTry.structure.test.ts (new)
- mobile/src/app-routing/jobEarlierTry.structure.test.ts (new)

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour.
- Do not introduce dependencies.
- Do not weaken tests. Do NOT edit any existing test file. If an existing test breaks, stop and report it (file and test name, and why) under Unresolved Issues — do not edit it.
- Never touch the live Mac or a running server; do not start Expo. Do not use git stash. Do not commit.
- Run only the focused tests below, in the foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/app-routing/featureLatestTry.structure.test.ts src/app-routing/jobEarlierTry.structure.test.ts src/app-routing/featurePlan.structure.test.ts src/app-routing/featureScreen.structure.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/jobStuckFeatureLink.structure.test.ts src/app-routing/featureJobChecksFeature.structure.test.ts src/app-routing/featureCheckLayout.structure.test.ts src/app-routing/keyboardAboveBox.structure.test.ts src/app-routing/keyboardGrowingBox.structure.test.ts src/app-routing/jobQuestionFlow.structure.test.ts src/app-routing/jobFiles.structure.test.ts src/app-routing/jobDelete.structure.test.ts src/app-routing/jobProgressPopup.structure.test.ts src/app-routing/featureProgressPopup.structure.test.ts src/app-routing/untestableNote.structure.test.ts src/ui/featureLatestTry.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
