# M52-T1 readiness (2026-10-19, read-only; nothing restarted, GET requests only)

## Server
- `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh > readiness-server.log` -> exit 1 (readiness-server.exit = 1), "failures: 1". Full log: readiness-server.log. Key lines:
  - `OK launchd: state=running pid=31323`
  - `OK process-start: Mon 19 Oct 15:30:40 2026 (epoch 1792420240)`
  - `OK commit: HEAD 6897e53f... descends from 5f73b8d`
  - `FAIL started-after-head: process start 1792420240 not after HEAD commit time 1792423253` (EXPECTED: HEAD 6897e53 is a .harness-only commit made after the restart)
  - `OK server-reply: GET /v1/state -> 200`
  - `OK job-model-config: ... model=qwen3-coder-next:latest num_ctx=32768`
  - `OK ollama-version: 0.32.14`
  - `OK model-installed: qwen3-coder-next:latest in /api/tags`
- `launchctl print gui/501/com.harness.server | grep -E '^\s*(pid|runs) ='` -> `runs = 9`, `pid = 31323`.
- `ps -o lstart= -p 31323` -> `Mon 19 Oct 15:30:40 2026`.
- `git log -1 --format='%H %cI' -- . ':!.harness'` -> `7f488338d531c8a02f47b64201ca5dd10a394e8c 2026-10-19T14:41:44+01:00`. Process start 15:30:40 (+01:00) is AFTER 14:41:44: YES (by 49 min). The only failing line is explained by that; no non-.harness commit exists after the process start. `git status --porcelain -- mobile server shared` is empty (no uncommitted code).
- ~/.phone-models/job-model.json: `{"model": "qwen3-coder-next:latest", "num_ctx": 32768, "review_model": "qwen3.8:27b"}` (FR81 job model, FR82 review model). m51-readiness.sh itself does not print the review model; this file does.
- Listens 127.0.0.1:7789 (lsof).

## Bundle host
- `launchctl print gui/501/com.harness.bundle-host` -> `runs = 1`, `pid = 1063` (started Fri 16 Oct 21:46:41, `expo start --no-dev --minify --port 8081`, `*:8081` LISTEN, lsof).
- `git log --since='2026-10-16 21:46' --format='%h %cI %s' -- mobile` -> one commit: `74d15c1 2026-10-19T07:59:00+01:00 M51zo T1: phone job screen shows a library-step replacement request ... with Allow and Refuse` (adds heading "Library step replacement").
- Method (as M33-T1; GET only, curl --max-time 120): manifest `GET http://127.0.0.1:8081/` with `expo-platform: ios` -> HTTP 200, createdAt 2026-10-19T16:08:10Z; launchAsset URL fetched -> `200 4029121` bytes. Full evidence in bundle-check.log.
- `grep -a -c -F` on the served bundle: "A coding job is running" -> 1 (matches mobile/src/api/errorMessages.ts:65); "Library step replacement" (newest mobile commit's string) -> 1; "KEN CODE" -> 4.
- Conclusion: the dev-less Metro host builds from the on-disk checkout on request (manifest timestamp is now) and the served bundle contains the newest mobile commit's string. Bundle host serves the CURRENT mobile code. No restart needed.

## Phone reachability
- `tailscale status`: this Mac `100.82.139.85 ryans-mac-studio` (up); `100.107.223.61 iphone-15-pro ... iOS offline, last seen 8d ago`. ifconfig: utun4 `inet 100.82.139.85` UP; en1 `192.168.0.27` UP.
- Bundle host: manifest URL names `http://ryans-mac-studio.tailc3648a.ts.net:8081/...` (tailnet, port 8081, plain http). Expo Go on the phone connects to that tailnet host.
- Server: `tailscale serve status` -> `https://ryans-mac-studio.tailc3648a.ts.net:8443 (tailnet only) -> proxy http://127.0.0.1:7789`. So the app talks to the server at https://ryans-mac-studio.tailc3648a.ts.net:8443 (via the tailnet; Tailscale must be ON on the phone). (Also :443 -> 7787 and funnel :10000 -> 7791, other services.)
- Note: the iPhone shows offline in Tailscale (last seen 8d ago). That is normal while the phone has Tailscale idle/asleep, but the owner must open Tailscale on the phone and see it connected before opening Expo Go. No network setting changed.

## App screens (mobile/src; Ken Code mode required: Projects/Jobs entries are hidden in Ken-GPT mode, app/projects.tsx:83 "Projects are in Ken Code.", app/jobs.tsx:108 "Jobs are in Ken Code.")
- Switch to Ken Code: Models screen switch "Ken-GPT | Ken Code" (app/models.tsx).
- Create project from kit: Conversations header link "Projects" (app/conversations.tsx:134) -> Projects screen (app/projects.tsx). Bottom form: text box placeholder "project-name" (:140), language buttons "TypeScript" / "Python" (ui/projectsScreen.ts:21; tap TypeScript), button "Create" (app/projects.tsx:184). There is no separate "kit" picker; choosing TypeScript copies kits/typescript (server/src/jobs/createProject.ts:14, first commit "Initial commit from the TypeScript starter kit"). List row shows name, "TypeScript", status.
- Start a job: Conversations header link "Jobs" (app/conversations.tsx:142) -> Jobs screen (app/jobs.tsx). "New job" form (:161): project buttons (tap the project name), text box placeholder "What do you want changed?" (:199), button "Create" (:215); then it opens the job screen (:95).
- Job screen (app/job/[id].tsx): project title, request, state line (job-state :237; labels ui/jobsScreen.ts:22-32: "Clarifying", "Waiting for you", "Queued", "Running", "Stuck", "Ready for sign-off", "Approved", "Stopped", ...), stage line (e.g. "Planning", "Working", "Checking the project"; STAGE_LABELS ui/jobsScreen.ts:35+), task line, last check, elapsed (:257).
- Questions: each question text is a heading (:267) with tappable option buttons and a box "Or type your own answer" (:305); button "Send" (:317).
- Scenarios approval: heading "Check these scenarios" (:323), buttons "Approve" (:345) and "Reject" (:373) with note box "What should change?" (:359).
- Package request card: heading "Package request" (:380), line `<package> <version> (<registry>)` (:381-383), reason, buttons "Allow" (:390) and "Refuse" (:397). Allow/Refuse may raise an "Are you sure?" alert with "Go ahead" (:170-173).
- (Not expected, FR84) Library step replacement card: heading :404, "Show old and new code"/"Hide old and new code" (:414), "Allow" (:434), "Refuse" (:441).
- Sign-off: heading "Ready for sign-off" (:469), files list, button "Approve" (:527, testID signoff-approve), "Send back" (:562). Branch name shows as `Branch: <name>` (:533, green line, job-branch). Other buttons: "Stop" (:572), "Resume" (:581), "Throw away" (:590), "Cancel job" (:606).
- Chat refusal: in a chat (app/chat.tsx) send a message while a job is running; the server answers 409 job_running (server/src/http/server.ts:464) and the app shows a popup `Alert.alert("Error", describeError(error))` (app/chat.tsx:309) reading "A coding job is running — wait for it or stop it" (mobile/src/api/errorMessages.ts:65,143). Chat is Ken-Code-mode chat; the refusal applies to both modes' chat sends and model load/unload (server.ts:458 FR73).

## Package request trigger
- The job worker raises it by emitting `{"action":"add_package","registry","package","version","reason"}` (server/src/jobs/workerTurn.ts:24-25, enum :30, parse :85-87; offered to the model in the system prompt server/src/jobs/jobs.ts:1861; handled jobs.ts:1966). The request is checked by `validatePackageRequest` (server/src/jobs/packageInstall.ts:37): all four fields text; registry exactly "npm" or "pypi" and for a TypeScript project must be "npm" (:55-58); npm name lowercase pattern (:32,:60); version one EXACT version like 1.2.3 (no ranges/latest/URLs; :34,:66); non-empty reason up to 500 chars (:68-70). If valid the job pauses at state "Waiting for you" waiting_for=package and holds the queue (jobQueue.ts:24-29); Allow runs `bun add --exact <pkg>@<ver>` (packageInstall.ts:74-79, bun.lock is in the kit) from the npm registry; Refuse tells the worker it was refused.
- TypeScript kit (kits/typescript/package.json) has devDependencies only: @biomejs/biome 2.5.15, @cucumber/cucumber 13.3.0, @types/bun 1.4.2, typescript 5.9.3; no runtime dependency; src has greet.ts/greet.test.ts. Allowed source: npm only.
- Suggestion for the owner's request: ask for a change that naturally wants one small library, e.g. "Add a function slugify(text) in src/slugify.ts that turns a title into a URL slug, using the npm package `slugify` for it, with a test." The model chooses whether to ask; nothing forces it (the worker is the one that decides to emit add_package).
- Can ANY existing tool stage a package request? NO. server/scripts/m51-live-jobs.ts only ANSWERS a package request already raised (lines 212-251: `package/allow`/`package/refuse`); no script injects `add_package`. If the model does not ask, the owner can only re-ask with wording that mandates the library; a forced trigger would need a new tool.

## Jobs/projects before
- Token read from ~/.phone-models/token, not printed. `GET http://127.0.0.1:7789/v1/jobs` -> 200, saved jobs-before.json (queue_mode `start_at_once`). `GET /v1/projects` (server/src/http/projectRoutes.ts:24) -> 200, saved projects-before.json.
- Job counts: 68 total: stuck 52, ready_for_sign_off 12, thrown_away 4. No job in running/interrupted/stopped or waiting_for_you(package|library_step|task_question) => nothing holds the one-job queue (jobQueue.ts:24, holdsQueue). Chat is therefore currently allowed; a new job will start at once.
- Projects: m51-ts (typescript, ready) and m51-py (python, ready). Pick a NEW name for the proof (e.g. m52-ts); do not reuse these.
- Note: 12 old jobs sit at "Ready for sign-off" (not blocking the queue) and will appear in the Jobs list; the owner should open the newest one.

Verdict: READY
(Caveats: m51-readiness.sh exits 1 only on the expected started-after-head line; the iPhone shows offline in Tailscale and must be reconnected before the proof; no tool can force a package request.)
