# M64-T16 readiness (one owner-authorised restart, then read-only re-check) - 2026-10-30

HEAD at check: efa88005 (branch m64-feature-live-phone). Only GET requests besides the single launchctl kickstart. Token never printed (grep count 0 in every saved JSON/log). No commit, stash, push, checkout. Newest server/shared commit judged by `git log -- server shared`, not HEAD. Owner OK 2026-10-30, verbatim "Restart it once (Recommended)": ONE restart of com.harness.server only.

## Pre-check
- `launchctl print gui/$(id -u)/com.harness.server | grep -E '^\s*(pid|runs|state) ='` -> `state = running`, `runs = 30`, `pid = 45186`. `ps -o lstart= -p 45186` -> `Thu 29 Oct 13:55:38 2026` (local clock is GMT/UTC; this is the T14 restart).
- `git log -5 --format='%h %cI %s' -- server shared`: 21f59c1f 2026-10-29T23:01:15Z (M63w C1); 9a851c84 22:48:06Z; ea64f1d5 22:05:41Z (M63w T1); d55f491a 21:35:03Z (M63v T3); 4e03285b 21:20:04Z (M63v T2). Process started 2026-10-29T13:55:38Z, BEFORE the newest (21f59c1f): STALE.
- GET /v1/jobs -> jobs-T16-before.json: 60 jobs {approved 2, ready_for_sign_off 57, waiting_for_you 1}; queue_mode "start_at_once"; only non-final job: 94f7e227-ab7a-488d-8fb9-4987fed36d7c waiting_for_you (waiting for approval). GET /v1/features -> features-T16-before.json: a32f6a77 (test-frontend-4) paused/checks_fixup; 4327e359 (test-frontend-3) paused/checks_fixup; afee12a6 and 45b340bf waiting_for_plan_approval.
- Nothing running, queued, asking, planning, checking or interrupted; nothing holds the queue. Restart allowed. Token grep count 0 in both files.

## Restart
- Command: `launchctl kickstart -k gui/$(id -u)/com.harness.server` ; exit status 0 ; time 2026-10-30T06:42:44Z. Run once only.
- Old pid 45186 (runs 30) -> new pid 76503 (runs 31), state running.
- Health: GET /v1/state -> 200 on the first check (a `sleep 5` was refused by a harness hook; the first curl, made seconds after the kickstart, already answered 200).

## Server
- `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` (model from ~/.phone-models/job-model.json) -> exit 0 (readiness-T16-server.exit = 0; log readiness-T16-server.log): OK launchd pid=76503; OK process-start Fri 30 Oct 06:42:44 2026 (epoch 1793342564); OK commit; OK started-after-head 1793342564 > 1793342472; OK server-reply 200; OK job-model-config; OK ollama-version 0.32.14; OK model-installed; `failures: 0`.
- `ps -o lstart= -p 76503` -> `Fri 30 Oct 06:42:44 2026`. Newest server/shared commit 21f59c1f 2026-10-29T23:01:15Z. Process start 2026-10-30T06:42:44Z is AFTER it (judged by the server/shared commit time, not HEAD).

## Routes
- GET /v1/features -> 200; /v1/jobs -> 200; /v1/projects -> 200; /v1/features/a32f6a77-... -> 200.
- GET /v1/features/a32f6a77-652d-43e8-be72-eec27b24617f/live -> 200: `{"feature_id":"a32f6a77-...","kind":"waiting","step":null,"thinking":"","words":"","waiting":"Waiting for you"}`
- GET .../commentary -> 200: `{"feature_id":"a32f6a77-...","lines":["The feature paused: The checks fix-up (feature checks for jobs 1, 2, 3 and 4) did not fit the expected form 3 times: job 3 has no feature check.","The checks fix-up was refused: job 3 has no feature check.","The feature model wrote the feature checks (try 3) and that worked.", ...`
- Saved jobs-T16-after.json, features-T16-after.json, feature-a32f6a77-T16.json, feature-4327e359-T16.json (token grep count 0 each).

## Jobs and features
- Jobs: `diff <(jq -S .jobs before) <(jq -S .jobs after)` -> identical (all 60; approved 2, ready_for_sign_off 57, waiting_for_you 1). None interrupted. 94f7e227 still `waiting_for_you`, waiting_for `approval`. queue_mode still "start_at_once".
- Features: `diff <(jq -S . features-T16-before.json) <(jq -S . features-T16-after.json)` -> NO differences at all (not even updated_at; the restart wrote nothing, because the pause choices were already saved at T14). Differences list: none.
- a32f6a77 (test-frontend-4), verbatim: state `paused`; pause_step `checks_fixup`; pause_reason `The checks fix-up (feature checks for jobs 1, 2, 3 and 4) did not fit the expected form 3 times: job 3 has no feature check.`; pause_choices `["try_again","carry_on","stop"]`; pause_suggested `try_again`; updated_at 2026-10-29T18:24:59.467Z. NOT started running by the restart.
- 4327e359 (test-frontend-3), verbatim: state `paused` (the owner has NOT stopped it); pause_step `checks_fixup`; pause_reason `The feature model's checks did not fit the expected form 3 times: job 3 has no feature check.`; pause_choices `["try_again","carry_on","stop"]`; pause_suggested `try_again`.
- 45b340bf and afee12a6: waiting_for_plan_approval, unchanged.

## Try-again facts (read-only, code + record; not run)
- Field the M63u code reads for the saved job list: `job_list` (type server/src/jobs/featureStore.ts:108-117, with `checks` and `feature_title`); read at server/src/jobs/featurePlan.ts:589-591 (resume of the checks call) and 602, 695, 716. a32f6a77's saved record has NO `job_list` (jq `.job_list` -> null; record keys: checks_fixup, checks_proposals, created_at, description, id, language, model_calls, pause_*, project, question_rounds, questions, questions_ended, state, title, updated_at). 
- But it HAS `checks_fixup` (featureStore.ts:103), which carries the job list the fix-up needs: `checks_fixup.jobs` = 4 jobs: "Scaffold the Vite + Tailwind entry point", "Add the Welcome form page", "Add the Message Received page", "Wire React Router between the two pages"; `kept` = 0 checks; `missing` = [1,2,3,4].
- Code path on "Try again (suggested)" at pause_step checks_fixup: phone sendTryAgain (mobile/src/ui/featureFinish.ts:101-106, button in mobile/src/app/feature/[id].tsx:~460) -> POST /v1/features/{id}/try-again (server/src/http/featureRoutes.ts:535) -> `case "checks_fixup"` (:547) -> `fixUpOf(feature)` (:549, defined :158-163; returns the stored `checks_fixup` at :159, so no rebuild needed) -> missing.length is 4, not 0 (:551) -> state set to `planning` with pause cleared (:555, CLEAR_PAUSE :42) -> `startPlan` (:556; defined :148-151) -> `runFeaturePlan` (featurePlan.ts, entry guard `if (feature.checks_fixup) return runFeatureChecksFixUp` at :572) -> `runFeatureChecksFixUp` (:478): reads `fix = feature.checks_fixup` (:483-485), `asked = current.missing` (:493), builds the prompt from `current.jobs`, `current.kept`, `asked` via buildFeatureChecksFixUpPrompt (:495; defined :336), then up to 3 attempts of the fresh writer.
- So it will ask the model for checks for all 4 jobs with the new fresh writer (FR119), using the 4 jobs in `checks_fixup.jobs`; it does NOT need `job_list`. Because the record has no `job_list`, the save step keeps `job_list` unset (featurePlan.ts:535-537 passes `fresh.job_list` through) and keeps valid checks in `checks_fixup.kept`/`missing` instead (:545); a complete answer then moves the feature to waiting_for_plan_approval (:526). No plan call is made.

## Bundle host
- `launchctl print gui/$(id -u)/com.harness.bundle-host | grep -E '^\s*(pid|runs) ='` -> `runs = 2`, `pid = 39863` (unchanged, NOT restarted).
- Last mobile/ commit: b037878b 2026-10-29T11:01:24Z (no mobile/ commit since; M63u-M63w are server only).
- Manifest GET http://127.0.0.1:8081/ (expo-platform: ios) -> 200; bundle GET (curl --max-time 180) -> 200, 4191623 bytes (same as T14). All 14 markers >= 1 (bundle-check-T16.log): feature-progress-popup 1, feature-progress-close 1, feature-state-button 1, feature-card-state-button- 1, feature-plan-no-check- 1, feature-job-no-check- 1, "Check your answers" 2, feature-question-position 1, "Writing the missing checks failed" 1, "the tidy-up passed every check" 1, featureJobChecks 4, check_jobs 10, jobs-tab-bar 1, "Tap to hide its jobs" 1.

## Phone
- `/usr/local/bin/tailscale status | grep -i iphone-15-pro` -> `100.107.223.61  iphone-15-pro      ryandkenny1@  iOS    -` (online, not marked offline).

## FR114 kit
- `launchctl print gui/$(id -u)/com.harness.server | grep -c KEN_CODE_KITS_DIR` -> 0 (before and after the restart).
- `git ls-tree -r --name-only HEAD kits/typescript`: .gitignore, README.md, biome.json, cucumber.json, features/steps/.gitkeep, kit-placeholder.test.ts, package.json, src/.gitkeep, tsconfig.json; grep -ic greet -> 0. No greet sample files.

## Ollama
- GET http://127.0.0.1:11434/api/ps -> loaded models: ["qwen3.8:27b"] (record only).

## test-frontend-4 sample code
- Folder (GET /v1/projects): /Users/ryankenny/Projects/ken-code/test-frontend-4 (typescript, ready).
- `git log --oneline -5` -> `be1982d Initial commit from the TypeScript starter kit`. `git branch -a` -> `* main` only (no ken-code/feature-* branch). `git status --porcelain` -> empty. `git ls-files` -> .gitignore, README.md, biome.json, bun.lock, cucumber.json, features/steps/.gitkeep, kit-placeholder.test.ts, package.json, src/.gitkeep, tsconfig.json. `ls -la src` -> only an empty `.gitkeep`.
- No greeting/sample code; only kit placeholders. Sample code: NONE

## Step list check
Source: .harness/milestones.md bullet "Phone steps for the owner, REWRITTEN 2026-10-29 after M63m-M63t" (read, not edited). Paths under /Users/ryankenny/Projects/CodingHarnessv2/mobile/src.
Step 0:
- "Projects" (☰ drawer title): MATCH app/_layout.tsx:89.
- Tap "test-frontend-3" row -> Jobs screen for that project: MATCH app/projects.tsx:138, ui/projectJobsRoute.ts:10-12.
- "Features" tab (opened first): MATCH ui/jobsTabs.ts:16,20.
- Card state word "Paused" (tappable): MATCH ui/featureScreen.ts:25 via ui/featureCards.ts:126; tap target app/jobs.tsx:331 (testID feature-card-state-button-<id>).
- "Close": MATCH ui/FeatureProgressPopupView.tsx:84.
- "Tap to show its <n> jobs": MATCH ui/featureCards.ts:146 (singular "Tap to show its 1 job").
- "Open feature ›": MATCH app/jobs.tsx:390, ui/featureCards.ts:199.
- "Paused": MATCH ui/featureScreen.ts:25, shown app/feature/[id].tsx:200-204.
- "Paused: The feature model's checks did not fit the expected form 3 times: job 3 has no feature check.": MATCH ui/featureScreen.ts:84 with 4327e359's pause_reason verbatim (above).
- red line "Writing the missing checks failed:": MATCH ui/featureFinish.ts:68,76; shown app/feature/[id].tsx (red, testID feature-pause-step) .
- "Try again (suggested)", "Carry on without it": MATCH ui/featureFinish.ts:48-49. "Stop the feature" button: MATCH app/feature/[id].tsx:519.
- "Stop this feature?": MATCH ui/featureFinish.ts:84 (alert button "Stop the feature" app/feature/[id].tsx:175). State line "Stopped": MATCH ui/featureScreen.ts:29. Buttons go after stop: canStopFeature false (featureFinish.ts:80-82) and pauseChoicesView needs state paused (:56).
Steps 1-3 are not used in this run (the new project is already made; the list says to go to test-frontend-4).
Step 4: "The plan": MATCH app/feature/[id].tsx:341. "Checks:" MATCH :360 (and :549). "no check": MATCH :356 (and :545). "What should change": MATCH :406. "Send back with this note": MATCH :422. "Approve": MATCH :386.
Step 5: "▸"/"▾": MATCH ui/featureCards.ts cardArrow (~:137-139). "<n> of <m> checks pass": MATCH ui/featureCards.ts:128. "Tap to show its <n> jobs": MATCH :146. "Tap to hide its jobs": MATCH :145. "<n>. <title> <state> ›" job rows and JOB_ROW_CHEVRON "›": MATCH ui/featureCards.ts (JOB_ROW_CHEVRON ~:156). "Open feature ›": MATCH :199 / app/jobs.tsx:390.
Step 6: "Check these scenarios": MATCH app/job/[id].tsx:522. "Approve": MATCH client.ts / job screen. "Package request": MATCH app/job/[id].tsx:589. "Allow": MATCH :599,:643. "Refuse": MATCH :606,:650. "Ready for sign-off": MATCH app/job/[id].tsx:678. "Branch: ...": MATCH app/job/[id].tsx:743. "Job <n>: <title> — <state>": MATCH ui/featurePlan.ts:64. Check result words "Passes", "Fails", "Not yet runnable": MATCH ui/featureFinish.ts:19-21 (" — detail" suffix :34). "Task 1: red, the new test fails as expected" etc.: sentences in ui/jobProgress.ts:57-70 (as the list's OPEN POINT states; not re-read word for word beyond that range here).
Step 7: "Try again (suggested)", "Carry on without it", "Skip this job", "Re-plan the rest": MATCH ui/featureFinish.ts:48-51. "Stop the feature": MATCH app/feature/[id].tsx:519.
Step 8: "Feature done": MATCH app/feature/[id].tsx:494. "Feature branch: ken-code/feature-<id>": MATCH ui/featureFinish.ts:96. "Nothing was merged or pushed.": MATCH :97.
Step 9: "Jobs" tab: MATCH ui/jobsTabs.ts:21.
DIFFERS: none found.
Not applicable to this run (steps 1-3 are skipped): "Ask for feature" (app/jobs.tsx:490), "What feature do you want?" (:474), "New feature" (:459), "No features for <name> yet." (ui/jobsTabs.ts:40), "Question <n> of <N>" (ui/featureScreen.ts-area / feature/[id].tsx), "Check your answers" (app/feature/[id].tsx:290), "Tap to change" (:301), "Next" (:275), "Back" (:283,:314), "Send" (:321), "Or type your own answer" (:253), "That's enough, write the plan" (:332).

New labels for this run (as the running server returns a32f6a77):
(i) Reaching the card: ☰ "Projects" (app/_layout.tsx:89) -> tap row "test-frontend-4" (app/projects.tsx:138 router.push(jobsRouteForProject(name)), ui/projectJobsRoute.ts:10-12) -> Jobs screen filtered to that project, opens on "Features" (ui/jobsTabs.ts:16). Card from toFeatureCards (ui/featureCards.ts, called app/jobs.tsx:234); its state words are featureStateLabel -> "Paused" for a32f6a77 (ui/featureScreen.ts:25; featureCards.ts:126), tappable (app/jobs.tsx:331); hint "Tap to show its 0 jobs" (cardHint ui/featureCards.ts:146; plannedJobs ui/featureCards.ts:60-63 gives no rows because a32f6a77 has no approved plan, so the card has no job bar and no job rows; opening it shows only "Open feature ›"). Button "Open feature ›" (app/jobs.tsx:390) -> router.push(`/feature/${card.id}`).
(ii) Feature screen for a32f6a77: state line "Paused" (featureScreen.ts:25; app/feature/[id].tsx:200-204, tappable, opens the pop-up). Notice line: "Paused: The checks fix-up (feature checks for jobs 1, 2, 3 and 4) did not fit the expected form 3 times: job 3 has no feature check." (featureNotice, ui/featureScreen.ts:83-85, from its pause_reason). Red error line (testID feature-pause-step, color look.danger; app/feature/[id].tsx ~:441-445): "Writing the missing checks failed: The checks fix-up (feature checks for jobs 1, 2, 3 and 4) did not fit the expected form 3 times: job 3 has no feature check." (ui/featureFinish.ts:68,76). Buttons from pause_choices ["try_again","carry_on","stop"] via pauseChoicesView (ui/featureFinish.ts:55-59; "stop" is not in PAUSE_ORDER, so no button for it): "Try again (suggested)" (:48) and "Carry on without it" (:49); then the separate "Stop the feature" button (app/feature/[id].tsx:513-519). No "Skip this job" or "Re-plan the rest".
NOTE: the "Paused:" line and the red line differ from step 0's text for a32f6a77 only in the reason: it reads "The checks fix-up (feature checks for jobs 1, 2, 3 and 4) did not fit..." (a32f6a77), not "The feature model's checks did not fit..." (4327e359, which is what step 0 quotes). Step 0 is for 4327e359, so it is MATCH.
(iii) Right after "Try again (suggested)": server sets state "planning" and clears the pause (featureRoutes.ts:555), so the screen shows the state line "Planning" (ui/featureScreen.ts:19); the "Paused: ..." notice goes (featureNotice returns null unless paused or waiting_for_mac, :82-88), the red line goes (pauseStepText null unless paused, featureFinish.ts:73) and the Try again / Carry on buttons go (pauseChoicesView needs state paused, :56); "Stop the feature" stays (canStopFeature, :80). Tapping "Planning" opens the pop-up. When the checks are all written the state reads "Waiting for plan approval" (featureScreen.ts:21) and "The plan" shows (app/feature/[id].tsx:341).

Verdict: READY
