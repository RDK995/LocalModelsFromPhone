# M64-T14 readiness (one owner-authorised restart, then read-only re-check) - 2026-10-29

HEAD at check: 023d4f9e (branch m64-feature-live-phone). Only GET requests besides the single launchctl kickstart. Token never printed (grep count 0 in every saved JSON/log). No commit, stash, push, checkout. Newest server/shared commit judged by `git log -- server shared`, not HEAD (HEAD 023d4f9e is a .harness-only commit, 2026-10-29T13:2x Z, epoch 1793282112).

## Pre-check
- `launchctl print gui/$(id -u)/com.harness.server | grep -E '^\s*(pid|runs|state) ='` -> `state = running`, `runs = 29`, `pid = 40011`. `ps -o lstart= -p 40011` -> `Wed 28 Oct 19:32:58 2026` (local clock is UTC).
- `git log -5 --format='%h %cI %s' -- server shared`: 7356682b 2026-10-29T10:18:36Z (M63r C1); f3f823bf 10:15:40Z; a4cc1365 10:09:37Z; c59b6344 10:01:36Z; 76824a63 09:54:24Z. Process started 2026-10-28T19:32:58Z, BEFORE the newest (7356682b): STALE.
- GET /v1/jobs -> jobs-T14-before.json: 60 jobs {approved 2, ready_for_sign_off 57, waiting_for_you 1}; only non-final: 94f7e227 waiting_for_you / waiting_for approval. GET /v1/features -> features-T14-before.json: 4327e359 paused (no pause_choices), afee12a6 waiting_for_plan_approval, 45b340bf waiting_for_plan_approval.
- Nothing running, queued, asking, planning or interrupted; nothing holds the queue. Restart allowed.

## Restart
- Command: `launchctl kickstart -k gui/$(id -u)/com.harness.server` ; exit status 0 ; time 2026-10-29T13:55:38Z. Run once only.
- Old pid 40011 (runs 29) -> new pid 45186 (runs 30), state running.
- Health: GET /v1/state -> 200 on the first check (the `sleep 5` was refused by a harness hook; the first curl, made a few seconds after the kickstart, already answered 200).

## Server
- `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` (model from ~/.phone-models/job-model.json) -> exit 0 (readiness-T14-server.exit = 0; log readiness-T14-server.log): OK launchd pid=45186; OK process-start Thu 29 Oct 13:55:38 2026 (epoch 1793282138); OK commit; OK started-after-head 1793282138 > 1793282112; OK server-reply 200; OK job-model-config; OK ollama-version 0.32.14; OK model-installed; `failures: 0`.
- `ps -o lstart= -p 45186` -> `Thu 29 Oct 13:55:38 2026`. Newest server/shared commit 7356682b 2026-10-29T10:18:36Z. Process start 13:55:38Z is AFTER it (and after HEAD).

## Routes
- GET /v1/features -> 200; /v1/jobs -> 200; /v1/projects -> 200.
- GET /v1/features/4327e359-279f-42b4-a746-cb91ac6dedb1/live -> 200: `{"feature_id":"4327e359-...","kind":"waiting","step":null,"thinking":"","words":"","waiting":"Waiting for you"}`
- GET .../commentary -> 200: `{"feature_id":"4327e359-...","lines":["The feature paused: The feature model's checks did not fit the expected form 3 times: job 3 has no feature check.","The feature checks were refused: job 3 has no feature check.","The feature model wrote the feature checks (try 3) and that worked.", ...`
- Saved jobs-T14-after.json, features-T14-after.json, feature-4327e359-T14.json.

## Jobs and features
- Jobs: `diff <(jq -S .jobs before) <(jq -S .jobs after)` -> identical (all 60: ids, states, waiting_for; per-state counts approved 2, ready_for_sign_off 57, waiting_for_you 1). None interrupted. 94f7e227 still waiting_for_you / approval.
- Features: afee12a6 and 45b340bf still waiting_for_plan_approval, unchanged. 4327e359 still `paused`, same pause_reason "The feature model's checks did not fit the expected form 3 times: job 3 has no feature check.".
- jq diff of features before/after: the only differences are on 4327e359: added `pause_choices` = ["try_again","carry_on","stop"], `pause_step` = "checks_fixup", `pause_suggested` = "try_again", and `updated_at` 2026-10-28T19:58:39.071Z -> 2026-10-29T13:55:38.233Z (the start-up write). pause_choices verbatim: `["try_again","carry_on","stop"]` (try again is the suggested one; carry on present).

## Bundle host
- `launchctl print gui/$(id -u)/com.harness.bundle-host | grep -E '^\s*(pid|runs) ='` -> `runs = 2`, `pid = 39863` (unchanged, NOT restarted).
- Last mobile/ commit: b037878b 2026-10-29T11:01:24Z.
- Manifest GET http://127.0.0.1:8081/ (expo-platform: ios) -> 200; bundle GET (curl --max-time 180) -> 200, 4191623 bytes (same as T13). Markers in the served bundle (bundle-check-T14.log): feature-progress-popup 1, feature-progress-close 1, feature-state-button 1, feature-card-state-button- 1, feature-plan-no-check- 1, feature-job-no-check- 1, "Check your answers" 2, feature-question-position 1, "Writing the missing checks failed" 1, "the tidy-up passed every check" 1 (all >= 1; T11 markers featureJobChecks 4, check_jobs 10, jobs-tab-bar 1, "Tap to hide its jobs" 1).

## Phone
- `/usr/local/bin/tailscale status | grep -i iphone-15-pro` -> `100.107.223.61  iphone-15-pro      ryandkenny1@  iOS    -` (online, not marked offline).

## FR114 kit
- `launchctl print gui/$(id -u)/com.harness.server | grep -c KEN_CODE_KITS_DIR` -> 0 (after the restart, too).
- `git ls-tree -r --name-only HEAD kits/typescript` -> .gitignore, README.md, biome.json, cucumber.json, features/steps/.gitkeep, kit-placeholder.test.ts, package.json, src/.gitkeep, tsconfig.json. No greet sample files.

## Ollama
- GET http://127.0.0.1:11434/api/ps -> qwen3.8:27b loaded (size 18251209767, context_length 32768). Recorded only.

## Step list check
Step list = .harness/milestones.md bullet "Phone steps for the owner, REWRITTEN 2026-10-29". Source at HEAD; paths relative to mobile/src; mobile/ unchanged since b037878b (T13 re-read at 557b178e covered it). Not edited milestones.md.
Step 0 (running server's data as the phone renders it): pause_step "checks_fixup", pause_choices [try_again, carry_on, stop], pause_reason as above.
- "Paused" card/state words: MATCH (ui/featureScreen.ts:25).
- Pop-up "Close" button: MATCH (ui/FeatureProgressPopupView.tsx:84).
- "Tap to show its <n> jobs": MATCH (ui/featureCards.ts:146). "Open feature ›": MATCH (app/jobs.tsx:390).
- Line "Paused: The feature model's checks did not fit the expected form 3 times: job 3 has no feature check.": MATCH (`Paused: ${pause_reason}` ui/featureScreen.ts:84; server reason text identical).
- Red line "Writing the missing checks failed:": MATCH, and the server now provides pause_step checks_fixup (ui/featureFinish.ts:68, :76) so it renders as `Writing the missing checks failed: The feature model's checks ... job 3 has no feature check.`.
- "Try again (suggested)": MATCH (ui/featureFinish.ts:48), shown because pause_choices has try_again. "Carry on without it": MATCH (:49), shown (carry_on present). "Skip this job"/"Re-plan the rest" (:50-51): exist but will NOT show for 4327e359 (server gave only try_again, carry_on, stop); step 0 does not claim them, step 7 says "whichever show".
- "Stop the feature": MATCH (app/feature/[id].tsx:519, confirm button :175). Server's `stop` is not a choice button; it is this separate button. "Stop this feature?": MATCH (ui/featureFinish.ts:84). "Stopped": MATCH (ui/featureScreen.ts:29). accessibilityLabel "Show progress": MATCH ([id].tsx:199).
- Step 1: "Projects" MATCH (ui/headerMenu.ts:23); "project-name" MATCH (app/projects.tsx:172); "TypeScript" option (ui/projectsScreen.ts:19, per T13; not re-grepped); "Create" MATCH (app/projects.tsx:216); tab bar "Features" | "Jobs" MATCH (ui/jobsTabs.ts:20-21).
- Step 2: "No features for <name> yet." MATCH (ui/jobsTabs.ts:40); "New feature" (app/jobs.tsx:459, per T13); "What feature do you want?" MATCH (app/jobs.tsx:474); "Ask for feature" MATCH (:490).
- Step 3: "Question n of N" MATCH (ui/jobQuestionFlow.ts:41); " (suggested)" ([id].tsx:237, per T13); "Or type your own answer" MATCH ([id].tsx:253); "Next" MATCH (:275); "Back" MATCH (:283); "Check your answers" MATCH (:290); "Tap to change" MATCH (:301); "Send" MATCH (:322); "That's enough, write the plan" MATCH (:331-333).
- Step 4: "The plan" MATCH ([id].tsx:341); "Checks:" MATCH (:360); "no check" MATCH (:356); "Feature checks" MATCH (:375); "What should change?" MATCH (:406); "Send back with this note" MATCH (:422); "Approve" MATCH (:386).
- Step 5: "Tap to hide its jobs" MATCH (ui/featureCards.ts:145); "<n> of <m> checks pass" MATCH (ui/featureCards.ts:128); arrows "▸"/"▾" (featureCards.ts:140, per T13).
- Step 6: "Check these scenarios" MATCH (app/job/[id].tsx:522); "Approve" MATCH (:571, :736); "Package request" MATCH (:589); "Allow"/"Refuse" MATCH (:599/:606, :643/:650); "Ready for sign-off" MATCH (:678); "Branch:" MATCH (:743); "Task 1: red, the new test fails as expected" MATCH (ui/jobProgress.ts:62); "green, the checks pass and the task is committed" MATCH (:64); "refactor, ..." kept/thrown away/nothing to tidy MATCH (:66-68); "Passes"/"Fails"/"Not yet runnable" MATCH (ui/featureFinish.ts:19-21).
- Step 8: "Feature done" MATCH ([id].tsx:494); "Feature branch:" MATCH (ui/featureFinish.ts:96); "Nothing was merged or pushed." MATCH (:97).
- No DIFFERS lines.

Verdict: READY
