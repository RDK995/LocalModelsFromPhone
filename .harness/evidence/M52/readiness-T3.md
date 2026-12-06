# M52-T3 readiness (2026-10-25, read-only; nothing restarted, GET requests only). Supersedes T2 readiness-T2.md.

## Server
- Settings file ~/.phone-models/job-model.json: model qwen3-coder-next:latest, num_ctx 32768, review_model qwen3.8:27b. Same as the T3 default, so M51_JOB_MODEL=qwen3-coder-next:latest was passed unchanged.
- `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh > readiness-server-T3.log` -> exit 1 (readiness-server-T3.exit = 1), "failures: 1". Key lines:
  - `OK launchd: state=running pid=35877`
  - `OK process-start: Sat 24 Oct 19:09:00 2026 (epoch 1792865340)`
  - `OK commit: HEAD 878acfd82e09a2a1f3cf80d7d05270a3449196ec descends from 5f73b8d`
  - `FAIL started-after-head: process start 1792865340 not after HEAD commit time 1792909841` (EXPECTED: HEAD 878acfd is a later .harness-only commit)
  - `OK server-reply: GET /v1/state -> 200`
  - `OK job-model-config: ... model=qwen3-coder-next:latest num_ctx=32768`
  - `OK ollama-version: 0.32.14`
  - `OK model-installed: qwen3-coder-next:latest in /api/tags`
- `launchctl print gui/501/com.harness.server | grep -E '^\s*(pid|runs) ='` -> `runs = 25`, `pid = 35877` (was 31323/runs 9 in T2; restarted since).
- `ps -o lstart= -p 35877` -> `Sat 24 Oct 19:09:00 2026`.
- `git log -1 --format='%H %cI' -- server` -> `d69984465db0a41a684622fc538c168685cdc1fc 2026-10-24T17:16:17+01:00` (1h53m BEFORE process start).
- `git log -1 --format='%H %cI' -- . ':!.harness'` -> `ca0afd767292d00528ee1b9a6001bda8eac7741c 2026-10-25T06:23:10Z` (M51zzzc T1, a mobile commit, after process start).
- Commits after process start touching server/ : none. Non-.harness, non-mobile files changed in commits after start (`git log --since='2026-10-24 19:09:00 +0100' --name-only -- . ':!.harness' ':!mobile'`): NONE.
- `git status --porcelain`: only untracked evidence/task/report files, no modified tracked code.
- Judgement: YES, the server runs code identical to HEAD's server/ and all shared non-mobile runtime (last server/ commit d699844 predates the 19:09 start). It started after M51zzy's last server commit. No restart needed.

## Bundle host
- `launchctl print gui/501/com.harness.bundle-host` -> `runs = 2`, `pid = 39863` (unchanged since T2).
- `ps -o lstart=,command= -p 39863` -> `Mon 19 Oct 18:31:35 2026  node /Users/ryankenny/Projects/CodingHarnessv2/mobile/node_modules/.bin/expo start --no-dev --minify --port 8081`.
- mobile/ commits after that start: ca0afd7 (FR91), e99d2b7 (FR89), 66025dc + 21aa987 (FR90), 089bd9a, d0c956a, 82fb1eb, 76e20b8 (FR86), fb646e8 + 82af6ab (FR85). The process is older than all of them, but Metro builds from disk per request, so what it serves is what matters.
- Method (GET only, curl --max-time 180): `GET http://127.0.0.1:8081/` with `expo-platform: ios` -> 200, manifest createdAt 2026-10-25T06:32:03.889Z (after the last mobile commit 06:23:10Z); bundle URL host `ryans-mac-studio.tailc3648a.ts.net:8081` -> 200, 4044838 bytes. Evidence: bundle-check-T3.log (no bundle saved).
- Grep counts in the served bundle (the bundle is not minified for these modules, source text including comments is visible):
  - FR90 (from 66025dc/21aa987): `jobs-filter-all` 2 (context: `var ALL_PROJECTS_LABEL = "All"` ... testID "jobs-filter-all"), `jobs-filter-empty` 1, `jobs-filter-` 4, `No jobs for ` 1 (`return \`No jobs for ${filter} yet.\``).
  - FR89 (from e99d2b7): `project-row-` 1 (`onPress: () => router.push(jobsRouteForProject(item.name)), testID: \`project-row-${item.name}\``).
  - FR91 (from ca0afd7): `createTappedEmpty` present (`return state.createTappedEmpty ? PROJECT_INVALID_NAME_MESSAGE : state.serverError`), `Use only letters, numbers and dashes` 1.
  - FR85: `header-menu-button` 1, `header-menu-backdrop` 1. FR86: `project-name-input` 1, `job-request-input` 1, `job-project-` 1. "A coding job is running" 1.
- Conclusion: the bundle host SERVES the FR85, FR86, FR89, FR90 and FR91 code. No restart needed (none done). Reload Expo Go on the phone so it fetches this bundle.

## Phone reachability
- `/usr/local/bin/tailscale status`: `100.107.223.61 iphone-15-pro ryandkenny1@ iOS -` -> NO "offline" note: iPhone shows ONLINE now. This Mac `100.82.139.85 ryans-mac-studio` up. (ryans-macbook-pro offline, irrelevant.)
- Tailnet host the phone loads the app from: `ryans-mac-studio.tailc3648a.ts.net:8081` (manifest bundle URL, plain http).
- `tailscale serve status`: `https://ryans-mac-studio.tailc3648a.ts.net:8443 (tailnet only) |-- / proxy http://127.0.0.1:7789` (the app's server), plus :10000 funnel -> 7791 and 443 -> 7787. No network setting changed.

## App screens (mobile/src, file:line re-checked at HEAD)
- Mode: Projects/Jobs are Ken Code only (app/projects.tsx:104 "Projects are in Ken Code.", app/jobs.tsx:143 "Jobs are in Ken Code.").
- ☰ menu: ui/HeaderMenuView.tsx (testID `header-menu-button`, label "Menu", glyph ☰), rendered app/conversations.tsx:128 and app/chat.tsx:378. Items ui/headerMenu.ts:23-27, list at :32 Ken Code conversations = "Projects", "Jobs", "Models", "Settings"; chat ☰ = "Chats", "Models", "Settings". Projects and Jobs screens have no ☰; use the iOS back arrow (_layout.tsx titles "Projects" :89 and "Jobs").
- (a) FR89 Projects screen: each project row is a TouchableOpacity, app/projects.tsx:137-139: `onPress={() => router.push(jobsRouteForProject(item.name))}`, testID `project-row-<name>` (ui/projectJobsRoute.ts:12 route `/jobs` with param `project=<name>`). Tap a row -> Jobs opens filtered to that project (app/jobs.tsx:107-111 sets the filter from the param). Ready projects get preselected in New job: jobs.tsx:113-118 `newJobProjectFromRoute` (projectJobsRoute.ts:25-33, via jobsProjectFilter.ts:42-46: selected only if the project's state is "ready", else nothing selected). The ☰ route passes no param -> no preselect.
  - Projects create form (inside KeyboardAvoidingView projects.tsx:112): name box placeholder "project-name" (:172, testID project-name-input :176); language buttons "TypeScript" / "Python" (ui/projectsScreen.ts:21-22, rendered ~:191); button "Create" (:216, testID project-create).
- (b) FR90 Jobs filter row (app/jobs.tsx:175-200, built from ui/jobsProjectFilter.ts:20-26): first choice "All" (ALL_PROJECTS_LABEL, jobsProjectFilter.ts:12, testID jobs-filter-all), then one button per project showing its name, in the server's order: here "m51-ts", "m51-py", "m52-ts" (testID jobs-filter-<name>). State `filter` starts on All (jobs.tsx:63 `useState(ALL_PROJECTS)`; param absent -> All, projectJobsRoute.ts:19-24), so opened from ☰ it shows "All". Empty-list sentence (jobsProjectFilter.ts:36-39, shown jobs.tsx:168-172, testID jobs-filter-empty): `No jobs for <project> yet.` (e.g. "No jobs for m52-ts yet."), shown only when a chosen project has no jobs.
  - Jobs "New job" form (KeyboardAvoidingView jobs.tsx:155...): heading "New job" (:238); project buttons = ready project names (:240-258, testID job-project-<name>); request box placeholder "What do you want changed?" (:276, testID job-request-input); button "Create" (:292, testID job-create); error testID job-create-error (:282). "Run queue" only in run-queue mode (:214); queue_mode is start_at_once, so not shown.
- (c) FR91 name warning (ui/projectsScreen.ts:52-61 `projectFormMessage`, used projects.tsx:98, rendered :205-207 testID project-create-error): the text "Use only letters, numbers and dashes in the name (up to 64)." (api/errorMessages.ts:37-38) shows ONLY when the name box holds a rule-breaking name, or when Create was tapped with the box empty (createTappedEmpty). With an empty box that was never submitted, nothing shows. Server refusals (e.g. name taken) show via createError when the name is otherwise valid.
- (d) Job screen (app/job/[id].tsx; line numbers shifted since T2): state line testID job-state :241; state labels ui/jobsScreen.ts:24 "Waiting for you", :28 "Ready for sign-off"; question box placeholder "Or type your own answer" :309, "Send" :321; "Check these scenarios" :337, "Approve" :369, note box "What should change?" :383, "Reject" :397; "Package request" :404, "Allow" :414, "Refuse" :421 (alert confirm "Go ahead" :177); library-step card "Show/Hide old and new code" :438, Allow :458, Refuse :465; sign-off heading "Ready for sign-off" :493, "Approve" :551 (testID signoff-approve :549), `Branch: <name>` :558 (testID job-branch :557), "Send back" :586; "Stop" :596, "Resume" :605, "Throw away" :614, "Cancel job" :630.
- Chat refusal: server returns 409 job_running; text api/errorMessages.ts:65 `JOB_RUNNING_MESSAGE = "A coding job is running — wait for it or stop it"`, mapped at errorMessages.ts:143, shown by app/chat.tsx:310 `Alert.alert("Error", describeError(error))`.

## Jobs/projects before
- Token from ~/.phone-models/token, never printed; `grep -c <token>` on both saved files -> 0. `GET http://127.0.0.1:7789/v1/jobs` -> 200 (jobs-before-T3.json, queue_mode `start_at_once`); `GET /v1/projects` -> 200 (projects-before-T3.json).
- 143 jobs: stuck 79, ready_for_sign_off 57, thrown_away 7. None in running, queued, interrupted, stopped or waiting_for_you. jobQueue.ts:24-28 holdsQueue = running, interrupted, stopped, or waiting_for_you with waiting_for package/library_step/task_question: re-checked, unchanged in meaning. => nothing holds the one-job queue; chat is allowed; a new job starts at once.
- Projects: m51-ts (typescript, ready), m51-py (python, ready), m52-ts (typescript, ready, folder /Users/ryankenny/Projects/ken-code/m52-ts). m52-ts exists, ready, 0 jobs (m51-ts 72, m51-py 71). So the filter on m52-ts will show "No jobs for m52-ts yet." until a job is made.
- The Jobs list (All) shows many old rows (57 "Ready for sign-off"); the owner should open the newest one created during the proof.

Verdict: READY
(Caveats: m51-readiness.sh exits 1 only on the expected started-after-head line, caused by the later .harness-only HEAD; iPhone is online in Tailscale; reload Expo Go to get the current bundle; no tool can force a package request.)
