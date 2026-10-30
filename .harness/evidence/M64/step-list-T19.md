# Owner phone step list (M64-T19, replaces the "REWRITTEN 2026-10-30 after M63u-M63w" list)

Follows amended AC105 and M64-AC2 (preparation). Every quoted label was re-read from mobile/ source at HEAD (see "Label sources" at the end). Screen states below are derived from the T18 captures in .harness/evidence/M64/ (feature-a32f6a77-T18.json, features-T18.json, job-86c0f29e-T18.json) and assume the server has been restarted once to run HEAD's code before the session. Nothing was run on a device.

Expo Go, app from ryans-mac-studio.tailc3648a.ts.net:8081. Screenshot each numbered step into .harness/evidence/M64/owner-session-NEXT/ (replace NEXT with the session date). Mockup: https://claude.ai/artifact/VNVWA31yN9PrKU6yFnncSU artboard D-Tabs. Features 45b340bf (test-frontend) and afee12a6 (test-frontend-2) are not used and not touched.

How the phone works now (so the steps make sense):
- On the "Features" tab, ONE TAP anywhere on a feature card opens that feature's screen. There is no "Open feature ›" button on the card and no "Tap to show/hide its jobs" line.
- Each card has a small boxed arrow in its top-right corner ("▸" closed, "▾" open, in a rounded box with a teal border). Tapping ONLY the arrow shows or hides the card's job rows and does NOT open the feature. The job rows are "<n>. <title> <state> ›"; tap a row to open that job. A job that is not started yet shows "Not started"; tapping its row shows its request and a "Builds on: ..." line instead of opening a job.
- The card's state words are plain text now. They are NOT a button. The progress pop-up opens from the feature screen: tap the state line (for example "Paused", "Planning", "Running, job 1 of 4").
- The feature pop-up shows ONLY its live part, no commentary list: while the model is writing a reply, "Thinking: ..." and "Answer: ..." lines; while a job runs, that job's live words; otherwise one plain-words line (for example "Getting the next step ready", "Job 1 is starting", "Job 1 is running", "Waiting for you", "Waiting for the Mac"). Its only button is "Close".
- On every screen with a text box, the box and what you type must stay above the keyboard.

0. STUCK FEATURE test-frontend-3 (OPTIONAL; features-T18.json shows feature 4327e359 is still "paused" at its checks fix-up, so this is NOT done yet; skip it if you did it already). Tap the menu icon > "Projects" > "test-frontend-3". The "Features" tab opens first. The card for 4327e359 shows "Paused". Do NOT look for a pop-up on the card. ONE TAP the card: the feature screen opens. CHECK the screen shows: state line "Paused"; the grey line "Paused: The feature model's checks did not fit the expected form 3 times: job 3 has no feature check."; a red line "Writing the missing checks failed: The feature model's checks did not fit the expected form 3 times: job 3 has no feature check."; under it a text box with the grey hint "What should change?"; then buttons "Try again (suggested)" and "Carry on without it"; then "Stop the feature". There is no "Skip this job" or "Re-plan the rest" here (the record offers only try again, carry on, stop). Tap the state line "Paused": the pop-up opens full-screen with a "Close" button and ONE live part only (no list of past events; probably the line "Waiting for you"). Screenshot, tap "Close". CHECK on first typing: tap the "What should change?" box and type a few words (optional); the box and the text stay above the keyboard (see step 5). Then tap "Stop the feature" > in the "Stop this feature?" box tap "Stop the feature": the state line reads "Stopped" and the buttons go. Screenshot. If the choices, the note box or the pop-up are missing, stop here and tell the harness.

1. TRY AGAIN ON THE PAUSED FEATURE a32f6a77 (test-frontend-4). Menu > "Projects" > "test-frontend-4" (opens on "Features"). Its card shows the title "Two-page form screen with React, Tailwind, and React Router", the request in grey, a job bar, the state word "Paused" on the left; no red "waiting for you" line is expected. Tap the card ONCE (anywhere except the arrow): the feature screen opens. Screenshot.
   CHECK the feature screen shows, from the captured record:
   - state line "Paused";
   - grey line "Paused: Job 1 (Scaffold the Vite + Tailwind entry point) is stuck: The model gave no usable scenario proposal in 3 attempts.";
   - red line "A job did not finish: Job 1 (Scaffold the Vite + Tailwind entry point) is stuck: The model gave no usable scenario proposal in 3 attempts.";
   - below it a text box with the grey hint "What should change?" (this is the optional try-again note box) and, under the box, the buttons "Try again (suggested)" and "Re-plan the rest", then "Stop the feature". NOT shown for this pause: "Carry on without it" and "Skip this job" (job 2 builds on job 1, so skip is not offered; carry on is only for the checks fix-up). If either appears, stop and tell the harness.
   - a "Jobs" section with "job 1 of 4" and one row "Job 1: Scaffold the Vite + Tailwind entry point — Stuck". (The card's arrow: "▸"; tapping only the arrow opens "1. Scaffold the Vite + Tailwind entry point Stuck ›", "2. Add the Welcome form page Not started ›", "3. Add the Message Received page Not started ›", "4. Wire React Router between the two pages Not started ›". Screenshot the card with the arrow open once, then close it with the arrow.)
   Typing a note is OPTIONAL. If you want, tap the "What should change?" box and type a short note. The note goes with try again to the retried step only (the new job 1 and its rewrite). Then tap "Try again (suggested)".
   WHAT TRY AGAIN DOES (server code at HEAD): POST /v1/features/{id}/try-again (server/src/http/featureRoutes.ts:543). This feature is paused at pause_step "job" with a paused job, so the route takes the job branch (featureRoutes.ts:558-562) and calls retryFeatureJob (server/src/jobs/featureJobs.ts:302). That sets the feature to state "running", current job 1, progress "job 1 of 4", clears the pause (featureJobs.ts:307), and calls makeJobOf (featureJobs.ts:257): with the server's start-up options at HEAD (server/src/index.ts:147-150 sets featureQuestions, featurePlanning, featureJobs and featureRewrite all true, so featureModel and jobService exist and rewriteJobs at server/src/http/featureRoutes.ts:101 is on) the feature model rewrites job 1's request (with your note, if any) and then a NEW job is created for plan job 1 (startFeatureJob, featureJobs.ts:70; the new job is appended as a second entry for index 1, featureJobs.ts:99). The old stuck job 86c0f29e is NOT remade, reused or deleted: it stays as "Job 1: ... — Stuck". The 4-job plan is already approved (plan_approved_at 2026-10-30T07:11:09Z), so there is no plan-approval step and no question rounds.
   WHAT YOU SHOULD SEE NEXT: the state line changes to "Running, job 1 of 4"; the "Paused: ..." line, the red line, the note box and the choice buttons go ("Stop the feature" stays). Possibly the grey line "Waiting for the Mac: a job is running." for a while. The "Jobs" section shows two rows: "Job 1: Scaffold the Vite + Tailwind entry point — Stuck" (old) and "Job 1: Scaffold the Vite + Tailwind entry point — In progress" (new). Tap the state line "Running, job 1 of 4" and screenshot the pop-up once (live part only; "Close" to leave). If it pauses again straight away, screenshot and tell the harness; do not keep pressing "Try again (suggested)".

2. JOB CHECK (do this for EACH job in turn; the new job 1 first). Reach a job by tapping its "Job <n>: <title> — <state>" row on the feature screen, or by opening the card's arrow and tapping its row ("<n>. <title> <state> ›"). Answer any questions. When the job reaches "Waiting for you" with "Check these scenarios":
   - CHECK its scenario proposal already holds that job's approved checks, each marked "new": a heading "Scenario: <check name> — new" and every step line ending in "  new". Job 1's check is "Scaffolded project boots and renders a blank page"; job 2's are "Welcome form shows header, placeholder, and disabled submit" and "Submit button enables after typing"; job 3's is "Message page displays header, submitted text, and Back button"; job 4's is "Submit navigates to message page and URL updates" (plan.checks in feature-a32f6a77-T18.json; the check_jobs list is 1,2,2,3,4). If a job's approved check is missing or reworded, screenshot and tell the harness before tapping "Approve". Steps with / ( ) { } \ in them should now be quoted and kept, not refused.
   - CHECK the words Given / When / Then / And show in colour (theme colours, not plain black/white).
   - Then tap "Approve" (box above it: "What should change?" with "Reject" below, only if you want to send it back).
   - CHECK the job screen shows only the buttons the Mac would accept (for a running job: "Stop"; for a stuck or ready job: "Send back", "Throw away", "Files changed" where offered). If you tap something and an action fails, the red line shows the Mac's own reason; screenshot it.
   - STUCK FEATURE JOB: if a NEW job shows "Stuck", with the line "This job belongs to its feature and got stuck before its work started. Open the feature to try again.", the button "Open feature" and the red "Delete job" button, STOP and tell the harness. Do NOT tap "Delete job". The OLD stuck job 86c0f29e DOES show this same line, the "Open feature" button and the red "Delete job" button when you open it from the feature screen's old "Job 1: Scaffold the Vite + Tailwind entry point — Stuck" row: since the restart the Mac reports it with work_started false and actions {"send_back":false,"throw_away":false,"delete":true,"stop":false,"resume":false} (job-86c0f29e-T20.json), so stuckFeatureJobLink (jobsScreen.ts:463-467) returns the line and canDelete (jobDelete.ts:18-19) is true; it shows no "Send back", "Throw away", "Stop" or "Resume". That is expected for the old job: screenshot it once, do not delete, and do not stop the session for it.
   - RED / GREEN / REFACTOR: while the job is running or clarifying, its state line is a button (tap "Running" or "Clarifying"; it is plain text in other states). The job pop-up has "Close" and a list of lines like "Task 1: red, the new test fails as expected", "Task 1: green, the checks pass and the task is committed", "Task 1: refactor, the tidy-up passed every check and was kept" (other refactor outcomes: "Task 1: refactor, nothing to tidy"; "Task 1: refactor, the tidy-up failed a check and was thrown away; the green commit stands"). A failed red or green reads "Task 1: red, sent back - <detail>" (or "green"). Screenshot the pop-up for each job while it runs, then "Close". The job pop-up still shows its commentary list; only the FEATURE pop-up lost it.
   - A "Package request" shows "Allow" and "Refuse" buttons; a "Library step replacement" shows "Allow" and "Refuse" too. Choose and screenshot.
   - At "Ready for sign-off" tap "Approve" (the "Branch: ..." line shows afterwards).
   Back on the feature screen each row "Job <n>: <title> — <state>" has its "Checks:" (or "no check") under it; once checks run each reads "<check name>: Passes", "Fails" or "Not yet runnable". Screenshot after each job. Use the feature pop-up (tap the feature screen's state line) once while a job runs: it shows that job's live words, or a plain line such as "Job 1 is running" - no commentary list.

3. FIRST TYPING CHECK (once, the first time you type in any box this session, for example the "What should change?" box in step 0 or 1, or a question answer): the box and the text you type stay above the keyboard; a growing multi-line box scrolls up with each new line. If the box or the text is hidden by the keyboard, screenshot and stop here and tell the harness.

4. CARD CHECK against the D-Tabs mockup. On "Features" the closed card shows: title, the boxed arrow "▸" in the top-right corner, the request in grey up to two lines, a job bar, the state words on the left (plain text) and "<n> of <m> checks pass" on the right once a check has run; if a job is waiting for you, the red line "Job <n> of 4: waiting for you". Tap ONLY the arrow: the box shows "▾" and the job rows "<n>. <title> <state> ›" appear in a box, and the feature screen does NOT open. Tap the arrow again to hide them. Then tap the card body once: the feature screen opens. Screenshot closed and open. There must be no "Open feature ›" line and no "Tap to show its <n> jobs"/"Tap to hide its jobs" line. If the card, the arrow or the one-tap open does not match the mockup, stop here and tell the harness.

5. If the feature pauses again: the grey "Paused: ..." line and the red line (for example "A job did not finish: ...", "Making a job failed: ...", "Bringing the branch up to date failed: ...") name the step that failed; the buttons shown are only those the Mac offers, from "Try again (suggested)", "Carry on without it", "Skip this job", "Re-plan the rest", with the optional "What should change?" box above them when "Try again (suggested)" is offered. Screenshot the choice. Type a note only if you want the retried step to change; it goes to that retried step only. Do not tap "Stop the feature" unless you mean to end the run.

6. DONE: when the feature screen shows "Feature done", screenshot the job rows with their checks, the line "Feature branch: ken-code/feature-a32f6a77-652d-43e8-be72-eec27b24617f" (the branch recorded on the feature; the line reads "Feature branch: unknown" only if none is recorded) and "Nothing was merged or pushed." If no feature checks ran it reads "No feature checks were run".

7. Optional: tap the "Jobs" tab and screenshot that the feature's jobs are not listed there (only jobs not made by a feature).

8. If the feature cannot reach done, stop and tell the harness; a failed step is recorded and brought back to you, not repeated.

After the session the next phase files the feature record (GET /v1/features/a32f6a77-652d-43e8-be72-eec27b24617f) and runs the read-only branch check in test-frontend-4 (M64-AC3), then REVIEW.

## Try-again code facts (a32f6a77 / job 86c0f29e)

- Capture: feature-a32f6a77-T18.json: state "paused", pause_step "job", pause_choices [try_again, replan, stop], pause_suggested try_again, paused_job {index 1, job_id 86c0f29e, outcome stuck}, plan_approved_at 2026-10-30T07:11:09Z, one jobs entry (86c0f29e, outcome stuck). Job 86c0f29e (job-86c0f29e-T18.json): state "stuck", stuck.reason "The model gave no usable scenario proposal in 3 attempts.", no work space (worktree null), no actions served (captured before the restart). After the T20 restart (2026-10-30T14:33Z, server at HEAD), job-86c0f29e-T20.json: state "stuck", work_started false, actions {"send_back":false,"throw_away":false,"delete":true,"stop":false,"resume":false}; so its job screen shows STUCK_FEATURE_LINE, "Open feature" and "Delete job" (jobsScreen.ts:463-467; job/[id].tsx:768-779, 858-865). feature-a32f6a77-T20.json still holds the same pause (pause_step "job", same pause_reason, pause_choices [try_again, replan, stop]).
- Route: server/src/http/featureRoutes.ts:543 (path), 556-563 (job branch: `job = feature?.pause_step === "job"`, calls retryFeatureJob, records the decision with the note).
- retryFeatureJob: server/src/jobs/featureJobs.ts:302-310 (state update :307); pausedFor check featureJobs.ts:281-296; makeJobOf featureJobs.ts:257; startFeatureJob (new job appended, old kept): featureJobs.ts:70-114 (append at 99).
- Result for job 86c0f29e: NOT reused, NOT deleted, NOT remade in place; a new job is made for plan job 1 (rewritten request, plus note if given). 86c0f29e stays in the feature's jobs as outcome "stuck".
- Why no skip: pauseChoices at featureJobs.ts:22-25 drops "skip" when a later job builds on job 1; the phone then offers only "Try again (suggested)", "Re-plan the rest" (featureFinish.ts:47-52) plus the separate "Stop the feature" (feature screen canStopFeature, app/feature/[id].tsx:565).

## Labels that changed from the old list (old -> new)

- Card: "Tap to show its <n> jobs" / "Tap to hide its jobs" -> removed; the boxed arrow (jobs.tsx:300-310, featureCards.ts:139-140, 214-225) shows/hides the job rows (screen-reader labels "Show jobs"/"Hide jobs", jobs.tsx:305).
- Card: "Open the card, tap 'Open feature ›'" -> removed; one tap on the card opens the feature (jobs.tsx:291). Only a screen-reader label "Open feature" remains on the card (jobs.tsx:293), not a visible button. The visible "Open feature" button now exists only on a stuck feature JOB screen (job/[id].tsx:779).
- Card: tap the word "Paused" on the card for the pop-up -> removed (state words on the card are plain text, jobs.tsx:331-332); the pop-up opens from the feature screen state line (feature/[id].tsx:218-226).
- Feature pop-up: "feature's commentary and what the model is writing now" -> live part only (featureProgressPopup.ts:44-58; FeatureProgressPopupView.tsx:78-84); "Close" unchanged (FeatureProgressPopupView.tsx:75).
- Paused feature: no note box -> optional note box with hint "What should change?" above the choice buttons (feature/[id].tsx:481-491; featureFinish.ts:102).
- a32f6a77 paused line: "The checks fix-up (feature checks for jobs 1, 2, 3 and 4) did not fit..." / "Writing the missing checks failed:" -> "Paused: Job 1 (Scaffold the Vite + Tailwind entry point) is stuck: The model gave no usable scenario proposal in 3 attempts." / "A job did not finish:" (featureScreen.ts:84, featureFinish.ts:67).
- a32f6a77 choices: "Try again (suggested)", "Carry on without it", "Stop the feature" -> "Try again (suggested)", "Re-plan the rest", "Stop the feature" (featureFinish.ts:48-52).
- After try again: "Planning" + plan approval -> "Running, job 1 of 4" and a new job (featureScreen.ts:23); no plan-approval step.
- Scenario proposal: now holds the job's approved checks labelled "new": "Scenario: <name> — new" and "  new" on each new step (jobsScreen.ts:236, 232; job/[id].tsx:545).
- Job screen: stuck-before-start feature job shows STUCK_FEATURE_LINE, "Open feature" and "Delete job" (jobsScreen.ts:459-468; job/[id].tsx:779, 865).
- Per-job pop-up lines "Task 1: red/green/refactor" unchanged (jobProgress.ts:62-66).

## Label sources

| Label | File:line |
|---|---|
| "Features" (tab) | mobile/src/ui/jobsTabs.ts:20 |
| "Jobs" (tab) | mobile/src/ui/jobsTabs.ts:21 |
| "Projects" (menu) | mobile/src/ui/headerMenu.ts:23 |
| Card one-tap opens feature | mobile/src/app/jobs.tsx:291 |
| "Open feature" (screen-reader label on the card, not visible) | mobile/src/app/jobs.tsx:293 |
| "Show jobs" / "Hide jobs" (screen-reader labels on the arrow) | mobile/src/app/jobs.tsx:305 |
| "▸" / "▾" (boxed arrow text) | mobile/src/ui/featureCards.ts:139-140; drawn jobs.tsx:309 |
| Arrow box (rounded border, teal/accent colour, tap area) | mobile/src/ui/featureCards.ts:214-225 (arrowBoxStyle; borderRadius 8 line 219, borderColor accent line 220); applied mobile/src/app/jobs.tsx:301 |
| Arrow tap toggles job rows only | mobile/src/app/jobs.tsx:303 |
| "<n>. <title> <state> ›" job row | mobile/src/app/jobs.tsx:363-366; "›" featureCards.ts:147 |
| "Not started" / "Builds on: nothing" / "Builds on: Job <n>" | mobile/src/ui/featureCards.ts:84, 75 |
| "Stuck" (job row/outcome word) | mobile/src/ui/featureCards.ts:53 |
| "<n> of <m> checks pass" | mobile/src/ui/featureCards.ts:128 |
| "Job <n> of <m>: waiting for you" | mobile/src/ui/featureCards.ts:119 |
| "Paused" | mobile/src/ui/featureScreen.ts:25 |
| "Planning" | mobile/src/ui/featureScreen.ts:19 |
| "Running, job 1 of 4" (`Running, ${progress}`) | mobile/src/ui/featureScreen.ts:23 |
| "Waiting for you" (feature state) | mobile/src/ui/featureScreen.ts:17 |
| "Stopped" | mobile/src/ui/featureScreen.ts:29 |
| "Done" | mobile/src/ui/featureScreen.ts:27 |
| "Paused: <reason>" | mobile/src/ui/featureScreen.ts:84 |
| "Waiting for the Mac: a job is running." | mobile/src/ui/featureScreen.ts:86 |
| Feature state line as the pop-up button ("Show progress") | mobile/src/app/feature/[id].tsx:218-226 |
| Grey "Paused: ..." line | mobile/src/ui/featureScreen.ts:84 (`Paused: ${f.pause_reason}`), reached via mobile/src/app/feature/[id].tsx:154 (featureNotice) |
| Red pause line | mobile/src/ui/featureFinish.ts:72-76 (pauseStepText; PAUSE_STEP_WORDS :61-69), called at mobile/src/app/feature/[id].tsx:180 |
| "A job did not finish" | mobile/src/ui/featureFinish.ts:67 |
| "Writing the missing checks failed" | mobile/src/ui/featureFinish.ts:68 |
| "Making a job failed" | mobile/src/ui/featureFinish.ts:66 |
| "Bringing the branch up to date failed" | mobile/src/ui/featureFinish.ts:65 |
| "Task 1: red, sent back - <detail>" / "Task 1: green, sent back - <detail>" | mobile/src/ui/jobProgress.ts:58-61 (sentBack) |
| "Running" (job state word, button while running) | mobile/src/ui/jobsScreen.ts:26 |
| "Clarifying" (job state word, button while clarifying) | mobile/src/ui/jobsScreen.ts:23 |
| "What should change?" (try-again note box, hint) | mobile/src/ui/featureFinish.ts:102; box mobile/src/app/feature/[id].tsx:486 |
| "Try again (suggested)" | mobile/src/ui/featureFinish.ts:48; rendered feature/[id].tsx:537 |
| "Carry on without it" | mobile/src/ui/featureFinish.ts:49 |
| "Skip this job" | mobile/src/ui/featureFinish.ts:50 |
| "Re-plan the rest" | mobile/src/ui/featureFinish.ts:51 |
| "Stop the feature" (button) | mobile/src/app/feature/[id].tsx:571 |
| "Stop this feature?" / confirm "Stop the feature" | mobile/src/ui/featureFinish.ts:84; mobile/src/app/feature/[id].tsx:186 |
| "Jobs" heading (feature screen) | mobile/src/app/feature/[id].tsx:577 |
| "job 1 of 4" (feature progress line under "Jobs") | rendered mobile/src/app/feature/[id].tsx:580 ({feature.progress}); built server/src/jobs/featureJobs.ts:111 (startFeatureJob) and :307 (retryFeatureJob); record field progress in .harness/evidence/M64/feature-a32f6a77-T20.json |
| "Job <n>: <title> — <state>" (feature screen job row) | built mobile/src/ui/featurePlan.ts:64 (featureJobRows, called mobile/src/app/feature/[id].tsx:177); rendered mobile/src/app/feature/[id].tsx:590 ({r.label}) |
| "Stuck" (feature screen job row state word) | mobile/src/ui/featurePlan.ts:48 |
| "In progress" | mobile/src/ui/featurePlan.ts:63 |
| "Paused: Job 1 (Scaffold the Vite + Tailwind entry point) is stuck: The model gave no usable scenario proposal in 3 attempts." | prefix mobile/src/ui/featureScreen.ts:84; sentence = pause_reason in .harness/evidence/M64/feature-a32f6a77-T20.json, built server/src/jobs/featureJobs.ts:210-211 (pauseWords) from the job's stuck.reason, built server/src/jobs/jobs.ts:3487 |
| "A job did not finish: Job 1 (Scaffold the Vite + Tailwind entry point) is stuck: The model gave no usable scenario proposal in 3 attempts." | prefix mobile/src/ui/featureFinish.ts:67 (pause_step "job"), joined :76; same pause_reason source as the row above |
| "Paused: The feature model's checks did not fit the expected form 3 times: job 3 has no feature check." | prefix mobile/src/ui/featureScreen.ts:84; sentence = pause_reason of 4327e359 in .harness/evidence/M64/features-T20-after.json, built server/src/jobs/featurePlan.ts:695 (detail "job <n> has no feature check" :159); pause_step "checks_fixup" from server/src/jobs/featureLegacyPause.ts:28-29 |
| "Writing the missing checks failed: The feature model's checks did not fit the expected form 3 times: job 3 has no feature check." | prefix mobile/src/ui/featureFinish.ts:68 (pause_step "checks_fixup"), joined :76; same pause_reason source as the row above |
| Feature title "Two-page form screen with React, Tailwind, and React Router", job titles ("Scaffold the Vite + Tailwind entry point", "Add the Welcome form page", "Add the Message Received page", "Wire React Router between the two pages") and check names in step 2 | record fields title, plan.jobs[].title, plan.checks.scenarios[].name in .harness/evidence/M64/feature-a32f6a77-T20.json; card title mobile/src/app/jobs.tsx:298 |
| "Checks:" | mobile/src/app/feature/[id].tsx:381, 601 |
| "no check" | mobile/src/app/feature/[id].tsx:377 (plan), 597 (job rows) |
| "Passes" / "Fails" / "Not yet runnable" | mobile/src/ui/featureFinish.ts:19-21 |
| "Feature done" | mobile/src/app/feature/[id].tsx:546 |
| "Feature branch: <branch>" / "Feature branch: ken-code/feature-<id>" | mobile/src/ui/featureFinish.ts:96 (text); branch name built server/src/jobs/worktree.ts:52; record field branch "ken-code/feature-a32f6a77-652d-43e8-be72-eec27b24617f" in .harness/evidence/M64/feature-a32f6a77-T20.json |
| "Nothing was merged or pushed." | mobile/src/ui/featureFinish.ts:97 |
| "No feature checks were run" | mobile/src/ui/featureFinish.ts:95 |
| Feature pop-up "Close" | mobile/src/ui/FeatureProgressPopupView.tsx:75 |
| Feature pop-up live lines "Thinking: ..."/"Answer: ..." | mobile/src/ui/featureProgressPopup.ts:49 |
| Feature pop-up job words | mobile/src/ui/featureProgressPopup.ts:50-51 |
| Feature pop-up waiting line | mobile/src/ui/featureProgressPopup.ts:52-53; sentences server/src/http/featureRoutes.ts:53-74 ("Getting the next step ready" :61, "Job <n> is running" :67, "Job <n> is starting" :68, "The feature is done" :71) |
| "Waiting for plan approval" / "The plan" | mobile/src/ui/featureScreen.ts:21; mobile/src/app/feature/[id].tsx:362 |
| "Check these scenarios" | mobile/src/app/job/[id].tsx:542 |
| "Scenario: <name> — new" | mobile/src/ui/jobsScreen.ts:236 |
| "  new" marker on a step | mobile/src/app/job/[id].tsx:545; mobile/src/ui/jobsScreen.ts:232 |
| Given/When/Then/And colours | mobile/src/ui/CheckStepsText.tsx:8-12 (StepLineText :44) |
| "What should change?" (job reject box) | mobile/src/app/job/[id].tsx:580 |
| "Approve" (scenarios) | mobile/src/app/job/[id].tsx:592 |
| "Reject" | mobile/src/app/job/[id].tsx:603 |
| "Package request" | mobile/src/app/job/[id].tsx:610 |
| "Allow" / "Refuse" | mobile/src/app/job/[id].tsx:620, 627 |
| "Library step replacement" | mobile/src/app/job/[id].tsx:634 |
| "Ready for sign-off" | mobile/src/app/job/[id].tsx:699 |
| "Approve" (sign-off) | mobile/src/app/job/[id].tsx:757 |
| "Branch: <branch>" | mobile/src/app/job/[id].tsx:764 |
| Stuck-before-start line | mobile/src/ui/jobsScreen.ts:459-460; shown when stuckFeatureJobLink (jobsScreen.ts:463-467) is not null, rendered mobile/src/app/job/[id].tsx:771 |
| "Open feature" (visible button, job screen only) | mobile/src/app/job/[id].tsx:779 |
| "Delete job" | mobile/src/app/job/[id].tsx:865 (shown when canDelete, :858; jobDelete.ts) |
| "Stop", "Resume", "Throw away", "Send back", "Files changed" | mobile/src/app/job/[id].tsx:830, 839, 848, 810, 821 |
| "Stuck" heading | mobile/src/app/job/[id].tsx:679 |
| Job state line is a button only while "clarifying"/"running" | mobile/src/ui/jobProgress.ts:11-13; mobile/src/app/job/[id].tsx:382-389 |
| Job pop-up "Close" | mobile/src/app/job/[id].tsx:884 |
| "Task 1: red, the new test fails as expected" | mobile/src/ui/jobProgress.ts:62 (who = "Task <n>" :58) |
| "Task 1: green, the checks pass and the task is committed" | mobile/src/ui/jobProgress.ts:64 |
| "Task 1: refactor, the tidy-up passed every check and was kept" | mobile/src/ui/jobProgress.ts:66 |
| "Task 1: refactor, the tidy-up failed a check and was thrown away; the green commit stands" | mobile/src/ui/jobProgress.ts:67 |
| "Task 1: refactor, nothing to tidy" | mobile/src/ui/jobProgress.ts:68 |
| Text boxes above the keyboard (automaticallyAdjustKeyboardInsets) | mobile/src/app/feature/[id].tsx:211; mobile/src/app/job/[id].tsx:373 |
| "Job 1: Scaffold the Vite + Tailwind entry point — Stuck" / "Job 1: ... — Stuck" / "Job 1: Scaffold the Vite + Tailwind entry point — In progress" | template mobile/src/ui/featurePlan.ts:64 ("Stuck" :48, "In progress" :63), rendered mobile/src/app/feature/[id].tsx:590; title from jobs[].title in .harness/evidence/M64/feature-a32f6a77-T20.json |
| "1. Scaffold the Vite + Tailwind entry point Stuck ›", "2. Add the Welcome form page Not started ›", "3. Add the Message Received page Not started ›", "4. Wire React Router between the two pages Not started ›" | row mobile/src/app/jobs.tsx:363-366; "Stuck" mobile/src/ui/featureCards.ts:53; "Not started" featureCards.ts:84; "›" featureCards.ts:147; titles plan.jobs[].title in .harness/evidence/M64/feature-a32f6a77-T20.json |
| "Builds on: ..." | mobile/src/ui/featureCards.ts:75 |
| "Job <n> of 4: waiting for you" | mobile/src/ui/featureCards.ts:119 (`Job ${f.current_job} of ${plan.length}: waiting for you`; plan length 4 in feature-a32f6a77-T20.json) |
| "A job did not finish: ...", "Making a job failed: ...", "Bringing the branch up to date failed: ..." | mobile/src/ui/featureFinish.ts:67, 66, 65 joined with the pause reason at :76 |
| "Job 1 is running" / "Job 1 is starting" | server/src/http/featureRoutes.ts:67, 68 (waitingSentence), shown via mobile/src/ui/featureProgressPopup.ts:52-53 |
| "<check name>: Passes" (also "Fails", "Not yet runnable") | mobile/src/ui/featureFinish.ts:34 (`${r.name}: ${RESULT_WORDS[r.result]}`), words :19-21 |
| "Scenario: <check name> — new" | mobile/src/ui/jobsScreen.ts:236 ("new" from scenarioLabelText :215-216) |
| Check names "Scaffolded project boots and renders a blank page", "Welcome form shows header, placeholder, and disabled submit", "Submit button enables after typing", "Message page displays header, submitted text, and Back button", "Submit navigates to message page and URL updates" | record plan.checks.scenarios[].name in .harness/evidence/M64/feature-a32f6a77-T20.json; shown in the heading at mobile/src/ui/jobsScreen.ts:236 |
| "This job belongs to its feature and got stuck before its work started. Open the feature to try again." | mobile/src/ui/jobsScreen.ts:459-460 (STUCK_FEATURE_LINE), rendered mobile/src/app/job/[id].tsx:771 |
| "Branch: ..." | mobile/src/app/job/[id].tsx:764 |
| "Feature branch: ken-code/feature-a32f6a77-652d-43e8-be72-eec27b24617f" / "Feature branch: unknown" | mobile/src/ui/featureFinish.ts:96 (text and "unknown" fallback); branch built server/src/jobs/worktree.ts:52; record field branch in .harness/evidence/M64/feature-a32f6a77-T20.json |
| "test-frontend-3" / "test-frontend-4" (project names) | record field project of 4327e359 in .harness/evidence/M64/features-T20-after.json and of a32f6a77 in .harness/evidence/M64/feature-a32f6a77-T20.json |
| Record values quoted as data, not on-screen labels ("paused", and the action keys "send_back", "throw_away", "delete", "stop", "resume") | features-T20-after.json (state of 4327e359); .harness/evidence/M64/job-86c0f29e-T20.json (actions) |
| "Open feature ›", "Tap to show/hide its jobs", "Tap to show its <n> jobs", "Tap to hide its jobs" (quoted only as ABSENT) | no match at HEAD: `grep -rn "Open feature ›\|Tap to show\|Tap to hide" mobile/src` finds nothing outside tests |
