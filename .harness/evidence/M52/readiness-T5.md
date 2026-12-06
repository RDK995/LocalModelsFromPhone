# M52-T5 readiness (2026-10-25, ~09:25Z, read-only; nothing restarted, GET requests only). Supersedes T3 readiness-T3.md.

## Server
- ~/.phone-models/job-model.json: model qwen3-coder-next:latest, num_ctx 32768, review_model qwen3.8:27b. Passed M51_JOB_MODEL=qwen3-coder-next:latest.
- `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh > readiness-server-T5.log` -> exit 1 (readiness-server-T5.exit = 1), "failures: 1". Key lines:
  - `OK launchd: state=running pid=35877`
  - `OK process-start: Sat 24 Oct 19:09:00 2026 (epoch 1792865340)`
  - `OK commit: HEAD 4cfa838dc8cdfc41487e09f67a99634469aef020 descends from 5f73b8d`
  - `FAIL started-after-head: process start 1792865340 not after HEAD commit time 1792920178` (EXPECTED: HEAD 4cfa838 is a later .harness-only commit)
  - `OK server-reply: GET /v1/state -> 200`; `OK job-model-config: ... model=qwen3-coder-next:latest num_ctx=32768`; `OK ollama-version: 0.32.14`; `OK model-installed: qwen3-coder-next:latest in /api/tags`
- launchctl com.harness.server: `runs = 25`, `pid = 35877` (same process as T3, not restarted). `ps -o lstart= -p 35877` -> `Sat 24 Oct 19:09:00 2026`.
- `git log -1 --format='%H %cI' -- server` -> `d69984465db0a41a684622fc538c168685cdc1fc 2026-10-24T17:16:17+01:00` (before process start).
- `git log -1 --format='%H %cI' -- . ':!.harness'` -> `bebea07db7f90e2cc31478838e1fc8378aa8cea0 2026-10-25T09:00:07Z` (M51zzze T2, a mobile test).
- `git log --since='2026-10-24 19:09:00 +0100' --name-only -- . ':!.harness' ':!mobile'` -> NO commits, NO files (exit 0).
- Judgement: YES, the server runs code identical to HEAD's server/ (and all shared non-mobile code). It already contains everything except mobile-only commits (M51zzzd/M51zzze change only mobile/). It started after M51zzy's last server commit; f9f17e8 changed no server code. No restart needed (none done).

## Bundle host
- launchctl com.harness.bundle-host: `runs = 2`, `pid = 39863` (unchanged). `ps -o lstart=,command= -p 39863` -> `Mon 19 Oct 18:31:35 2026  node /Users/ryankenny/Projects/CodingHarnessv2/mobile/node_modules/.bin/expo start --no-dev --minify --port 8081`.
- mobile/ commits after that start: all of the M51zz* mobile commits incl. 36ac1fe (07:01:46Z), 55c4d7d (08:59:15Z), bebea07 (09:00:07Z). The process is older than them, but Metro builds from disk per request.
- GET `http://127.0.0.1:8081/` (expo-platform: ios) -> manifest createdAt `2026-10-25T09:23:19.063Z` (generated at request time; after 55c4d7d's 08:59:15Z). Bundle URL host `ryans-mac-studio.tailc3648a.ts.net:8081`. GET bundle (curl --max-time 180) -> 200, 4055023 bytes (T3: 4044838; the 10 KB growth fits FR92). Bundle not saved. Evidence: bundle-check-T5.log.
- Counts in the served bundle (literal strings; source from `git show 55c4d7d` / `36ac1fe`):
  - FR92 (job/[id].tsx, jobQuestionFlow.ts): `job-question` 4, `job-question-position` 1, `job-answer-next` 1, `job-question-back` 2 (question page + check page), `job-answers-check` 1, `job-answers-change-` 1, `job-send-answers` 1, `Check your answers` 1, and the literal `` `Question ${step + 1} of ${total}` `` present.
  - M51zzzd (36ac1fe): the marker survives (bundle is not mangled for these): `loadProjectsWithToken` 4 and the text `loadProjectsWithToken(client, getToken)` and `client.setToken(token)` appear in the bundle.
  - FR90: `jobs-filter-all` 2, `No jobs for ` 1. FR89: `project-row-` 1. FR91: `createTappedEmpty` 3, `Use only letters, numbers and dashes` 1. FR85: `header-menu-button` 1. FR86: `project-name-input` 1, `job-request-input` 1. `A coding job is running` 1.
- Conclusion: the bundle host SERVES the FR92, M51zzzd, FR85, FR86, FR89, FR90 and FR91 code. No restart needed (none done). Reload Expo Go on the phone so it fetches this bundle (a phone session open since earlier would still hold the old one).

## Phone reachability
- `/usr/local/bin/tailscale status`: `100.107.223.61 iphone-15-pro ryandkenny1@ iOS -` (no offline note: ONLINE); `100.82.139.85 ryans-mac-studio ... macOS -`.
- Host the phone loads the app from: `ryans-mac-studio.tailc3648a.ts.net:8081` (manifest bundle URL, plain http); app server `https://ryans-mac-studio.tailc3648a.ts.net:8443`.

## App screens (mobile/src, file:line at HEAD)
(a) FR92 question flow, app/job/[id].tsx (shown when state is waiting for you with questions; `questionView` :238 is null if the job has no pending questions):
- One question page (testID job-question :289): position text (testID job-question-position :290) = `Question 1 of N` (ui/jobQuestionFlow.ts:`positionText`, "Question ${step+1} of ${total}"), then the question text as heading :293, then one button per option (testID job-option-<q>-<o> :307; suggested one reads "<label> (suggested)"). Tapping an option records it and moves straight to the next question (no Next needed). Or type in the box, placeholder "Or type your own answer" :326 (testID job-answer-input-<q>), then tap "Next" :344 (testID job-answer-next; dimmed/disabled while the box is empty). Typed text wins over a tap.
- "Back" :352 (testID job-question-back) appears from question 2 on (canBack = step >= 1). Back keeps earlier answers (typed text stays in the box; a tapped option shows highlighted).
- After the last question: check page, heading "Check your answers" :359 (testID job-answers-check). One row per question (testID job-answers-change-<n>, :365): "Question n of N", the question text, the answer chosen (with " (suggested)" if so), and "Tap to change" (:369-ish). Tap a row to jump back to that question and change it. Buttons "Back" :383 (back to last question) and "Send" :390 (testID job-send-answers) which sends all answers in one request. A failed Send keeps the check page and shows the error (testID job-answers-error :374).
- No questions: questionView is null, so none of this shows; the job screen shows its normal state line/other sections (no question block, no Send).
(b) Re-confirmed labels (line drift since T3 noted):
- Mode: "Projects are in Ken Code." projects.tsx:104; "Jobs are in Ken Code." jobs.tsx:140 (T3: 143, drift -3).
- ☰ menu: ui/HeaderMenuView.tsx accessibilityLabel "Menu" :37, testID header-menu-button, glyph ☰; rendered conversations.tsx:128, chat.tsx:378 (unchanged). ui/headerMenu.ts:23-27: "Projects", "Jobs", "Models", "Settings", "Chats" (Ken Code conversations menu: Projects, Jobs, Models, Settings).
- Projects create form: name box placeholder "project-name" projects.tsx:172 (testID project-name-input :176), language buttons "TypeScript"/"Python" ui/projectsScreen.ts:21-22, "Create" :216 (testID project-create :214), warning testID project-create-error :206. Name warning text: "Use only letters, numbers and dashes in the name (up to 64)." api/errorMessages.ts:38.
- FR89 project row tap: projects.tsx:138 `router.push(jobsRouteForProject(item.name))`, testID `project-row-<name>` :139.
- FR90 Jobs filter: `useState<ProjectFilter>(ALL_PROJECTS)` jobs.tsx:64 (starts "All"); label "All" ui/jobsProjectFilter.ts:12 (testID jobs-filter-all); project buttons testID jobs-filter-<name>; empty sentence ui/jobsProjectFilter.ts:38 `No jobs for ${filter} yet.` (testID jobs-filter-empty jobs.tsx:165).
- New job form: heading "New job" jobs.tsx:235; project choice buttons testID job-project-<name> :250; request placeholder "What do you want changed?" :273 (testID job-request-input :276); "Create" :289 (testID job-create :287).
- Job screen: state labels ui/jobsScreen.ts:24 "Waiting for you", :28 "Ready for sign-off"; "Check these scenarios" job/[id].tsx:407, scenarios "Approve" :439, "What should change?" :453, "Reject" :467; "Package request" :474, "Allow" :484, "Refuse" :491; library-step Allow :528, Refuse :535; sign-off heading "Ready for sign-off" :563, "Approve" :621 (testID signoff-approve :619), `Branch: <name>` :628 (testID job-branch :627), "Send back" :656; "Stop" :666, "Resume" :675, "Throw away" :684, "Cancel job" :700. (All shifted ~+70 since T3 because of FR92; text unchanged.)
- Chat refusal: api/errorMessages.ts:65 `JOB_RUNNING_MESSAGE = "A coding job is running — wait for it or stop it"`, shown through chat.tsx:310 `Alert.alert("Error", describeError(error))` (unchanged).

## Jobs/projects before
- Token from ~/.phone-models/token, never printed. `GET http://127.0.0.1:7789/v1/jobs` -> 200 (jobs-before-T5.json), `GET /v1/projects` -> 200 (projects-before-T5.json). `grep -cF <token>` on both -> 0.
- queue_mode `start_at_once`. 144 jobs: stuck 79, ready_for_sign_off 57, thrown_away 7, waiting_for_you 1.
- holdsQueue (server/src/jobs/jobQueue.ts:24-28): running, interrupted, stopped, or waiting_for_you with waiting_for package, library_step or task_question. Unchanged in meaning. The one waiting_for_you job has waiting_for = "answers", which is NOT in that list => it does NOT hold the queue. Nothing holds the queue; a new job starts at once.
- Projects: m51-ts (typescript, ready), m51-py (python, ready), m52-ts (typescript, ready, folder /Users/ryankenny/Projects/ken-code/m52-ts) - REUSE m52-ts.
- m52-ts jobs (1): the 07:19 job left waiting: id `bcd5b66e-abeb-477a-ba95-a428e3fe86af`, state waiting_for_you, waiting_for answers, created_at 2026-10-25T07:19:01.180Z (updated 07:19:10Z), request "Add a function slugify(text) in src/slugify.ts that turns a title into a URL slug, using the npm package slugify, with a test.", 2 questions (special characters/case/spaces handling; testing framework). NOT to be used. It will show on the phone as "Waiting for you" under filter m52-ts and has 2 questions - the owner's NEW job will have a later created time (after ~09:25Z today) and its own request; the old one shows the same FR92 flow if opened, so tell them apart by created time/request text.

Verdict: READY
(Caveats: m51-readiness.sh exits 1 only on the expected started-after-head line, caused by the later .harness-only HEAD; reload Expo Go to get the current bundle; the old 07:19 m52-ts job does not hold the queue.)
