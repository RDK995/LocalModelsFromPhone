# M52-T7 readiness (2026-10-26, ~11:55 GMT). READ-ONLY: nothing restarted, no non-GET request. Supersedes readiness-T6.md.

## Server (readiness-server-T7.log / .exit)
- Job model: ~/.phone-models/job-model.json = {"model": "qwen3-coder-next:latest", "num_ctx": 32768, "review_model": "qwen3.8:27b"}. Passed M51_JOB_MODEL=qwen3-coder-next:latest.
- `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` -> exit 1 ("failures: 1"). The ONLY failure is the expected one:
  - `FAIL started-after-head: process start 1792958023 not after HEAD commit time 1793015683` (HEAD 55c6fcc4 is a .harness-only commit at 2026-10-26T11:54:43Z).
  - `OK launchd: state=running pid=58886`, `OK process-start: Sun 25 Oct 19:53:43 2026`, `OK commit: HEAD 55c6fcc4... descends from 5f73b8d`, `OK server-reply: GET /v1/state -> 200`, `OK job-model-config ... model=qwen3-coder-next:latest num_ctx=32768`, `OK ollama-version: 0.32.14`, `OK model-installed: qwen3-coder-next:latest in /api/tags`.
- launchctl com.harness.server: `runs = 26`, `pid = 58886` (unchanged since T6), started Sun 25 Oct 19:53:43 2026 (= 2026-10-25T19:53:43Z).
- `git log -1 -- server`: a5e39f27 2026-10-25T18:19:15Z. `-- shared`: 306e3108 2026-10-25T18:17:27Z. `-- . ':!.harness'`: 22c1926a 2026-10-26T10:55:52Z. HEAD 55c6fcc4 2026-10-26T11:54:43Z.
- Non-.harness commits after process start (`git log --since=2026-10-25T19:53:43Z --name-only -- . ':!.harness'`): only 22c1926a and 8fa06bad, and every file is under mobile/ (jobs.tsx, ui/jobsProjectFilter.ts, ui/projectJobsRoute.ts and mobile tests). NO server/ or shared/ or other non-mobile change.
- Conclusion: the running server (started 19:53:43, after the last server/ 18:19:15 and shared/ 18:17:27 commits) runs code identical to HEAD's server/ and shared/. No restart needed.

## Bundle host (bundle-check-T7.log)
- launchctl com.harness.bundle-host: `runs = 2`, `pid = 39863` (unchanged); `ps -o lstart=,command=` -> `Mon 19 Oct 18:31:35 2026  node /Users/ryankenny/Projects/CodingHarnessv2/mobile/node_modules/.bin/expo start --no-dev --minify --port 8081`. Started long before 8fa06bad and 22c1926a (Metro builds from disk per request; same as T6).
- Manifest GET http://127.0.0.1:8081/ (expo-platform ios): createdAt 2026-10-26T11:55:40.104Z (request time) > 22c1926a 10:55:52Z > 8fa06bad 09:26:17Z. Bundle URL host ryans-mac-studio.tailc3648a.ts.net:8081. Bundle GET (curl --max-time 180) -> 200, 4,099,322 bytes.
- FR99 markers (from `git show 22c1926a -- mobile/src`): `Pick a project to start a job` 1, `job-new-message` 1, `is not ready for jobs yet` 1; still present `What do you want changed?` 1, `job-request-input` 1, `job-create` 2. OLD project-row marker `job-project-` (removed by 22c1926a) -> 0 (ABSENT, as expected).
- FR98 (from `git show 8fa06bad`): jobs-delete-dead 2, jobs-delete-dead-message 1, `Delete all dead jobs` 3 existed before FR98 so prove nothing alone. No literal unique to the new layout survives minification (style names link/linkText are minified away; `textDecorationLine` 8 is generic). FR98 is therefore inferred: bundle built from disk at 11:55 (after 8fa06bad) and 8fa06bad is an ancestor of 22c1926a, whose FR99 markers are present in the same file jobs.tsx.
- Re-confirmed: FR93 job-state-button 1, `Show progress` 1, job-progress-popup/close/commentary/live 1 each; FR94 `The AI isn't writing right now.` 1, `The AI hasn't started writing yet.` 1; FR95 `What should change?` 2, job-approve 1; FR96 job-delete 2, `Delete job` 1, job-deleted 1, `Delete this job? It will disappear` 1, `This job was deleted.` 1, `There are no dead jobs to delete.` 1, `Deleted ${count} dead jobs` 1; FR97 job-files-changed 1, `Files changed` 5, job-file-view/back/refusal 1 each, `Back to files` 1, `This file is not plain text` 1, `longer than 5 000 lines` 1; FR92 job-question-position 1, job-send-answers 1; FR90 jobs-filter-all 2; FR89 project-row- 1; FR85 header-menu-button 1; FR86 project-name-input 1, job-request-input 1; `A coding job is running` 1.
- Bundle host serves the phone code through M51zzzn. No restart needed. Reload Expo Go on the phone to fetch it.

## Phone reachability
- `/usr/local/bin/tailscale status`: `100.107.223.61 iphone-15-pro ryandkenny1@ iOS -` (ONLINE); `100.82.139.85 ryans-mac-studio ... macOS -`; ryans-macbook-pro offline (irrelevant).
- App is loaded from http://ryans-mac-studio.tailc3648a.ts.net:8081; app server https://ryans-mac-studio.tailc3648a.ts.net:8443.

## App screens (mobile/src, file:line at HEAD)
(a) FR98 Delete all dead jobs (app/jobs.tsx):
- Now a SMALL underlined link (accessibilityRole "link", testID jobs-delete-dead, label "Delete all dead jobs", style link/linkText 14 px) in the list's footer (ListFooterComponent :222-238), i.e. after the LAST job row; it is in the footer so it also shows when the filter has no jobs (under the "No jobs for <project> yet." sentence). Result line testID jobs-delete-dead-message :233 under it.
- Handler handleDeleteDead :134-141 acts on the current filter. Confirmation (ui/jobDelete.ts:80): "Delete all dead jobs? They will disappear from the phone. The Mac keeps their records." (with a project filter: "Delete all dead jobs in <project>? ..."), buttons "Cancel"/"Delete". Results (ui/jobDelete.ts:84-85): "There are no dead jobs to delete." / "Deleted 1 dead job." / "Deleted N dead jobs." Dead = stuck, stopped, thrown_away, not_agreed.
(b) FR99 New job (app/jobs.tsx): the "New job" heading :255 is at the bottom of the Jobs screen (the Jobs screen is the ☰ menu -> Jobs, or a tap on a project row). It has NO project row. `const target = newJobTarget(filter, projects, readyProjectChoices(projects))` :113 (ui/jobsProjectFilter.ts:52-57): uses the Jobs filter's project when that project is ready (form shown :256); on "All" shows only the sentence "Pick a project to start a job" (testID job-new-message, ui/jobsProjectFilter.ts:41); on a listed project that is not ready shows "<project> is not ready for jobs yet."; request box placeholder "What do you want changed?" :270 (testID job-request-input), button "Create" :286 (testID job-create :284).
(c) Re-confirmed (no drift unless noted; T6 numbers in brackets):
- "Projects are in Ken Code." projects.tsx:104; "Jobs are in Ken Code." jobs.tsx:147 (T6 153, drift -6 from FR98/FR99).
- ☰ menu: ui/HeaderMenuView.tsx testID header-menu-button :36, accessibilityLabel "Menu".
- Projects form: placeholder "project-name" projects.tsx:172, testID project-name-input :176, "Create" :216 (testID project-create :214); project row tap (FR89) testID project-row-<name> :139.
- Jobs filter: useState(ALL_PROJECTS) jobs.tsx:67, starts "All" (ui/jobsProjectFilter.ts:12, testID jobs-filter-all :23), then jobs-filter-<name> buttons; no-jobs sentence "No jobs for <project> yet." (ui/jobsProjectFilter.ts:38, testID jobs-filter-empty jobs.tsx:171, T6 178).
- FR92 (app/job/[id].tsx, all unchanged): "Or type your own answer" :434, "Back" :460/:491, "Check your answers" :467, "Tap to change" :478, "Send" :498 (testID job-send-answers :496), "Question n of N".
- FR93/94: "Show progress" :360 (testID job-state-button :361), popup job-progress-popup :828, job-progress-close :836, job-progress-commentary :841, job-progress-live :851 (notes "The AI isn't writing right now." / "The AI hasn't started writing yet." in ui/jobLiveWindow.ts).
- FR95: "Check these scenarios" :515, "What should change?" :554 (job-reject-note :557) above "Approve" :564 (job-approve :562) and "Reject" :575; sign-off "What should change?" :754, "Send back" :764.
- "Package request" :582, "Allow" :592, "Refuse" :599; library step Allow :636, Refuse :643; "Ready for sign-off" :671, sign-off "Approve" :729 (signoff-approve :727), `Branch: <name>` :736 (job-branch :735).
- FR96: "Delete job" :819 (job-delete :817); prompt ui/jobDelete.ts:22 "Delete this job? It will disappear from the phone. The Mac keeps its record."; "This job was deleted." (job-deleted :229).
- FR97: "Files changed" button :775 (job-files-changed :773); screen app/job-files/[id].tsx titles :70/:102, "Loading the changed files..." :109, "Back to files" :78.
- Chat refusal: api/errorMessages.ts:65 "A coding job is running — wait for it or stop it".

## Jobs/projects before (jobs-before-T7.json, projects-before-T7.json; GET exit 0 both; `grep -cF <token>` -> 0 in both)
- queue_mode `start_at_once`. 58 jobs visible: ready_for_sign_off 57, approved 1. NOTHING holds the queue (holdsQueue server/src/jobs/jobQueue.ts:24-28 re-read: running, interrupted, stopped, or waiting_for_you with package/library_step/task_question). No clarifying/queued/running jobs.
- The owner's 2026-10-26 clean-up shows: T6 had 145 jobs (79 stuck, 7 thrown_away, 1 waiting_for_you); those 87 are gone from the list (dead jobs deleted, and the 07:19 job bcd5b66e is no longer listed - deleted; no deletion mark field is exposed in the job list). The phone no longer has dead jobs, so "Delete all dead jobs" would report "There are no dead jobs to delete."
- Ollama `/api/ps`: only qwen3-coder-next:latest loaded (expires_at 2319, kept resident); no job exists that could be calling it. Nothing in flight.
- Projects: m51-ts (typescript, ready), m51-py (python, ready), m52-ts (typescript, ready, /Users/ryankenny/Projects/ken-code/m52-ts) - REUSE m52-ts.
- m52-ts jobs: ONLY 763cdd49-52c0-4279-add7-67b313b9bb38, state approved, created 2026-10-25T10:25:58.421Z, updated 11:55:42Z (hint: approved job; not deletable). 07:19 job bcd5b66e is not listed.

Verdict: READY
(Server runs code identical to HEAD's server/ and shared/; bundle host serves FR85-FR99; iPhone online; nothing holds the queue. The m51-readiness.sh started-after-head FAIL is only because HEAD is a .harness-only commit. Reload Expo Go before step 0.)
