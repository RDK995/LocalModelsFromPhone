# Owner phone step list (M64-T19, replaces the "REWRITTEN 2026-10-30 after M63u-M63w" list; updated 2026-11-03 (M64-T23) for the FR129 check layout)

Follows amended AC105 and M64-AC2 (preparation). Every quoted label was re-read from mobile/ source at HEAD (see "Label sources" at the end); the check-layout parts of step 2 (scenario proposal, sign-off CHECK and the feature-screen checks paragraph) were re-read again on 2026-11-03 after M63zc and M63zd (FR129), and step 0 was rewritten on 2026-11-03 on the owner's answer ("Stop it (Recommended)") from the 4327e359 state in features-T22.json. Screen states below are derived from the T18 captures in .harness/evidence/M64/ (feature-a32f6a77-T18.json, features-T18.json, job-86c0f29e-T18.json) and assume the server has been restarted once to run HEAD's code before the session. Nothing was run on a device.

Expo Go, app from ryans-mac-studio.tailc3648a.ts.net:8081. Screenshot each numbered step into .harness/evidence/M64/owner-session-NEXT/ (replace NEXT with the session date). Mockup: https://claude.ai/artifact/VNVWA31yN9PrKU6yFnncSU artboard D-Tabs. Features 45b340bf (test-frontend) and afee12a6 (test-frontend-2) are not used and not touched.

BEFORE YOU START: open the Tailscale app on the iPhone and make sure it shows connected (the phone was offline in Tailscale at the 2026-11-03 readiness check, .harness/evidence/M64/readiness-T22.md), then open Expo Go.

How the phone works now (so the steps make sense):
- On the "Features" tab, ONE TAP anywhere on a feature card opens that feature's screen. There is no "Open feature ›" button on the card and no "Tap to show/hide its jobs" line.
- Each card has a small boxed arrow in its top-right corner ("▸" closed, "▾" open, in a rounded box with a teal border). Tapping ONLY the arrow shows or hides the card's job rows and does NOT open the feature. The job rows are "<n>. <title> <state> ›"; tap a row to open that job. A job that is not started yet shows "Not started"; tapping its row shows its request and a "Builds on: ..." line instead of opening a job.
- The card's state words are plain text now. They are NOT a button. The progress pop-up opens from the feature screen: tap the state line (for example "Paused", "Planning", "Running, job 1 of 4").
- The feature pop-up shows ONLY its live part, no commentary list: while the model is writing a reply, "Thinking: ..." and "Answer: ..." lines; while a job runs, that job's live words; otherwise one plain-words line (for example "Getting the next step ready", "Job 1 is starting", "Job 1 is running", "Waiting for you", "Waiting for the Mac"). Its only button is "Close".
- On every screen with a text box, the box and what you type must stay above the keyboard.

0. STOP FEATURE 4327e359 (test-frontend-3) FIRST. The old paused-screen check on this feature (its "Paused" lines, its three choices and the pop-up) is counted as DONE on the owner's word of 2026-11-03 ("Stop it (Recommended)"): its try again was already used on 2026-10-30 (16:10:56Z) and its plan approved at 16:14:41Z (readiness-T22.md), so do NOT look for "Paused", the choices or a pop-up on it. Tap the menu icon > "Projects" > "test-frontend-3". The "Features" tab opens first. ONE TAP the card for 4327e359 (title "front end screen with a header, a text input box and a…"; at the 2026-11-03 check its state words read "Running, job 1 of 4", and because its job 1 waits for your approval the red line "Job 1 of 4: waiting for you" can show): the feature screen opens. Screenshot the feature screen as you find it (at the 2026-11-03 check it was running: state line "Running, job 1 of 4"; under "Jobs" the line "job 1 of 4" and the row "Job 1: Configure Tailwind CSS — In progress"; if it shows something else, screenshot that). You do not need to open its job 1. Then tap "Stop the feature" (the button is offered for every feature that has not ended, so also for this running one). A box "Stop this feature?" opens, saying "Any job running now is stopped and thrown away. The feature branch is kept with every approved job.", with two buttons "Cancel" and "Stop the feature": tap "Stop the feature". CHECK the state line now reads "Stopped" and the "Stop the feature" button is gone. Screenshot. If "Stop the feature" is missing, or the state line does not change to "Stopped", screenshot, stop here and tell the harness. Then go on with step 1 (test-frontend-4, the paused feature a32f6a77).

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
   - CHECK its scenario proposal (under the heading "Check these scenarios") already holds that job's approved checks, each in its OWN rounded box (the card colour, set off from the screen). The first line of the box is the check name in bold, written "Scenario: <check name> — new" (the "— new" is still part of that heading text; a check kept from earlier work would read "— keeps working"). Under the name there is one row per step: the step word (Given, When, Then or And) sits alone in a fixed-width column on the left, and the step text sits beside it, a little dimmer. Each step the job adds shows a small rounded teal badge reading "new" at the right-hand end of its row (teal text on a pale teal fill). Steps are NO LONGER written with "  new" at the end of the line, and a step that is not new shows no badge. Job 1's check is "Scaffolded project boots and renders a blank page"; job 2's are "Welcome form shows header, placeholder, and disabled submit" and "Submit button enables after typing"; job 3's is "Message page displays header, submitted text, and Back button"; job 4's is "Submit navigates to message page and URL updates" (plan.checks in feature-a32f6a77-T18.json; the check_jobs list is 1,2,2,3,4). If a job's approved check is missing or reworded, screenshot and tell the harness before tapping "Approve". Steps with / ( ) { } \ in them should now be quoted and kept, not refused.
   - CHECK the step words in the left-hand column show in colour, not plain black/white: Given in the teal accent, When in the warning colour, Then in red, and And in its own purple (in the dark Ken Code look: Given #5EEAD4, When #F5C26B, Then #FF8A80, And #C4B5FD; in the light look And is #6D28D9). The step text beside each word is plain body colour.
   - Then tap "Approve" (box above it: "What should change?" with "Reject" below, only if you want to send it back).
   - CHECK the job screen shows only the buttons the Mac would accept (for a running job: "Stop"; for a stuck or ready job: "Send back", "Throw away", "Files changed" where offered). If you tap something and an action fails, the red line shows the Mac's own reason; screenshot it.
   - STUCK FEATURE JOB: if a NEW job shows "Stuck", with the line "This job belongs to its feature and got stuck before its work started. Open the feature to try again.", the button "Open feature" and the red "Delete job" button, STOP and tell the harness. Do NOT tap "Delete job". The OLD stuck job 86c0f29e DOES show this same line, the "Open feature" button and the red "Delete job" button when you open it from the feature screen's old "Job 1: Scaffold the Vite + Tailwind entry point — Stuck" row: since the restart the Mac reports it with work_started false and actions {"send_back":false,"throw_away":false,"delete":true,"stop":false,"resume":false} (job-86c0f29e-T20.json), so stuckFeatureJobLink (jobsScreen.ts:481-486) returns the line and canDelete (jobDelete.ts:18-19) is true; it shows no "Send back", "Throw away", "Stop" or "Resume". That is expected for the old job: screenshot it once, do not delete, and do not stop the session for it.
   - RED / GREEN / REFACTOR: while the job is running or clarifying, its state line is a button (tap "Running" or "Clarifying"; it is plain text in other states). The job pop-up has "Close" and a list of lines like "Task 1: red, the new test fails as expected", "Task 1: green, the checks pass and the task is committed", "Task 1: refactor, the tidy-up passed every check and was kept" (other refactor outcomes: "Task 1: refactor, nothing to tidy"; "Task 1: refactor, the tidy-up failed a check and was thrown away; the green commit stands"). A failed red or green reads "Task 1: red, sent back - <detail>" (or "green"). Screenshot the pop-up for each job while it runs, then "Close". The job pop-up still shows its commentary list; only the FEATURE pop-up lost it.
   - A "Package request" shows "Allow" and "Refuse" buttons; a "Library step replacement" shows "Allow" and "Refuse" too. Choose and screenshot.
   - At "Ready for sign-off", CHECK above the file list: a small grey capital label "SCENARIOS · <n> PASSED" (it reads "SCENARIOS · <k> OF <n> PASSED" if any failed), then ONE rounded box with a line per scenario: a tick "✓" (a cross "✕" if it failed) in a narrow column on the left, then "<check name> (new) — passed" (or "(keeps working)", or "— failed"); a passed line is green, a failed line red. Then a second label "PROJECT CHECKS · <n> PASSED" (or "PROJECT CHECKS · <k> OF <n> PASSED") with its own rounded box, a line per project command: "✓ <command>: passed" or "✕ <command>: failed (exit <n>)". A label and its box are left out when that list is empty. The "·" in each label is the middle dot. Then tap "Approve" (the "Branch: ..." line shows afterwards).
   Back on the feature screen each row "Job <n>: <title> — <state>" (the row text is bold and larger now) has under it either "no check" or a small grey capital label "CHECKS · <n>" (n = how many checks that job has) followed by one rounded box per check: the check name in bold, then a row per step with the step word (Given, When, Then, purple And) in its coloured left-hand column. CHECK the "CHECKS · <n>" label, the boxes, the bold names and the step-word column. The old plain "Checks:" line is gone. Once checks run, the bold name reads "<check name>: Passes", "<check name>: Fails" or "<check name>: Not yet runnable" (with " — <detail>" added if the Mac gave one). While the feature is running a separate "Feature checks" section (a summary line, then one box per check in the same style) can also show; when the feature is done the final lines under "Feature done" stay plain text. Screenshot after each job. Use the feature pop-up (tap the feature screen's state line) once while a job runs: it shows that job's live words, or a plain line such as "Job 1 is running" - no commentary list.

3. FIRST TYPING CHECK (once, the first time you type in any box this session, for example the "What should change?" box in step 1, or a question answer): the box and the text you type stay above the keyboard; a growing multi-line box scrolls up with each new line. If the box or the text is hidden by the keyboard, screenshot and stop here and tell the harness.

4. CARD CHECK against the D-Tabs mockup. On "Features" the closed card shows: title, the boxed arrow "▸" in the top-right corner, the request in grey up to two lines, a job bar, the state words on the left (plain text) and "<n> of <m> checks pass" on the right once a check has run; if a job is waiting for you, the red line "Job <n> of 4: waiting for you". Tap ONLY the arrow: the box shows "▾" and the job rows "<n>. <title> <state> ›" appear in a box, and the feature screen does NOT open. Tap the arrow again to hide them. Then tap the card body once: the feature screen opens. Screenshot closed and open. There must be no "Open feature ›" line and no "Tap to show its <n> jobs"/"Tap to hide its jobs" line. If the card, the arrow or the one-tap open does not match the mockup, stop here and tell the harness.

5. If the feature pauses again: the grey "Paused: ..." line and the red line (for example "A job did not finish: ...", "Making a job failed: ...", "Bringing the branch up to date failed: ...") name the step that failed; the buttons shown are only those the Mac offers, from "Try again (suggested)", "Carry on without it", "Skip this job", "Re-plan the rest", with the optional "What should change?" box above them when "Try again (suggested)" is offered. Screenshot the choice. Type a note only if you want the retried step to change; it goes to that retried step only. Do not tap "Stop the feature" unless you mean to end the run.

6. DONE: when the feature screen shows "Feature done", screenshot the job rows with their checks, the line "Feature branch: ken-code/feature-a32f6a77-652d-43e8-be72-eec27b24617f" (the branch recorded on the feature; the line reads "Feature branch: unknown" only if none is recorded) and "Nothing was merged or pushed." If no feature checks ran it reads "No feature checks were run".

7. Optional: tap the "Jobs" tab and screenshot that the feature's jobs are not listed there (only jobs not made by a feature).

8. If the feature cannot reach done, stop and tell the harness; a failed step is recorded and brought back to you, not repeated.

After the session the next phase files the feature record (GET /v1/features/a32f6a77-652d-43e8-be72-eec27b24617f) and runs the read-only branch check in test-frontend-4 (M64-AC3), then REVIEW.

## Try-again code facts (a32f6a77 / job 86c0f29e)

- Capture: feature-a32f6a77-T18.json: state "paused", pause_step "job", pause_choices [try_again, replan, stop], pause_suggested try_again, paused_job {index 1, job_id 86c0f29e, outcome stuck}, plan_approved_at 2026-10-30T07:11:09Z, one jobs entry (86c0f29e, outcome stuck). Job 86c0f29e (job-86c0f29e-T18.json): state "stuck", stuck.reason "The model gave no usable scenario proposal in 3 attempts.", no work space (worktree null), no actions served (captured before the restart). After the T20 restart (2026-10-30T14:33Z, server at HEAD), job-86c0f29e-T20.json: state "stuck", work_started false, actions {"send_back":false,"throw_away":false,"delete":true,"stop":false,"resume":false}; so its job screen shows STUCK_FEATURE_LINE, "Open feature" and "Delete job" (jobsScreen.ts:481-486; job/[id].tsx:823-834, 913-920). feature-a32f6a77-T20.json still holds the same pause (pause_step "job", same pause_reason, pause_choices [try_again, replan, stop]).
- Route: server/src/http/featureRoutes.ts:543 (path), 556-563 (job branch: `job = feature?.pause_step === "job"`, calls retryFeatureJob, records the decision with the note).
- retryFeatureJob: server/src/jobs/featureJobs.ts:302-310 (state update :307); pausedFor check featureJobs.ts:281-296; makeJobOf featureJobs.ts:257; startFeatureJob (new job appended, old kept): featureJobs.ts:70-114 (append at 99).
- Result for job 86c0f29e: NOT reused, NOT deleted, NOT remade in place; a new job is made for plan job 1 (rewritten request, plus note if given). 86c0f29e stays in the feature's jobs as outcome "stuck".
- Why no skip: pauseChoices at featureJobs.ts:22-25 drops "skip" when a later job builds on job 1; the phone then offers only "Try again (suggested)", "Re-plan the rest" (featureFinish.ts:47-52) plus the separate "Stop the feature" (feature screen canStopFeature, app/feature/[id].tsx:574).

## Labels that changed from the old list (old -> new)

- Card: "Tap to show its <n> jobs" / "Tap to hide its jobs" -> removed; the boxed arrow (jobs.tsx:300-310, featureCards.ts:139-140, 214-225) shows/hides the job rows (screen-reader labels "Show jobs"/"Hide jobs", jobs.tsx:305).
- Card: "Open the card, tap 'Open feature ›'" -> removed; one tap on the card opens the feature (jobs.tsx:291). Only a screen-reader label "Open feature" remains on the card (jobs.tsx:293), not a visible button. The visible "Open feature" button now exists only on a stuck feature JOB screen (job/[id].tsx:834).
- Card: tap the word "Paused" on the card for the pop-up -> removed (state words on the card are plain text, jobs.tsx:331-332); the pop-up opens from the feature screen state line (feature/[id].tsx:218-226).
- Feature pop-up: "feature's commentary and what the model is writing now" -> live part only (featureProgressPopup.ts:44-58; FeatureProgressPopupView.tsx:78-84); "Close" unchanged (FeatureProgressPopupView.tsx:75).
- Paused feature: no note box -> optional note box with hint "What should change?" above the choice buttons (feature/[id].tsx:486-501; featureFinish.ts:102).
- a32f6a77 paused line: "The checks fix-up (feature checks for jobs 1, 2, 3 and 4) did not fit..." / "Writing the missing checks failed:" -> "Paused: Job 1 (Scaffold the Vite + Tailwind entry point) is stuck: The model gave no usable scenario proposal in 3 attempts." / "A job did not finish:" (featureScreen.ts:84, featureFinish.ts:67).
- a32f6a77 choices: "Try again (suggested)", "Carry on without it", "Stop the feature" -> "Try again (suggested)", "Re-plan the rest", "Stop the feature" (featureFinish.ts:48-52).
- After try again: "Planning" + plan approval -> "Running, job 1 of 4" and a new job (featureScreen.ts:23); no plan-approval step.
- Scenario proposal: now holds the job's approved checks labelled "new": "Scenario: <name> — new" (jobsScreen.ts:236). (Its old "  new" on each new step was replaced by a badge, see the T23 rows below.)
- Job screen: stuck-before-start feature job shows STUCK_FEATURE_LINE, "Open feature" and "Delete job" (jobsScreen.ts:477-486; job/[id].tsx:834, 920).
- Per-job pop-up lines "Task 1: red/green/refactor" unchanged (jobProgress.ts:62-66).
- (T23, FR129) Feature screen and plan screen, under each job: "Checks:" -> a small grey capital label "CHECKS · <n>" and one rounded box per check with the name in bold (feature/[id].tsx:384-399 plan, 609-624 job rows; label CheckStepsText.tsx:59-78; box CheckStepsText.tsx:25-56).
- (T23, FR129) Check approval step lines: "...  new" written at the end of each new step -> a teal "new" badge at the right end of the step's row (CheckStepsText.tsx:101-122, text :119; drawn by StepRow :145; job/[id].tsx:563-570). The heading "Scenario: <name> — new" stays, now bold in the check's box (job/[id].tsx:556-561).
- (T23, FR129) Step words Given/When/Then/And: coloured inline words -> each in its own fixed-width coloured left-hand column (CheckStepsText.tsx:19, 47-49, 141-143); And is a new purple of its own (stepKeywords.ts:33-34; look.ts:61, 110, 156).
- (T23, FR129) Sign-off: plain coloured lines -> labels "SCENARIOS · <n> PASSED" / "SCENARIOS · <k> OF <n> PASSED" and "PROJECT CHECKS · <n> PASSED" / "PROJECT CHECKS · <k> OF <n> PASSED", each over a rounded box whose lines start with "✓" or "✕" (jobsScreen.ts:551-570; job/[id].tsx:725-769).
- (T23, owner 2026-11-03) Step 0: "STUCK FEATURE test-frontend-3 (OPTIONAL) ... CHECK ... 'Paused' ... 'Try again (suggested)' and 'Carry on without it' ... pop-up" -> "STOP FEATURE 4327e359 (test-frontend-3) FIRST": the paused-screen check is counted as done on the owner's word ("Stop it (Recommended)", milestones.md:2961); the owner screenshots the running feature ("Running, job 1 of 4", "job 1 of 4", "Job 1: Configure Tailwind CSS — In progress"), taps "Stop the feature", confirms "Stop the feature" in the "Stop this feature?" box ("Cancel" is the other button), and checks "Stopped" (featureFinish.ts:80-86; feature/[id].tsx:183-186, 580; featureScreen.ts:29).
- (T23, owner 2026-11-03) New "BEFORE YOU START" line: Tailscale connected on the iPhone, then Expo Go (readiness-T22.md: phone offline 2026-11-03).
- (T23, owner 2026-11-03) Step 3: "the 'What should change?' box in step 0 or 1" -> "in step 1" (step 0 no longer has a note box).
- (T23, FR129) Feature screen job-row text "Job <n>: <title> — <state>" is bold and larger (feature/[id].tsx:599; planTitle style); plan job request and "Builds on" lines are dimmer (feature/[id].tsx:368-374; CheckStepsText.tsx:22).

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
| "Running, job 1 of 4" (`Running, ${progress}`) | mobile/src/ui/featureScreen.ts:23 (template); progress "job 1 of 4" of a32f6a77 after try again server/src/jobs/featureJobs.ts:307, of 4327e359 field progress in .harness/evidence/M64/features-T22.json |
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
| "What should change?" (try-again note box, hint) | mobile/src/ui/featureFinish.ts:102; box mobile/src/app/feature/[id].tsx:495 (placeholder) |
| "Try again (suggested)" | mobile/src/ui/featureFinish.ts:48; rendered feature/[id].tsx:546 |
| "Carry on without it" | mobile/src/ui/featureFinish.ts:49 |
| "Skip this job" | mobile/src/ui/featureFinish.ts:50 |
| "Re-plan the rest" | mobile/src/ui/featureFinish.ts:51 |
| "Stop the feature" (button) | mobile/src/app/feature/[id].tsx:580; shown when canStopFeature mobile/src/ui/featureFinish.ts:80-82 (true for every state except done, stopped, not_agreed, so also for running 4327e359), checked at mobile/src/app/feature/[id].tsx:574 |
| "Stop this feature?" / confirm "Stop the feature" | mobile/src/ui/featureFinish.ts:84 (title); mobile/src/app/feature/[id].tsx:186 (confirm button text); Alert shown at mobile/src/app/feature/[id].tsx:183 |
| "Any job running now is stopped and thrown away. The feature branch is kept with every approved job." (stop box words) | mobile/src/ui/featureFinish.ts:86 (STOP_CONFIRM_MESSAGE, declared :85) |
| "Cancel" (stop box button) | mobile/src/app/feature/[id].tsx:184 |
| "Jobs" heading (feature screen) | mobile/src/app/feature/[id].tsx:586 |
| "job 1 of 4" (feature progress line under "Jobs") | rendered mobile/src/app/feature/[id].tsx:589 ({feature.progress}); built server/src/jobs/featureJobs.ts:111 (startFeatureJob) and :307 (retryFeatureJob); record field progress in .harness/evidence/M64/feature-a32f6a77-T20.json and, for 4327e359, .harness/evidence/M64/features-T22.json |
| "Job <n>: <title> — <state>" (feature screen job row) | built mobile/src/ui/featurePlan.ts:64 (featureJobRows, called mobile/src/app/feature/[id].tsx:177); rendered mobile/src/app/feature/[id].tsx:599 ({r.label}) |
| "Stuck" (feature screen job row state word) | mobile/src/ui/featurePlan.ts:48 |
| "In progress" | mobile/src/ui/featurePlan.ts:63 |
| "Paused: Job 1 (Scaffold the Vite + Tailwind entry point) is stuck: The model gave no usable scenario proposal in 3 attempts." | prefix mobile/src/ui/featureScreen.ts:84; sentence = pause_reason in .harness/evidence/M64/feature-a32f6a77-T20.json, built server/src/jobs/featureJobs.ts:210-211 (pauseWords) from the job's stuck.reason, built server/src/jobs/jobs.ts:3487 |
| "A job did not finish: Job 1 (Scaffold the Vite + Tailwind entry point) is stuck: The model gave no usable scenario proposal in 3 attempts." | prefix mobile/src/ui/featureFinish.ts:67 (pause_step "job"), joined :76; same pause_reason source as the row above |
| Feature title "Two-page form screen with React, Tailwind, and React Router", job titles ("Scaffold the Vite + Tailwind entry point", "Add the Welcome form page", "Add the Message Received page", "Wire React Router between the two pages") and check names in step 2 | record fields title, plan.jobs[].title, plan.checks.scenarios[].name in .harness/evidence/M64/feature-a32f6a77-T20.json; card title mobile/src/app/jobs.tsx:298 |
| "Checks:" (ABSENT now; replaced by "CHECKS · <n>" below) | no match at HEAD in mobile/src/app/feature/[id].tsx |
| "CHECKS · <n>" (grey capital label; "·" is the middle dot U+00B7; n = number of that job's checks) | text `CHECKS · ${...length}` mobile/src/app/feature/[id].tsx:386 (plan screen) and :611 (job rows); drawn by SectionLabel mobile/src/ui/CheckStepsText.tsx:59-78 (fontSize 11, letterSpacing 1, weight 600, secondary text colour :73) |
| "no check" | mobile/src/app/feature/[id].tsx:381 (plan), 606 (job rows) |
| "Passes" / "Fails" / "Not yet runnable" | mobile/src/ui/featureFinish.ts:19-21 |
| "Feature done" | mobile/src/app/feature/[id].tsx:555 |
| "Feature branch: <branch>" / "Feature branch: ken-code/feature-<id>" | mobile/src/ui/featureFinish.ts:96 (text); branch name built server/src/jobs/worktree.ts:52; record field branch "ken-code/feature-a32f6a77-652d-43e8-be72-eec27b24617f" in .harness/evidence/M64/feature-a32f6a77-T20.json |
| "Nothing was merged or pushed." | mobile/src/ui/featureFinish.ts:97 |
| "No feature checks were run" | mobile/src/ui/featureFinish.ts:95 |
| Feature pop-up "Close" | mobile/src/ui/FeatureProgressPopupView.tsx:75 |
| Feature pop-up live lines "Thinking: ..."/"Answer: ..." | mobile/src/ui/featureProgressPopup.ts:49 |
| Feature pop-up job words | mobile/src/ui/featureProgressPopup.ts:50-51 |
| Feature pop-up waiting line | mobile/src/ui/featureProgressPopup.ts:52-53; sentences server/src/http/featureRoutes.ts:53-74 ("Getting the next step ready" :61, "Job <n> is running" :67, "Job <n> is starting" :68, "The feature is done" :71) |
| "Waiting for plan approval" / "The plan" | mobile/src/ui/featureScreen.ts:21; mobile/src/app/feature/[id].tsx:362 |
| "Check these scenarios" | mobile/src/app/job/[id].tsx:545 |
| "Scenario: <name> — new" | mobile/src/ui/jobsScreen.ts:236 |
| "  new" written at the end of a step line (ABSENT now) | no longer rendered: job/[id].tsx:563-570 draws StepRow (isNew={line.isNew}, jobsScreen.ts:231) instead of line + `  ${label}` |
| "new" badge on a new step (teal text on pale teal fill, rounded, at the right end of the step row) | mobile/src/ui/CheckStepsText.tsx:119 (text "new"; component NewBadge :101-122; colour look.accent :109, fill `${look.accent}26` :110, borderRadius :112); drawn by StepRow :145; used mobile/src/app/job/[id].tsx:563-570 |
| Given/When/Then/And colours | mobile/src/ui/stepKeywords.ts:25-36 (Given accent :27-28, When warningText :29-30, Then danger :31-32, And stepAnd :33-34); dark Ken Code look (codingLook mobile/src/ui/look.ts:114) values: Given "#5EEAD4" look.ts:133, When "#F5C26B" look.ts:149, Then "#FF8A80" look.ts:136 |
| And purple (stepAnd) "#6D28D9" (light) / "#C4B5FD" (dark Ken Code look) | mobile/src/ui/look.ts:110 ("#6D28D9"), :156 ("#C4B5FD"); field :61; used mobile/src/ui/stepKeywords.ts:34 |
| Step word in its own fixed-width coloured left-hand column, text beside it dimmer | mobile/src/ui/CheckStepsText.tsx:19 (width 52), :20 (text opacity 0.85), :47-50 (CheckText), :141-144 (StepRow); row split mobile/src/ui/stepKeywords.ts:45-49 |
| Check in its own rounded box, name in bold | mobile/src/ui/CheckStepsText.tsx:25-56 (CheckText; box :38-41, bold name :42); used mobile/src/app/feature/[id].tsx:393, 467, 618 |
| "Scenario: <name> — new" bold heading inside the check's box; one box per scenario | mobile/src/ui/jobsScreen.ts:236 (text; "new" from scenarioLabelText :215-216); rendered mobile/src/app/job/[id].tsx:556-561 (bold :558); box boundaries mobile/src/ui/jobsScreen.ts:260-270 (proposalLineBoxes); box style job/[id].tsx:547-555 |
| "keeps working" (heading/sign-off wording for a kept check) | mobile/src/ui/jobsScreen.ts:216 |
| "Feature checks" (heading of the running feature checks section; one box per check) | mobile/src/app/feature/[id].tsx:462; rows :466-473; plan fallback heading :405 |
| "SCENARIOS · <n> PASSED" / "SCENARIOS · <k> OF <n> PASSED" | mobile/src/ui/jobsScreen.ts:553 (template `${name} \u00b7 ${n} PASSED` / `${name} \u00b7 ${passed} OF ${n} PASSED`), :558 ("SCENARIOS"); signOffLabels :551-566; rendered mobile/src/app/job/[id].tsx:727 |
| "PROJECT CHECKS · <n> PASSED" / "PROJECT CHECKS · <k> OF <n> PASSED" | mobile/src/ui/jobsScreen.ts:553 (template), :563 ("PROJECT CHECKS"); signOffLabels :551-566; rendered mobile/src/app/job/[id].tsx:748 |
| "✓" (passed) / "✕" (failed) tick or cross at the start of each sign-off line | mobile/src/ui/jobsScreen.ts:569 ("\u2713" / "\u2715"; resultMark :568-570); drawn mobile/src/app/job/[id].tsx:734 (scenarios), :755 (project checks) |
| Sign-off line "<check name> (new) — passed" / "— failed" | mobile/src/ui/jobsScreen.ts:584 (`${s.name} (${scenarioLabelText(s.label)}) \u2014 ${s.result}`) |
| Sign-off line "<command>: passed" / "<command>: failed (exit <n>)" | mobile/src/ui/jobsScreen.ts:589 |
| Sign-off boxes (rounded, card colour; green passed / red failed text) | mobile/src/app/job/[id].tsx:725-769 (box :728, :749; colours look.success / look.danger) |
| Feature screen job row text bold and larger | mobile/src/app/feature/[id].tsx:599 (styles.planTitle); style defined mobile/src/app/feature/[id].tsx:661 |
| "What should change?" (job reject box) | mobile/src/app/job/[id].tsx:605 |
| "Approve" (scenarios) | mobile/src/app/job/[id].tsx:617 |
| "Reject" | mobile/src/app/job/[id].tsx:628 |
| "Package request" | mobile/src/app/job/[id].tsx:635 |
| "Allow" / "Refuse" | mobile/src/app/job/[id].tsx:645, 652 |
| "Library step replacement" | mobile/src/app/job/[id].tsx:659 |
| "Ready for sign-off" | mobile/src/app/job/[id].tsx:724 |
| "Approve" (sign-off) | mobile/src/app/job/[id].tsx:812 |
| "Branch: <branch>" | mobile/src/app/job/[id].tsx:819 |
| Stuck-before-start line | mobile/src/ui/jobsScreen.ts:477-478; shown when stuckFeatureJobLink (jobsScreen.ts:481-486) is not null, rendered mobile/src/app/job/[id].tsx:826 |
| "Open feature" (visible button, job screen only) | mobile/src/app/job/[id].tsx:834 |
| "Delete job" | mobile/src/app/job/[id].tsx:920 (shown when canDelete, :913; jobDelete.ts) |
| "Stop", "Resume", "Throw away", "Send back", "Files changed" | mobile/src/app/job/[id].tsx:885, 894, 903, 865, 876 |
| "Stuck" heading | mobile/src/app/job/[id].tsx:704 |
| Job state line is a button only while "clarifying"/"running" | mobile/src/ui/jobProgress.ts:11-13; mobile/src/app/job/[id].tsx:386-400 |
| Job pop-up "Close" | mobile/src/app/job/[id].tsx:939 |
| "Task 1: red, the new test fails as expected" | mobile/src/ui/jobProgress.ts:62 (who = "Task <n>" :58) |
| "Task 1: green, the checks pass and the task is committed" | mobile/src/ui/jobProgress.ts:64 |
| "Task 1: refactor, the tidy-up passed every check and was kept" | mobile/src/ui/jobProgress.ts:66 |
| "Task 1: refactor, the tidy-up failed a check and was thrown away; the green commit stands" | mobile/src/ui/jobProgress.ts:67 |
| "Task 1: refactor, nothing to tidy" | mobile/src/ui/jobProgress.ts:68 |
| Text boxes above the keyboard (automaticallyAdjustKeyboardInsets) | mobile/src/app/feature/[id].tsx:211; mobile/src/app/job/[id].tsx:376 |
| "Job 1: Configure Tailwind CSS — In progress" (4327e359, step 0) | template mobile/src/ui/featurePlan.ts:64 ("In progress" :63), rendered mobile/src/app/feature/[id].tsx:599; title jobs[].title of 4327e359 in .harness/evidence/M64/features-T22.json |
| "front end screen with a header, a text input box and a…" (4327e359 card title) | record field title of 4327e359 in .harness/evidence/M64/features-T22.json; rendered mobile/src/app/jobs.tsx:298 |
| "Stop it (Recommended)" (owner's answer, quoted) | .harness/milestones.md:2961 |
| "Job 1: Scaffold the Vite + Tailwind entry point — Stuck" / "Job 1: ... — Stuck" / "Job 1: Scaffold the Vite + Tailwind entry point — In progress" | template mobile/src/ui/featurePlan.ts:64 ("Stuck" :48, "In progress" :63), rendered mobile/src/app/feature/[id].tsx:599; title from jobs[].title in .harness/evidence/M64/feature-a32f6a77-T20.json |
| "1. Scaffold the Vite + Tailwind entry point Stuck ›", "2. Add the Welcome form page Not started ›", "3. Add the Message Received page Not started ›", "4. Wire React Router between the two pages Not started ›" | row mobile/src/app/jobs.tsx:363-366; "Stuck" mobile/src/ui/featureCards.ts:53; "Not started" featureCards.ts:84; "›" featureCards.ts:147; titles plan.jobs[].title in .harness/evidence/M64/feature-a32f6a77-T20.json |
| "Builds on: ..." | mobile/src/ui/featureCards.ts:75 |
| "Job <n> of 4: waiting for you" / "Job 1 of 4: waiting for you" | mobile/src/ui/featureCards.ts:119 (`Job ${f.current_job} of ${plan.length}: waiting for you`; plan length 4 in feature-a32f6a77-T20.json and, for 4327e359, features-T22.json) |
| "A job did not finish: ...", "Making a job failed: ...", "Bringing the branch up to date failed: ..." | mobile/src/ui/featureFinish.ts:67, 66, 65 joined with the pause reason at :76 |
| "Job 1 is running" / "Job 1 is starting" | server/src/http/featureRoutes.ts:67, 68 (waitingSentence), shown via mobile/src/ui/featureProgressPopup.ts:52-53 |
| "<check name>: Passes" (also "Fails", "Not yet runnable") | mobile/src/ui/featureFinish.ts:34 (`${r.name}: ${RESULT_WORDS[r.result]}`), words :19-21 |
| "Scenario: <check name> — new" | mobile/src/ui/jobsScreen.ts:236 ("new" from scenarioLabelText :215-216) |
| Check names "Scaffolded project boots and renders a blank page", "Welcome form shows header, placeholder, and disabled submit", "Submit button enables after typing", "Message page displays header, submitted text, and Back button", "Submit navigates to message page and URL updates" | record plan.checks.scenarios[].name in .harness/evidence/M64/feature-a32f6a77-T20.json; shown in the heading at mobile/src/ui/jobsScreen.ts:236 |
| "This job belongs to its feature and got stuck before its work started. Open the feature to try again." | mobile/src/ui/jobsScreen.ts:477-478 (STUCK_FEATURE_LINE), rendered mobile/src/app/job/[id].tsx:826 |
| "Branch: ..." | mobile/src/app/job/[id].tsx:819 |
| "Feature branch: ken-code/feature-a32f6a77-652d-43e8-be72-eec27b24617f" / "Feature branch: unknown" | mobile/src/ui/featureFinish.ts:96 (text and "unknown" fallback); branch built server/src/jobs/worktree.ts:52; record field branch in .harness/evidence/M64/feature-a32f6a77-T20.json |
| "test-frontend-3" / "test-frontend-4" (project names) | record field project of 4327e359 in .harness/evidence/M64/features-T22.json (also features-T20-after.json) and of a32f6a77 in .harness/evidence/M64/feature-a32f6a77-T20.json |
| Record values quoted as data, not on-screen labels ("paused", and the action keys "send_back", "throw_away", "delete", "stop", "resume") | state of a32f6a77 in .harness/evidence/M64/feature-a32f6a77-T18.json and feature-a32f6a77-T20.json; .harness/evidence/M64/job-86c0f29e-T20.json (actions) |
| "Open feature ›", "Tap to show/hide its jobs", "Tap to show its <n> jobs", "Tap to hide its jobs" (quoted only as ABSENT) | no match at HEAD: `grep -rn "Open feature ›\|Tap to show\|Tap to hide" mobile/src` finds nothing outside tests |
