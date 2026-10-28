# M64-T4 read-only readiness re-check after M63a-M63c (2026-10-28, HEAD c606fcdc)

Nothing was restarted, written to or changed. Only GET requests; token never printed.

## Server
- `launchctl print gui/$(id -u)/com.harness.server | grep -E '^\s*(pid|runs|state) ='` -> `state = running`, `runs = 27`, `pid = 27960` (exit 0).
- `ps -o lstart= -p 27960` -> `Tue 27 Oct 17:59:58 2026` (= 2026-10-27T17:59:58Z, same as T2's kickstart time).
- `git log -3 --format='%h %cI %s' -- server shared`:
  - `0ccba4b9 2026-10-28T05:16:26Z` M63c T4: jobsSplitReplay04 race fix (test-only)
  - `c815700c 2026-10-27T21:23:19Z` M63a T1: delete all dead jobs leaves feature jobs (FR110)
  - `c7e51923 2026-10-27T15:11:00Z` M60 T4: re-plan the rest (FR106)
- Process start (17:59:58Z) is AFTER c7e51923 (15:11:00Z) and BEFORE c815700c (21:23:19Z) and 0ccba4b9 (05:16:26Z). So the server LACKS two server/ commits:
  - `c815700c` M63a T1 (FR110): `git show --stat` -> changes running code `server/src/jobs/jobs.ts` (5 lines: `deleteDead` filter adds `&& !j.feature`, jobs.ts:1333) plus test `server/src/http/jobsDelete.test.ts`. Effect of the missing change: on the running server POST /v1/jobs/delete-dead (the "Delete all dead jobs" link) would also delete dead FEATURE jobs (stuck/stopped/thrown_away/not_agreed). Nothing else differs.
  - `0ccba4b9` M63c T4: test-only (`server/src/http/jobsSplitReplay04.test.ts`); no running code. No shared/ commit after c7e51923.
- `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` (model from ~/.phone-models/job-model.json: qwen3-coder-next:latest, num_ctx 32768) -> exit 1 (readiness-T4-server.exit = 1), `failures: 1`; log readiness-T4-server.log. OK lines: launchd running pid=27960; process-start; commit (HEAD descends from 5f73b8d); server-reply GET /v1/state -> 200; job-model-config; ollama-version 0.32.14; model-installed. Only failure: `FAIL started-after-head: process start 1793123998 not after HEAD commit time 1793166787` (HEAD is later than the start; the real cause is the c815700c server change above, the 0ccba4b9 one is test-only).
- Controls (authenticated GET): /v1/state 200, /v1/features 200 (`{"features":[]}`), /v1/jobs 200, /v1/projects 200.

## Restart impact (facts only; no restart done)
- Saved jobs-T4.json and features-T4.json; token occurrences: 0 in each (grep -c).
- Jobs: 60 total = ready_for_sign_off 57, approved 2, waiting_for_you 1. Features: none (`{"features":[]}`).
- Nothing running, queued, interrupted or holding the queue. Job 94f7e227-ab7a-488d-8fb9-4987fed36d7c: state `waiting_for_you`, waiting_for `approval` (unchanged since T2).
- What a restart does: server/src/jobs/jobs.ts:637-668 `recover()` (called at jobs.ts:588): a `running` job, or a `waiting_for_you` job waiting for `package`, `library_step` or `task_question`, becomes `interrupted` (event "The server restarted..."); every other job, including `waiting_for_you`/`approval` like 94f7e227, is left unchanged (comment jobs.ts:635-636). A queued job is not touched by recover(); an interrupted job holds the queue until resumed/thrown away (jobs.ts:984-985). With today's data a restart would change no job.
- Features: no recovery code for features. server/src/jobs/featureStore.ts is a plain one-file-per-feature store (`~/.phone-models/features/<id>.json`, featureStore.ts:1-2, :143-153); grep for restart/recover/startup in featureStore.ts and the feature* files finds nothing, so a restart does not touch feature records (there are none now). A feature mid-run at restart time would keep its saved state but its jobs would go through recover() as above.

## Bundle host
- `launchctl print gui/$(id -u)/com.harness.bundle-host | grep -E '^\s*(pid|runs) ='` -> `runs = 2`, `pid = 39863` (unchanged, not restarted). Program: `/opt/homebrew/bin/bun x expo start --no-dev --minify --port 8081`, working directory `/Users/ryankenny/Projects/CodingHarnessv2/mobile`: Metro builds from the files on disk when the bundle is requested (as in T1/T2).
- Manifest GET http://127.0.0.1:8081/ (expo-platform: ios) -> 200, createdAt 2026-10-28T06:23:28.891Z (request time). Bundle GET (curl --max-time 180) -> 200, 4155843 bytes (T2: 4140625; bigger, consistent with the new code).
- Last mobile commit: `aea7f04e 2026-10-27T22:14:14Z` (M63c T2); `git log -3 -- mobile`: aea7f04e, bfad72d9 (M63c T1), 4ccdeb8b (M63b T2). Bundle built after all of them.
- Marker grep counts in the served bundle (bundle-check-T4.log), with source commit:
  - `jobs-tab-features` 1, `jobs-tab-jobs` 1 (mobile/src/ui/jobsTabs.ts; M63b T1 81ca7f6d)
  - `No single jobs yet.` 1, `Pick a project to start a feature` 1, `No features yet.` 1 (jobsTabs.ts; M63b T1 81ca7f6d)
  - `What feature do you want?` 1 (app/jobs.tsx; M63b T2 4ccdeb8b)
  - `feature-card-toggle-` 1, `feature-card-open-` 1 (app/jobs.tsx; M63c T2 aea7f04e)
  - `Open feature` 1 (`Open feature ›` - the chevron is escaped in the minified file, so the literal `Open feature ›` counts 0; M63c T2 aea7f04e)
  - `Ask for feature` 1, `Delete all dead jobs` 3 (older markers still present)
- Result: the bundle host serves the M63b and M63c phone code. No restart of the bundle host needed.

## Phone
- `/usr/local/bin/tailscale status | grep iphone` -> `100.107.223.61  iphone-15-pro  ryandkenny1@  iOS  -` (listed, not marked offline).

## Project m52-ts
- `git status --short` -> empty; current branch `main`; branches: main, ken-code/763cdd49-52c0-4279-add7-67b313b9bb38, ken-code/d87a1ed7-19ae-4312-9dcd-dac33f1c4e37. No ken-code/feature-*.

## Ollama
- GET /api/ps: one model loaded, `aratan/qwen3.7-abliterated-35b-q4:latest` (23.7 GB). Different from T2 (qwen3.8:27b). Record only; no job running.

## Phone labels (all from mobile/src, verbatim)

### (a) Jobs screen tabs
- mobile/src/ui/jobsTabs.ts:17-20 `JOBS_TABS`: first `{label: "Features", testID: "jobs-tab-features"}`, second `{label: "Jobs", testID: "jobs-tab-jobs"}`. Drawn in order by app/jobs.tsx:269-292 (second row of chips, under the project chips).
- Features is on the LEFT. The screen always opens on Features: jobsTabs.ts:14 `INITIAL_JOBS_TAB = "features"`, jobs.tsx:93 `useState<JobsTab>(INITIAL_JOBS_TAB)`; the chosen tab is not stored.

### (b) Features tab
- Project filter: yes, shown on both tabs (jobs.tsx:243-266, first row). Chips: `All` (jobsProjectFilter.ts:12,23, testID jobs-filter-all) then one chip per project, labelled with the project name, e.g. `m52-ts` (jobsProjectFilter.ts:24). Tap a chip to pick it (jobs.tsx:256 `setFilter`); starts on `All` (jobs.tsx:92).
- New-feature form (jobs.tsx:437-480): heading `New feature` (:439); box placeholder `What feature do you want?` (:454, testID feature-description-input); button `Ask for feature` (:470, testID feature-create).
- No project / All picked: no box or button; the text `Pick a project to start a feature` (jobsTabs.ts:27 NEW_FEATURE_PICK_PROJECT_MESSAGE, shown jobs.tsx:473-477). A listed project that is not ready: `<name> is not ready for features yet.` (jobsTabs.ts:33).
- Empty tab text: `No features yet.` (All) or `No features for <project> yet.` (jobsTabs.ts:38-41).

### (c) A feature card (mobile/src/ui/featureCards.ts; drawn app/jobs.tsx:294-376)
- Closed card shows (all inside the tappable header, jobs.tsx:300-336): title (the feature title, or its description if no title yet; featuresList.ts:33); the project name only when filter is All (featureCards.ts:~118, jobs.tsx:309); a progress bar of one segment per planned job (done / running / not started, featureCards.ts:112-116); status words from featureStateLabel (ui/featureScreen.ts:11-31): `Asking questions`, `Waiting for you`, `Planning`, `Waiting for plan approval`, `Running, <progress>` or `Running`, `Paused`, `Done`, `Stopped`, `Not agreed`; checks wording `<passed> of <total> checks pass` (featureCards.ts:127; note: NO word "feature" here; only once a check run exists); and, when the current job waits for you, `Job <n> of <m>: waiting for you` (featureCards.ts:~123).
- Cards start closed every time the screen opens (featureCards.ts:34 `INITIAL_OPEN_CARDS`, jobs.tsx:99). Tap the card header to open/close (jobs.tsx:299-304).
- Open card shows (jobs.tsx:337-374): one row per planned job `Job <n>: <job title>` (jobs.tsx:352) with the state under it in the job's own words (`JOB_STATE_LABELS`, ui/jobsScreen.ts:22-34: Clarifying, Waiting for you, Queued, Running, Stuck, Ready for sign-off, Approved, Stopped, Interrupted, Not agreed, Thrown away) or, once the poll has no live job, `Approved`/`Stuck`/`Not agreed`/`Thrown away`/`Started` (featureCards.ts:61-66,76); a job not yet started shows `Not started`. Then the button text `Open feature ›` (jobs.tsx:371, testID feature-card-open-<id>).
- Tapping a job row: started job -> opens that job's screen `/job/<jobId>` (jobs.tsx:342-344); not-started job -> opens its plan in place: the job's request text and `Builds on: nothing` or `Builds on: Job 1, Job 2` (featureCards.ts:54-56, jobs.tsx:357-362). `Open feature ›` opens the feature screen `/feature/<id>` (jobs.tsx:367).

### (d) Jobs tab
- Lists single jobs only: `toJobRows(singleJobsOnly(filterJobsByProject(...)))` (jobs.tsx:215); `singleJobsOnly` keeps jobs with `feature === undefined` (jobsTabs.ts:23-25), so feature jobs are NOT in it. Each row: project name, the request (2 lines), and the state word (jobs.tsx:424-437). Empty: `No single jobs yet.` / `No single jobs for <project> yet.` (jobsTabs.ts:44-47).
- New-job form (jobs.tsx:482-522): heading `New job` (:484); placeholder `What do you want changed?` (:499); button `Create` (:515). With All picked: `Pick a project to start a job` (jobsProjectFilter.ts:41); not-ready project: `<name> is not ready for jobs yet.` (:55).
- Link at the bottom of this tab only: `Delete all dead jobs` (jobs.tsx:410).

### (e) Feature screen labels (mobile/src/app/feature/[id].tsx and ui/*; unchanged since ea2dd388, before M63a-M63c: `git diff --stat ea2dd388 HEAD` on those files is empty)
- `Ask for feature` - app/jobs.tsx:470 (same text, same button, now on the Features tab).
- `Send answer` - feature/[id].tsx:203; `That's enough, write the plan` - feature/[id].tsx:211.
- `The plan` - feature/[id].tsx:221; `Feature checks` - feature/[id].tsx:234 and :286; `Approve` - feature/[id].tsx:242; `What should change?` - feature/[id].tsx:262 (placeholder).
- `Job n` rows: `Job <n>: <title> — <state>` - ui/featurePlan.ts:64.
- `n of m feature checks pass` - server text, server/src/jobs/featureChecks.ts:54 (shown at feature/[id].tsx:287-289 via ui/featureFinish.ts:30). Unchanged.
- `Try again (suggested)`, `Skip this job`, `Re-plan the rest` - ui/featureFinish.ts:48-50. Unchanged.
- `Feature done` - feature/[id].tsx:334; `Feature branch: <branch>` - ui/featureFinish.ts:77; `Nothing was merged or pushed.` - ui/featureFinish.ts:78. Unchanged.
- Nothing changed. Only difference to remember: the Jobs-screen card line says `<passed> of <total> checks pass` (no word "feature"), the feature screen says `<n> of <m> feature checks pass`.

## Summary of what the running system lacks
- Server pid 27960 lacks c815700c (M63a FR110, changes running code: "Delete all dead jobs" would also delete dead feature jobs) and 0ccba4b9 (test-only). Bundle host serves all M63b/M63c phone code.
- Impact for the M64 run: AC106/AC107-style phone steps work. Only FR110 (delete-all skipping feature jobs, AC108 server part) is not live. A server restart (`launchctl kickstart -k gui/$(id -u)/com.harness.server`, needs the owner's OK) would load it and, with current data, changes no job (nothing running/queued; 94f7e227 stays waiting for approval).

Verdict: NOT READY — com.harness.server (pid 27960) predates c815700c (M63a, FR110: delete-all-dead would still delete feature jobs); one restart of com.harness.server only (not the bundle host) would fix it, and needs the owner's OK; if the owner does not use "Delete all dead jobs" during the run, everything else is ready.
