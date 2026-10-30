TASK M63za-T2 (attempt 2; tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK: remove one list and a divider from one view; structure-test oracle)

Goal:
The feature pop-up (mobile/src/ui/FeatureProgressPopupView.tsx) shows only its live part: the words a feature-model call is writing live, a running feature job's live words, or between calls the plain-words line - all of which featureLiveWindowLines(live) already produces. The commentary list (ScrollView testID "feature-progress-commentary") and the divider (the live ScrollView's borderTopColor/borderTopWidth hairline) are not shown. A job's own pop-up is unchanged.

Relevant Requirements:
FR122 (.harness/requirements.md:1390-1396), AC125 (:2395-2402), AC126 (:2403-2409).

Acceptance Criteria:
- M63za-AC2: Mobile tests show the feature pop-up shows only its live part - a feature-model call's live words, a running feature job's live words, or between calls the plain-words line - with no commentary list and no divider, and a job's own pop-up is unchanged (FR122, AC125).

Design (follow it):
- In FeatureProgressPopupView.tsx: remove the commentary ScrollView (~lines 87-93) and the divider style on the live ScrollView (~95); keep the Close button and the live ScrollView (testID "feature-progress-live", featureLiveWindowLines(live)), which now takes the space below Close. Stop holding/fetching commentary in this view if it is only used for the removed list (the `commentary` state ~36 and its fetch); keep the live polling exactly as is (same poller, same interval, same live call). Update the file's header comment (~1-7) to say it shows only the live part.
- Do NOT change mobile/src/ui/featureProgressPopup.ts (its featureCommentaryLines helper and tests stay), mobile/src/api/client.ts, the job's pop-up (mobile/src/ui/jobProgressPopup.ts, mobile/src/ui/jobProgress.ts, mobile/src/app/job/[id].tsx), or any screen that mounts the pop-up.

Relevant Files:
- mobile/src/ui/FeatureProgressPopupView.tsx (118 lines; render ~69-107)
- mobile/src/ui/featureProgressPopup.ts (featureLiveWindowLines ~46-59)
- Existing tests (do not edit): mobile/src/ui/featureProgressPopup.test.ts, mobile/src/ui/jobProgressPopup.test.ts. mobile/src/app-routing/featureProgressPopup.structure.test.ts may be edited ONLY as stated under Constraints. Look at existing mobile/src/app-routing/*.structure.test.ts for the source-reading style.

Files Allowed To Change:
- mobile/src/ui/FeatureProgressPopupView.tsx
- mobile/src/app-routing/featurePopupLiveOnly.structure.test.ts (new)
- mobile/src/app-routing/featureProgressPopup.structure.test.ts (only the commentary assertions, as stated under Constraints)
- .harness/evidence/M63za-T2-red.log, .harness/evidence/M63za-T2-worker.log

Constraints:
- Other tasks' finished, uncommitted changes are in this working tree on OTHER files (mobile/src/app/feature/[id].tsx, mobile/src/app/job/[id].tsx, mobile/src/app/jobs.tsx, mobile/src/ui/featureCards.ts, new step-keyword and feature-card test files, and edits to existing feature-card tests). Do not touch them, and ignore them in git status. mobile/src/app-routing/featureProgressPopup.structure.test.ts already holds another task's edit to the test "M63t-AC1: Features tab card state words > are plain text ... and the corner arrow toggles the jobs" - leave that test exactly as it is.
- AMENDED after attempt 1 (owner OK 2026-10-30 recorded in AC126 covers "the feature pop-up's commentary list"): in mobile/src/app-routing/featureProgressPopup.structure.test.ts, test "M63t-AC1: FeatureProgressPopup > polls while open and stops on close" pins the commentary list via the strings "featureCommentaryLines(", "getFeatureCommentary(" and testID="feature-progress-commentary". Remove ONLY those commentary assertions (or turn them into assertions that they are absent); keep every other assertion in that test (poller.start(), poller.stop(), the live call, etc.) unchanged. List the edit (file, test name, before/after) in your return. Any other existing-test failure: do NOT edit, return BLOCKED.
- New structure test (name tests "M63za-AC2: ..."), reading FeatureProgressPopupView.tsx source: no "feature-progress-commentary", no `commentary.map`, no borderTopWidth / look.divider; it still renders the Close button (testID feature-progress-close) and the ScrollView testID "feature-progress-live" mapping featureLiveWindowLines(live). Also assert the job's pop-up source mobile/src/ui/jobProgressPopup.ts is byte-identical to `git show a175dd3f:mobile/src/ui/jobProgressPopup.ts` (use Bun.spawnSync or child_process with cwd at the repo root) - so "a job's own pop-up is unchanged" is checked.
- Existing tests: only the one amended edit above. If any other existing test fails, do NOT edit it: stop and return BLOCKED naming the file, test name, failing assertion and why.
- Build it red, green, refactor: write the new test first, save the failing run to .harness/evidence/M63za-T2-red.log (`2>&1 | tee`), implement, tidy, save the green run to .harness/evidence/M63za-T2-worker.log.
- Run tests in the foreground only. Do not run the full mobile suite or typecheck.
- No new dependencies. Do not weaken tests. Do not touch server/ or shared/. Do not touch untracked reports/ and research_notes/. Do not git stash, commit, or push.

Tests (run from /Users/ryankenny/Projects/CodingHarnessv2/mobile):
bun test src/app-routing/featurePopupLiveOnly.structure.test.ts src/app-routing/featureProgressPopup.structure.test.ts src/ui/featureProgressPopup.test.ts src/ui/jobProgressPopup.test.ts

Return:
- Summary
- Files changed
- Existing-test edits (file, test name, before/after) - expected none
- Tests run (and red-run log path)
- Test result (pass/fail counts)
- Unresolved issues

Previous Attempt:
- Attempt 1 (Cheap, haiku): BLOCKED, correctly. The view change (commentary list, its state and fetch, and the divider removed; live polling unchanged; header comment updated; unused "line" style removed) and the new structure test featurePopupLiveOnly.structure.test.ts are already in the working tree and pass (11 pass). The existing test featureProgressPopup.structure.test.ts "polls while open and stops on close" fails on "featureCommentaryLines(" (and would on "getFeatureCommentary(" and testID="feature-progress-commentary"); the packet wrongly said no existing test would change. This attempt: check the view and new test are as described (fix only if not), make the one permitted edit, re-run the focused command, save the green run to .harness/evidence/M63za-T2-worker.log.
