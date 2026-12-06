# M64-T13 readiness (2026-10-29): READ-ONLY re-check after M63m-M63t, nothing restarted (owner 2026-10-29: "Check first, don't restart")

HEAD 557b178e47084835651ba52b0aafb55afa998404 (branch m64-feature-live-phone). Only GET requests were made. No restart, kickstart, kill, unload, commit or stash. Token never printed (grep count 0 in each saved JSON). Paths in "Phone labels" are relative to mobile/src.

## Server
- `launchctl print gui/$(id -u)/com.harness.server | grep -E '^\s*(pid|runs|state) ='` -> `state = running`, `runs = 29`, `pid = 40011` (unchanged since T11).
- `ps -o lstart= -p 40011` -> `Wed 28 Oct 19:32:58 2026` (local clock is UTC) = 2026-10-28T19:32:58Z (epoch 1793215978).
- `git log -8 --format='%h %cI %s' -- server shared` (subjects cut): 7356682b 2026-10-29T10:18:36Z (M63r C1); f3f823bf 10:15:40Z (M63r C2); a4cc1365 10:09:37Z (M63r T3); c59b6344 10:01:36Z (M63r T2); 76824a63 09:54:24Z (M63r T1); d2f7195d 09:24:52Z (M63q T2); 6178ce3e 09:14:13Z (M63q T1); 6cf00723 08:19:05Z (M63p C1).
- Newest server/shared commit: `7356682b 2026-10-29T10:18:36Z`.
- **STALE.** The server process started 2026-10-28T19:32:58Z, BEFORE the newest server/shared commit (2026-10-29T10:18:36Z). Server/shared commits newer than the process start: 19 (first/oldest 9c6a401a 2026-10-28T21:23:05Z, last/newest 7356682b 2026-10-29T10:18:36Z). So it runs the M63h-M63l code, not M63m-M63r.
- `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` (model from ~/.phone-models/job-model.json) -> exit 1 (readiness-T13-server.exit = 1); log readiness-T13-server.log: OK launchd pid=40011; OK process-start; OK commit; `FAIL started-after-head: process start 1793215978 not after HEAD commit time 1793278348`; OK server-reply GET /v1/state -> 200; OK job-model-config; OK ollama-version 0.32.14; OK model-installed; `failures: 1`. HEAD (epoch 1793278348; 557b178e when the check began, a later .harness-only commit 61d5c863 by the end) is later than every server/shared commit, but the judgement here is by server/shared commit times above: stale either way.

## Routes
Authenticated GET on http://127.0.0.1:7789 (token read from ~/.phone-models/token):
- /v1/features -> 200; /v1/jobs -> 200; /v1/projects -> 200.
- M63r routes (server/src/http/featureRoutes.ts:289 `path: "/v1/features/{id}/live"`, :306 `path: "/v1/features/{id}/commentary"`), feature 4327e359-279f-42b4-a746-cb91ac6dedb1: GET .../live -> **404**; GET .../commentary -> **404**. The routes exist at HEAD but the running server does not know them (the feature itself, GET /v1/features/4327e359-..., -> 200). Further proof of staleness.
- Saved: jobs-T13.json, features-T13.json, feature-4327e359-T13.json; token grep count 0 in all three.

## Running work
- Jobs: 60 total {approved: 2, ready_for_sign_off: 57, waiting_for_you: 1}. The one waiting_for_you job (94f7e227..., waiting_for "approval", unchanged) waits for the owner and is not running.
- Features (3): 4327e359-279f-42b4-a746-cb91ac6dedb1 test-frontend-3 `paused` (waiting_for null); afee12a6-2d50-466e-8230-ebae45248827 test-frontend-2 `waiting_for_plan_approval`; 45b340bf-72ef-42cb-b8ed-6846283d4507 test-frontend `waiting_for_plan_approval`.
- **Nothing is running, queued, asking, planning, interrupted or holding the queue right now.** A job waiting for approval, a feature waiting for plan approval and a paused feature are not running work. A restart would cut off nothing.
- Versus T11-after: jobs identical (id, state, waiting_for compared for all 60). Features: the only change is the new feature 4327e359 (test-frontend-3), started by the owner after T11, now paused; the other two unchanged.
- Ollama GET http://127.0.0.1:11434/api/ps: `qwen3.8:27b` loaded (size 18251209767, context_length 32768). Recorded only; not work.

## Feature 4327e359
- GET /v1/features/4327e359-279f-42b4-a746-cb91ac6dedb1 -> 200 (feature-4327e359-T13.json): `state` "paused", `waiting_for` null, `pause_reason` "The feature model's checks did not fit the expected form 3 times: job 3 has no feature check.". The record has no `pause_choices`, `pause_step` or `pause_suggested` field (keys: checks_proposals, created_at, description, id, language, model_calls, pause_reason, project, questions, state, title, updated_at). The running (stale) server offers NO way-on choices for it.
- Disk, read-only `jq` of ~/.phone-models/features/4327e359-279f-42b4-a746-cb91ac6dedb1.json: same state "paused", same pause_reason, `pause_choices` null (absent). Nothing was edited.
- When choices appear (source at HEAD): server/src/http/featureRoutes.ts:222-228, inside the feature routes' set-up (runs once when the server builds its routes at start-up/load, not on each read): `for (const feature of store.list()) { const legacy = legacyPauseStep(feature); if (legacy) store.update(feature.id, legacy); ...}` (:225-226). So choices are written to the feature at the next server restart (start-up), then served on every read. They do not appear on read, and not before a restart.
- Which choices: server/src/jobs/featureLegacyPause.ts. `legacyPauseStep` (:44) applies since state is paused and there are no choices (:45). No `paused_job`, so not the job branch (:46). `stepOfReason` (:25-28): the reason starts with "The feature model's checks did not fit the expected form", and the record's checks_proposals each hold 4 jobs (jq: [{jobs:4},{jobs:4},{jobs:4}]), so the step is `checks_fixup`. Choices for `checks_fixup` are `TRY_CARRY_STOP` = try_again, carry_on, stop (:14, :53), suggested "try_again" (:54).
- What step 0 will show after a restart (labels in "Phone labels"): state words "Paused"; notice `Paused: The feature model's checks did not fit the expected form 3 times: job 3 has no feature check.`; red line `Writing the missing checks failed: The feature model's checks ... job 3 has no feature check.`; buttons "Try again (suggested)" and "Carry on without it"; and the always-present "Stop the feature" button (Stop is the third way on, kept as the bottom stop button, not in the pause choice list).
- Not answered, retried, stopped or changed.

## Bundle host
- `launchctl print gui/$(id -u)/com.harness.bundle-host | grep -E '^\s*(pid|runs) ='` -> `runs = 2`, `pid = 39863` (unchanged, NOT restarted).
- Last mobile/ commit: `b037878b 2026-10-29T11:01:24Z` (M63t T2).
- Manifest GET http://127.0.0.1:8081/ (expo-platform: ios) -> 200 (createdAt 2026-10-29T13:29:40Z, i.e. built from disk when asked); bundle GET (curl --max-time 180) -> 200, 4191623 bytes (T11: 4169695). Full counts in bundle-check-T13.log.
- NEW M63s/M63t markers (count in non-test mobile/src at 079263b3 = 0 -> HEAD; bundle count): `feature-progress-popup` 0->1, bundle 1; `feature-progress-close` 0->1, 1; `feature-state-button` 0->1, 1; `feature-card-state-button-` 0->1, 1; `feature-plan-no-check-` 0->1, 1; `feature-job-no-check-` 0->1, 1; `feature-question-position` 0->1, 1; `Writing the missing checks failed` 0->1, 1; `the tidy-up passed every check` 0->1, 1. (`Check your answers` also 2 in bundle but it existed on the job screen before; information only.) No new marker is 0.
- T11 markers re-counted: featureJobChecks 4; planJobChecks 4; check_jobs 10; jobs-tab-bar 1; feature-card-arrow- 1; Tap to hide its jobs 1; FR111 (M63f) 1 (all >= 1).
- Conclusion: the bundle host serves the M63s/M63t phone code without a restart. (The phone code now asks routes /live and /commentary that the stale server answers with 404.)

## Phone
- `/usr/local/bin/tailscale status | grep -i iphone-15-pro` -> `100.107.223.61  iphone-15-pro      ryandkenny1@  iOS    -` (not marked offline).

## Kits
- The m52-ts repo path is not recorded in readiness-T11.md beyond the screen heading example, so its `git status` was not run.
- `git ls-tree -r --name-only HEAD kits/typescript` -> .gitignore, README.md, biome.json, cucumber.json, features/steps/.gitkeep, kit-placeholder.test.ts, package.json, src/.gitkeep, tsconfig.json. No greet.ts, greet.feature or greet.steps.ts.
- `launchctl print gui/$(id -u)/com.harness.server | grep -c KEN_CODE_KITS_DIR` -> 0.

## Ollama
- GET /api/ps: qwen3.8:27b loaded (see Running work). Ollama version 0.32.14 (script). Not touched.

## Phone labels
Quotes verbatim from source at HEAD; helper values resolved to what the phone shows.

### a. Step 0, the stuck feature
- Reach it: ☰ menu "Projects" (ui/headerMenu.ts:23, list :31) -> Projects screen; tap the row for "test-frontend-3" (app/projects.tsx:136-139, testID `project-row-<name>`; route `{ pathname: "/jobs", params: { project } }`, ui/projectJobsRoute.ts:10-12). The Jobs screen opens on the "Features" tab (ui/jobsTabs.ts:16, :20; bar app/jobs.tsx:270).
- The Features card shows the feature's title, request, and the state words: for a paused feature "Paused" (ui/featureScreen.ts:25, via ui/featureCards.ts:127; rendered app/jobs.tsx:331-336). Tap the card's "Open feature ›" (app/jobs.tsx:390) after opening the card (hint "Tap to show its <n> jobs", ui/featureCards.ts:145-146; app/jobs.tsx:349), or the card itself, to reach the feature screen.
- Feature screen: title (app/feature/[id].tsx:193-195); state line "Paused" (ui/featureScreen.ts:25; [id].tsx:202-204); notice line `Paused: <pause_reason>` (ui/featureScreen.ts:84; [id].tsx:206-210) i.e. `Paused: The feature model's checks did not fit the expected form 3 times: job 3 has no feature check.`
- Pause block (after a restart gives the feature pause_step "checks_fixup"): a red line `Writing the missing checks failed: <reason>` (ui/featureFinish.ts:68, :76; [id].tsx:442-446, testID feature-pause-step). There is no separate heading. Way-on buttons (ui/featureFinish.ts:47-52, rendered [id].tsx:448-490): "Try again (suggested)" (:48, testID feature-try-again) and "Carry on without it" (:49, testID feature-pause-carry-on). Others ("Skip this job" :50, "Re-plan the rest" :51) only for job pauses. Before a restart (stale server) no choices are returned, so no choice buttons show, only "Stop the feature".
- Stop: button "Stop the feature" (app/feature/[id].tsx:519, testID feature-stop; shown while the feature is not done/stopped/not agreed, ui/featureFinish.ts:80-82). Confirm dialog: title "Stop this feature?" (ui/featureFinish.ts:84); message "Any job running now is stopped and thrown away. The feature branch is kept with every approved job." (:85-86); buttons "Cancel" and "Stop the feature" (destructive) ([id].tsx:171-179).
- After stopping: the screen shows the returned feature: state line "Stopped" (ui/featureScreen.ts:29); the notice goes, the "Stop the feature" button goes (canStopFeature false), no pause block (pauseChoicesView needs state paused, ui/featureFinish.ts:56). Failure text, if any, in red: testID feature-error ([id].tsx:565-569).

### b. The pop-up (M63t, FR117)
- Open: tap the feature screen's state line (TouchableOpacity, accessibilityLabel "Show progress", testID feature-state-button; app/feature/[id].tsx:196-205), or on the Features card the state words (testID feature-card-state-button-<id>; app/jobs.tsx:325-336). Works in every feature state (ui/featureProgressPopup.ts:3).
- Title/heading: NONE. The pop-up is a full-screen slide-up modal (ui/FeatureProgressPopupView.tsx:70-75, testID feature-progress-popup) with a "Close" button on top, then two scroll areas, no heading text.
- Commentary section: no label; the upper scroll area (FeatureProgressPopupView.tsx:87-93, testID feature-progress-commentary) lists the plain sentences from GET /v1/features/{id}/commentary, newest first (the server sends them newest first, the phone keeps the order: ui/featureProgressPopup.ts:59-62).
- Live-words section: no label; the lower scroll area (FeatureProgressPopupView.tsx:94-104, testID feature-progress-live). Variants (ui/featureProgressPopup.ts:46-57): model call (kind "call") two lines `Thinking: <thinking words>` and `Answer: <answer words>` (:49); running job (kind "job") the job's words alone (:51); waiting (kind "waiting") the server's plain sentence (:53); nothing before the first answer (empty). The waiting sentence text comes from the server (waitingSentence in featureRoutes.ts), not phone source.
- Refresh: every 2 s while open (`intervalMs ?? 2000`, ui/featureProgressPopup.ts:73); starts on open, stops on Close or leaving (FeatureProgressPopupView.tsx:39-67).
- Close: button "Close" (FeatureProgressPopupView.tsx:84, testID feature-progress-close; also the device back gesture, :73).
- NOTE: against the stale server these two routes answer 404, so the pop-up would show the commentary empty and live area empty (load errors are swallowed, :53-55; the poll result is not ok, :59).

### c. Projects / project creation, ☰ menu, Jobs heading, tabs (unchanged from T11; lines re-checked)
- ☰ menu in coding mode: "Projects", "Models", "Settings" (ui/headerMenu.ts:23-25, :31); no "Jobs" entry. Projects screen header "Projects" (app/_layout.tsx:88-91).
- Create form at the bottom of Projects (app/projects.tsx:159-218): name box placeholder "project-name" (:172, testID project-name-input); language options "TypeScript" and "Python" (ui/projectsScreen.ts:19-20, TypeScript chosen first, app/projects.tsx:49-51); button "Create" (:216, testID project-create). While creating the button is disabled (:213); after success no message, the name box clears and the new row appears with its name, language and "ready" (:89-92, ui/projectsScreen.ts:34-41). Failure texts: "There's already a project with that name. Pick another name." (api/errorMessages.ts:31-32); "Use only letters, numbers and dashes in the name (up to 64)." (:37-38).
- Jobs screen heading = project name (headerTitle, app/jobs.tsx:243-246, maxWidth 220 :564); no project filter row (the list header starts with the tab bar, :270); tab bar "Features" (left) then "Jobs" (right) (ui/jobsTabs.ts:20-21; rendered `JOBS_TABS.map`, app/jobs.tsx:271); opens on Features.

### d. New feature form
- Heading "New feature" (app/jobs.tsx:459); placeholder "What feature do you want?" (:474); button "Ask for feature" (:490). Empty Features tab: "No features for <project> yet." (ui/jobsTabs.ts:40; shown app/jobs.tsx:398-402, testID features-empty). Project not ready: "<project> is not ready for features yet." (ui/jobsTabs.ts:33).

### e. Question rounds (M63s, FR115)
- Position line "Question n of N", e.g. "Question 1 of 3" (ui/jobQuestionFlow.ts:41; shown app/feature/[id].tsx:217-219, testID feature-question-position), then the question text as heading (:220).
- Options: each a tappable choice showing its label, with " (suggested)" added on the suggested one: `${o.label} (suggested)` ([id].tsx:221-240, :237); a tap records the answer.
- Own answer: placeholder "Or type your own answer" ([id].tsx:253, testID feature-answer-input).
- Controls: "Next" ([id].tsx:275, testID feature-answer-next, dimmed until an answer exists); "Back" ([id].tsx:283, testID feature-question-back; shown from question 2 on, `questionView.canBack`, :277).
- Check page: heading "Check your answers" ([id].tsx:290). Each answer is a row (tappable to change): "<n> of N"-style position text (row.position), the question text, the answer label (accent colour), and "Tap to change" ([id].tsx:291-303). A send failure shows in red under the rows (:304-308). Buttons: "Back" (:314) and the one send button "Send" (:321, testID feature-answer-send); one request carries all answers (sendFeatureRound, ui/featureScreen.ts:111-122).
- "That's enough, write the plan" ([id].tsx:331-333, testID feature-enough): shown whenever a question round is waiting (`round !== null`, :325), on every question and on the check page.
- Legacy single question (no waiting_round): shown as a round of one, "Question 1 of 1" (ui/featureScreen.ts:64-72, with ui/jobQuestionFlow.ts:41).

### f. The plan screen
- Heading "The plan" ([id].tsx:341). Each job: "<number>. <title>" (:345), its request (:347), its builds-on line if any (:349).
- Job without checks: the line "no check" (lowercase, [id].tsx:356, testID feature-plan-no-check-<n>), shown for jobs in the plan's `no_check_jobs` (ui/featureJobChecks.ts:99-103); no "Checks:" line for that job.
- Job with checks: "Checks:" (:360) then one text per check: name on the first line, then Given/When/Then/And step lines (ui/featureJobChecks.ts:39-58; testID feature-plan-job-<n>-check-<i>, :366). Old plans without check_jobs: heading "Feature checks" (:375) and the plain checks text (:379).
- "Approve" ([id].tsx:386, testID feature-plan-approve). Send-back: placeholder "What should change?" (:406); button "Send back with this note" (:422, disabled while the note is empty). Too-big plan: `Too big: <reason>` (:391), "Suggested split:" (:392), lines `- <text>` (:394).

### g. Closed card and open card
- Closed: title (app/jobs.tsx:~298), arrow "▸" (ui/featureCards.ts:140, rendered jobs.tsx:~302), request limited to 2 lines (REQUEST_MAX_LINES, featureCards.ts:136), state words (e.g. "Paused", tappable for the pop-up, jobs.tsx:325-336), the checks line "<passed> of <total> checks pass" when a check run exists (featureCards.ts:128; jobs.tsx:344), the red "Job <n> of <total>: waiting for you" when the current job waits (featureCards.ts:119; jobs.tsx:338), the hint "Tap to show its <n> jobs" / "Tap to show its 1 job" (featureCards.ts:145-146; jobs.tsx:349).
- Open: arrow "▾", hint "Tap to hide its jobs" (featureCards.ts:140,145); job rows "<number>." title, state words ("Not started" featureCards.ts:84, or the job's state/outcome words), chevron "›" (jobs.tsx:~370-373); button "Open feature ›" (jobs.tsx:390).

### h. Feature screen
- Section heading "Jobs" ([id].tsx:525); row text `Job <n>: <title> — <state>` with state "Approved" / "Stuck" / "Not agreed" / "Thrown away" or "In progress" (ui/featurePlan.ts:46-51, :63); progress line if the feature has one (:526-530).
- Under each job: "no check" (lowercase, [id].tsx:545, testID feature-job-no-check-<n>) or "Checks:" (:549) and each check: first line `<check name>: <result words>` plus ` — <detail>`, then step lines (ui/featureJobChecks.ts:112-129); result words "Passes", "Fails", "Not yet runnable" (ui/featureFinish.ts:19-21); a check with no run yet shows just its name.
- Run checks block: heading "Feature checks" ([id].tsx:430) and summary line, rows `<name>: <result>` (ui/featureFinish.ts:34).
- Done: "Feature done" ([id].tsx:494); summary (the run's summary or "No feature checks were run", ui/featureFinish.ts:95); `Feature branch: <branch|unknown>` (:96); "Nothing was merged or pushed." (:97).
- Pause choices: "Try again (suggested)", "Carry on without it", "Skip this job", "Re-plan the rest" (ui/featureFinish.ts:48-51); pause step line `<step words>: <reason>` with step words "Asking questions failed", "Writing the plan failed", "Re-planning failed", "Bringing the branch up to date failed", "Making a job failed", "A job did not finish", "Writing the missing checks failed" (ui/featureFinish.ts:61-69).

### i. Job screen
- Scenario check: heading "Check these scenarios" (app/job/[id].tsx:522); "Approve" (:571, testID job-approve); "Reject" (:582, testID job-reject).
- Package request: heading "Package request" (:589); "Allow" (:599) and "Refuse" (:606). Library step request: "Allow" (:643), "Refuse" (:650).
- Sign-off: heading "Ready for sign-off" (:678); "Approve" (:736); then `Branch: <branch>` (:742-743, testID job-branch).
- Red / green / refactor on the phone: YES, shown, but only in the JOB's progress pop-up commentary (not on the job screen body, not on the feature pop-up). On the job screen the state line (accessibilityLabel "Show progress", testID job-state-button, app/job/[id].tsx:363-372) is a button only while the job is clarifying or running (ui/jobProgress.ts:11-13); it opens a pop-up whose upper area lists `jobCommentary(job)` newest first (app/job/[id].tsx:848-854; ui/jobProgress.ts:143, sort :221), with a "Close" button (:845). The stage sentences (ui/jobProgress.ts:57-70, added to the commentary at :207-210), `Task <n>` being plan index + 1:
  - `Task <n>: red, the new test fails as expected`
  - `Task <n>: red, sent back` or `Task <n>: red, sent back - <first detail line>`
  - `Task <n>: green, the checks pass and the task is committed`
  - `Task <n>: green, sent back` / `... sent back - <detail>`
  - `Task <n>: refactor, the tidy-up passed every check and was kept`
  - `Task <n>: refactor, the tidy-up failed a check and was thrown away; the green commit stands`
  - `Task <n>: refactor, nothing to tidy`
  Searched: feature pop-up (ui/FeatureProgressPopupView.tsx, ui/featureProgressPopup.ts: no stage words), server/src/jobs/featureCommentary.ts (no red/green/refactor sentences), feature screen app/feature/[id].tsx (none). These stage lines need the job record's task_stages from the M63q server code (d2f7195d), which the stale server does not have, so none would show before a restart.

Verdict: NOT READY — server stale: pid 40011 started 2026-10-28T19:32:58Z, before 19 server/shared commits, newest 7356682b 2026-10-29T10:18:36Z; not restarted, owner 2026-10-29 "Check first, don't restart"
