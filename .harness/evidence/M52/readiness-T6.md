# M52-T6 readiness (2026-10-25, ~19:55 GMT). One guarded restart of com.harness.server done; bundle host NOT restarted. Supersedes readiness-T5.md.

## Running-job check (done BEFORE the restart; read-only)
- `GET http://127.0.0.1:7789/v1/jobs` (token from ~/.phone-models/token, never printed) -> exit 0, saved jobs-before-T6.json; `grep -cF <token>` -> 0.
- 145 jobs: stuck 79, ready_for_sign_off 57, thrown_away 7, approved 1, waiting_for_you 1. queue_mode start_at_once.
- holdsQueue (server/src/jobs/jobQueue.ts:24-28, re-read): running, interrupted, stopped, or waiting_for_you with waiting_for package/library_step/task_question. Jobs holding the queue: NONE. Jobs clarifying/queued/running/interrupted/stopped: NONE.
- Only non-terminal job: bcd5b66e-abeb-477a-ba95-a428e3fe86af (m52-ts, waiting_for_you, waiting_for=answers, created 2026-10-25T07:19:01Z, updated 07:19:10Z) - does not hold the queue.
- `curl -s http://127.0.0.1:11434/api/ps` -> qwen3-coder-next:latest loaded (expires_at 2319, i.e. kept resident); no job exists that could be calling it, so no model call from a job in flight. Loaded model alone is not a running job.
- Result: clear, restart allowed.

## Restart (restart-T6.log)
- 2026-10-25 19:53:43 GMT. Old: `runs = 25`, `pid = 35877` (started Sat 24 Oct 19:09:00).
- `launchctl kickstart -k gui/$(id -u)/com.harness.server` run EXACTLY ONCE -> exit 0.
- Bounded wait: `curl --retry 28 --retry-delay 2 --retry-connrefused ... GET /v1/state` -> `200` (back by 19:53:45).
- New: `runs = 26`, `pid = 58886`, `ps -o lstart= -p 58886` -> `Sun 25 Oct 19:53:43 2026`.
- (The first attempt of the combined command was blocked by a harness hook against foreground sleep BEFORE it ran anything; the kickstart ran only in the second, successful command.)

## Server (readiness-server-T6.log / .exit)
- ~/.phone-models/job-model.json: model qwen3-coder-next:latest, num_ctx 32768, review_model qwen3.8:27b. Passed M51_JOB_MODEL=qwen3-coder-next:latest.
- `bash server/scripts/m51-readiness.sh` -> exit 0 ("failures: 0"). Key lines:
  - `OK launchd: state=running pid=58886`
  - `OK process-start: Sun 25 Oct 19:53:43 2026 (epoch 1792958023)`
  - `OK commit: HEAD 970ad7002132b87dac7d65ac8a9901710d25cb57 descends from 5f73b8d`
  - `OK started-after-head: process start 1792958023 > HEAD commit time 1792957940`
  - `OK server-reply: GET /v1/state -> 200`, `OK job-model-config ...`, `OK ollama-version: 0.32.14`, `OK model-installed: qwen3-coder-next:latest`
- Last server/ commit: `a5e39f27 2026-10-25T18:19:15Z` (M51zzzk T2); last mobile/ commit `102acfe0 19:24:53Z` (M51zzzl T2c); HEAD `970ad700 19:52:20Z`. New process (19:53:43) started AFTER all of them, so it runs the newest server code (>= 33836cb9).
- Server commits since T5 (`git log --oneline f9f17e8..33836cb9 -- server`): b9ee184b, 71529320 (M51zzzf live words); ff0269a4, edc20557, 018c2f95 (M51zzzi delete); 306e3108, a5e39f27 (M51zzzk files).
- Live GET proofs (job 763cdd49-52c0-4279-add7-67b313b9bb38, state approved):
  - `GET /v1/jobs/<id>/files` -> HTTP 200: branch ken-code/763cdd49-..., files features/job-763cdd49-....feature (+16 -0 added), features/steps/slugify.steps.ts (+28), src/slugify.test.ts (+20), src/slugify.ts (+13).
  - `GET /v1/jobs/<id>/live` -> HTTP 200: `{"in_flight":false,"step":null,"words":""}`.
  - `GET /v1/jobs/<id>/file?path=src/slugify.ts` -> HTTP 200: status added, 13 lines, kind "added" each (import slugifyLib from 'slugify'; ... export function slugify(title: string): string {...}).
  - No POST (delete) endpoint was called.

## Bundle host (bundle-check-T6.log)
- launchctl com.harness.bundle-host: `runs = 2`, `pid = 39863` (unchanged); `ps -o lstart=,command=` -> `Mon 19 Oct 18:31:35 2026  node .../mobile/node_modules/.bin/expo start --no-dev --minify --port 8081`.
- Manifest GET http://127.0.0.1:8081/ (expo-platform ios): createdAt 2026-10-25T19:53:55.303Z (request time; after last mobile commit 102acfe0 19:24:53Z). Bundle URL host ryans-mac-studio.tailc3648a.ts.net:8081. Bundle GET (curl --max-time 180) -> 200, 4,100,011 bytes (T5: 4,055,023).
- Marker counts in the served bundle (source commits in parentheses):
  - FR93 (M51zzzg 882a91a6/888c6e6a): job-state-button 1, `Show progress` 1, job-progress-popup 1, job-progress-close 1, job-progress-commentary 1, job-progress-live 1.
  - FR94 (888c6e6a): `The AI isn't writing right now.` 1, `The AI hasn't started writing yet.` 1.
  - FR95 (M51zzzh e4951926): `What should change?` 2 (scenario review box and sign-off send-back box), job-approve 1.
  - FR96 (M51zzzj 1f4fe015/a9fdde08/9a5dfc9d): job-delete 2, `Delete job` 1, job-deleted 1, `Delete this job? It will disappear` 1, `This job was deleted.` 1, jobs-delete-dead 2, jobs-delete-dead-message 1, `Delete all dead jobs` 3, `There are no dead jobs to delete.` 1, `Deleted ${count} dead jobs` 1.
  - FR97 (M51zzzl a64eac7a/6ad0b73e): job-files-changed 1, `Files changed` 5, job-file-view 1, job-file-back 1, job-file-refusal 1, `Back to files` 1, `This file is not plain text` 1, `longer than 5 000 lines` 1.
  - Re-confirmed: FR92 job-question-position 1, job-send-answers 1; FR90 jobs-filter-all 2; FR89 project-row- 1; FR85 header-menu-button 1; FR86 project-name-input 1; `A coding job is running` 1.
- Bundle host not restarted: already serving all FR93-FR97 markers (Metro builds from disk per request). Reload Expo Go on the phone so it fetches this bundle.

## Phone reachability
- `/usr/local/bin/tailscale status`: `100.107.223.61 iphone-15-pro ryandkenny1@ iOS -` (ONLINE, no offline note); `100.82.139.85 ryans-mac-studio ... macOS -`; ryans-macbook-pro offline (irrelevant).
- Host the phone loads the app from: `ryans-mac-studio.tailc3648a.ts.net:8081` (plain http); app server `https://ryans-mac-studio.tailc3648a.ts.net:8443`.

## App screens (mobile/src, file:line at HEAD)
(a) FR93/FR94 progress pop-up (app/job/[id].tsx):
- The state line under the request (:352-366) is a button (accessibilityLabel "Show progress", testID job-state-button :360-361) ONLY while the job is `clarifying` or `running` (ui/jobProgress.ts:11 progressButtonShown). In every other state it is plain text (testID job-state).
- Tapping opens a full-screen Modal (:826-860, testID job-progress-popup) with: a "Close" button at top (:836-841, testID job-progress-close; Android back also closes), then a scrolling commentary area (testID job-progress-commentary :841) with plain sentences, newest first (ui/jobProgress.ts jobCommentary, e.g. "The job was created", "The AI asked you 2 questions", "Your answers were sent", "The AI proposed the checks"), then a divider and the live window (testID job-progress-live :851) showing the AI's words as they stream (mono text).
- Between model calls the live window shows a note (ui/jobLiveWindow.ts:43-47): "The AI hasn't started writing yet. The job is <doing>." before any call was seen, or "The AI isn't writing right now. The job is <doing>." afterwards; <doing> = the stage in lower case plus ", task N of M", else "getting your questions ready" (clarifying) / "waiting for its next step". The last words stay on screen. Polled every 2 s (jobLiveWindow.ts:58).
- The pop-up closes itself when the job leaves clarifying/running (ui/jobProgressPopup.ts) or is deleted (message "This job was deleted, so it is gone.").
(b) FR95: during "Check these scenarios" (heading :515) the "What should change?" box is a multiline input (placeholder :554, testID job-reject-note) placed ABOVE the "Approve" button (:564, testID job-approve :562) and the "Reject" button (:575); the whole job screen is in a KeyboardAvoidingView (:345-348), so the keyboard does not cover the box. The Ready-for-sign-off section has the same placeholder at :754 above "Send back" (:764), with "Approve" (:729, testID signoff-approve :727) and `Branch: <name>` (:736, testID job-branch) above it.
(c) FR96 delete:
- Job screen: red "Delete job" button at the very bottom (:817-819, testID job-delete), shown when ui/jobDelete.ts canDelete: state clarifying, waiting_for_you, queued, stuck, stopped, thrown_away or not_agreed. NOT shown for running, ready_for_sign_off, approved, interrupted. (The old "Cancel job" button is gone/replaced.)
- Tap -> Alert titled "Delete this job? It will disappear from the phone. The Mac keeps its record." with buttons "Cancel" and "Delete" (ui/confirmAlert.ts, ui/jobDelete.ts:25). After deleting, the screen shows "This job was deleted." (job-deleted). If the server refuses (e.g. a waiting job that already started work) the server's sentence is shown: "This job has already started work, so it cannot be deleted now. Answer what it is waiting for, or stop or throw it away once it ends."
- Jobs screen: button "Delete all dead jobs" (app/jobs.tsx:215-219, testID jobs-delete-dead) under the project filter row. It acts on the jobs under the CURRENT filter (handleDeleteDead :140-147 passes `filter`; "All" = every project). Confirmation Alert: "Delete all dead jobs? They will disappear from the phone. The Mac keeps their records." (with a project filter: "Delete all dead jobs in <project>? ..."), buttons "Cancel" / "Delete". Report line (testID jobs-delete-dead-message :222): "Deleted N dead jobs." / "Deleted 1 dead job." / "There are no dead jobs to delete." Deleted rows leave the list at once. Dead = stuck, stopped, thrown_away, not_agreed (server/src/jobs/jobs.ts:1252).
(d) FR97 Files changed:
- Button "Files changed" (:773-775, testID job-files-changed), shown only when the job is ready_for_sign_off or approved (ui/jobChangedFiles.ts:12-16); it opens a new screen titled "Files changed" (app/job-files/[id].tsx:70,102). While loading: "Loading the changed files..." (:109). Rows (testID job-file-row-<path> :118): the path, then "+<added> −<removed>" and the word "new" for added or "deleted" for deleted files (none for modified); a file the Mac reads as not plain text is listed too. Tap a row -> whole file (testID job-file-view :88), one line per row, added lines GREEN, removed lines RED, unchanged plain text colour (a deleted file shows wholly red); the path shown on top and a "Back to files" button (:78, testID job-file-back).
- Refusals/errors (red, testID job-file-refusal :83 / job-files-error :104): "This file is not plain text, so it cannot be shown." ; "This file is longer than 5 000 lines, so it is not shown." ; "Could not load the changed files. Try again." (ui/jobChangedFiles.ts); server wording otherwise, e.g. "The job is <state>; its changed files can be seen only when it is ready for sign-off or approved." and "The job's branch is no longer there, so its files cannot be shown."
(e) Re-confirmed labels (line drift since T5 in brackets):
- "Projects are in Ken Code." projects.tsx:104 (same); "Jobs are in Ken Code." jobs.tsx:153 (T5 140, +13).
- ☰ menu: ui/HeaderMenuView.tsx testID header-menu-button :36, accessibilityLabel "Menu", glyph ☰; items ui/headerMenu.ts (Projects :23, Jobs, Models, Settings, Chats).
- Projects form: placeholder "project-name" projects.tsx:172 (testID project-name-input :176), languages "TypeScript"/"Python", "Create" :216 (testID project-create :214). Project row tap -> Jobs for it: row testID project-row-<name> :139.
- Jobs filter: `useState(ALL_PROJECTS)` jobs.tsx:67 (T5 64), starts "All" (ui/jobsProjectFilter.ts:12, testID jobs-filter-all :23), then one button per project (jobs-filter-<name>); empty sentence "No jobs for <project> yet." (testID jobs-filter-empty jobs.tsx:178).
- New job form: project choice testID job-project-<name> jobs.tsx:276, request placeholder "What do you want changed?" :299, "Create" :315 (testID job-create :313).
- FR92 (job/[id].tsx): "Or type your own answer" :434, "Back" :460/:491, "Check your answers" :467, "Tap to change" :478, "Send" :498 (testID job-send-answers :496), position text "Question n of N".
- Scenarios: "Check these scenarios" :515, "Approve" :564, "What should change?" :554, "Reject" :575. "Package request" :582, "Allow" :592, "Refuse" :599. Library step Allow :636, Refuse :643. "Ready for sign-off" heading :671, sign-off "Approve" :729, `Branch: <name>` :736, "Send back" :764. (All shifted since T5 by FR93-FR97; text unchanged.)
- Chat refusal text unchanged: api/errorMessages.ts:65 "A coding job is running — wait for it or stop it", shown via chat.tsx:310 Alert.alert("Error", ...).

## Jobs/projects after (jobs-after-T6.json, projects-after-T6.json; token not in either, grep -cF -> 0)
- queue_mode `start_at_once`. 145 jobs: stuck 79, ready_for_sign_off 57, thrown_away 7, approved 1, waiting_for_you 1. NOTHING holds the queue (a new job starts at once).
- Projects: m51-ts (typescript, ready), m51-py (python, ready), m52-ts (typescript, ready, /Users/ryankenny/Projects/ken-code/m52-ts) - REUSE m52-ts.
- m52-ts jobs (2):
  - 763cdd49-52c0-4279-add7-67b313b9bb38 (redo #3), state APPROVED (the owner approved it), created 2026-10-25T10:25:58Z, has a worktree/branch. FR96: NOT deletable (approved); not dead. It is the job whose Files changed list is live (4 files).
  - bcd5b66e-abeb-477a-ba95-a428e3fe86af (07:19 job), state waiting_for_you, waiting_for answers, created 2026-10-25T07:19:01Z, no worktree. FR96: deletable (not started, no worktree; deleting cancels it first). Not "dead" (waiting_for_you is not in stuck/stopped/thrown_away/not_agreed), so "Delete all dead jobs" would NOT delete it.
- Dead jobs across ALL projects (what "Delete all dead jobs" deletes under the "All" filter): 86 (stuck 79 + thrown_away 7; no stopped/not_agreed); m51-ts 49, m51-py 37, m52-ts 0. Under filter m52-ts it would report "There are no dead jobs to delete."
- Warning for the phone steps: do not press "Delete all dead jobs" under "All" unless losing those 86 phone-visible records is intended (the Mac keeps them, but they disappear from the phone).

Verdict: READY
(iPhone online. Reload Expo Go to get the current bundle. The old 07:19 m52-ts job does not hold the queue.)
