# M52-T2 readiness (2026-10-19 ~22:18 +01:00, read-only; nothing restarted, GET requests only). Supersedes T1 readiness.md.

## Server
- `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh > readiness-server-T2.log` -> exit 1 (readiness-server-T2.exit = 1), "failures: 1". Key lines:
  - `OK launchd: state=running pid=31323`
  - `OK process-start: Mon 19 Oct 15:30:40 2026 (epoch 1792420240)`
  - `OK commit: HEAD a42b53e9ed867667fe586faa08e3959b16b0d720 descends from 5f73b8d`
  - `FAIL started-after-head: process start 1792420240 not after HEAD commit time 1792444107` (EXPECTED, see below)
  - `OK server-reply: GET /v1/state -> 200`
  - `OK job-model-config: ... model=qwen3-coder-next:latest num_ctx=32768`
  - `OK ollama-version: 0.32.14`
  - `OK model-installed: qwen3-coder-next:latest in /api/tags`
- `launchctl print gui/501/com.harness.server | grep -E '^\s*(pid|runs) ='` -> `runs = 9`, `pid = 31323` (unchanged from T1: server was NOT restarted since).
- `ps -o lstart= -p 31323` -> `Mon 19 Oct 15:30:40 2026` (= 15:30:40 +01:00).
- `git log -1 --format='%H %cI' -- server` -> `7f488338d531c8a02f47b64201ca5dd10a394e8c 2026-10-19T14:41:44+01:00` (49 min BEFORE process start).
- `git log -1 --format='%H %cI' -- . ':!.harness'` -> `76e20b8887c22a647fa338d3181381a876260c6b 2026-10-19T22:05:59+01:00` (M51zv T1, a mobile commit; AFTER process start).
- `git log 7f488338..HEAD --format='%h %cI' -- server | wc -l` -> 0 (confirmed: no server/ commit since 7f48833).
- Non-.harness commits after process start (`git log --since='2026-10-19 15:30:40 +0100' --name-only -- . ':!.harness'`): 82af6ab, fb646e8, 76e20b8; all files under mobile/ only (headerMenu.ts, HeaderMenuView.tsx, conversations.tsx, chat.tsx, projects.tsx, jobs.tsx and their tests). Non-.harness, non-mobile files changed after start (`... -- . ':!.harness' ':!mobile'`): NONE.
- Judgement: the FAIL line is only because HEAD a42b53e is a later .harness-only/mobile-test commit. The server process runs code identical to HEAD's server/ (and all shared non-mobile runtime). It is at or after M51zv's last commit as far as server code goes. `git status --porcelain` shows only .harness changes (no uncommitted code).
- Job model: ~/.phone-models/job-model.json via script: qwen3-coder-next:latest, num_ctx 32768; Ollama 0.32.14; model installed.

## Bundle host
- `launchctl print gui/501/com.harness.bundle-host` -> `runs = 2`, `pid = 39863` (restarted since T1; T1 had pid 1063/runs 1).
- `ps -o lstart=,command= -p 39863` -> `Mon 19 Oct 18:31:35 2026  node /Users/ryankenny/Projects/CodingHarnessv2/mobile/node_modules/.bin/expo start --no-dev --minify --port 8081`.
- `git log --since="Mon 19 Oct 18:31:35 2026" --format='%h %cI %s' -- mobile` -> 3 commits AFTER the host started: 76e20b8 (22:05:59, FR86), fb646e8 (21:38:18, FR85), 82af6ab (21:33:05, FR85). So the process itself is older than the newest mobile code, but Metro builds from disk on each request, so what matters is what it serves.
- Method (GET only, curl --max-time 180, same as T1): manifest `GET http://127.0.0.1:8081/` with `expo-platform: ios` -> HTTP 200, createdAt 2026-10-19T21:18:07Z; bundle URL from manifest -> `200 4033802` bytes (T1: 4029121). Evidence: bundle-check-T2.log.
- Grep of the served bundle (counts): "A coding job is running" 1; FR85: `header-menu-button` 1, `header-menu-backdrop` 1, `chats-entry` 1, `projects-entry` 1, `jobs-entry` 1, "☰" 4; FR86: `project-name-input` 1 with `keyboardVerticalOffset` / `keyboardShouldPersistTaps` / `useHeaderHeight` / `KeyboardAvoidingView` appearing just before it in the same module (2.0-2.6 KB; same for `job-request-input`, 4.1-4.4 KB), and the bundle context shows the unminified-looking FR85 button code `testID: "header-menu-button", accessibilityLabel: "Menu"`. Caution: keyboardVerticalOffset/ShouldPersistTaps also occur in React Native itself (8 / 19 hits), so the proximity to the form testIDs is the real evidence, not the raw counts.
- Conclusion: the bundle host SERVES the FR85 and FR86 code (and the "A coding job is running" string). No restart needed. (Not restarted.) If the owner's Expo Go has an old bundle cached, reload it in Expo Go.

## Phone reachability
- `/usr/local/bin/tailscale status`: `100.82.139.85 ryans-mac-studio ... macOS -` (this Mac, up); `100.107.223.61 iphone-15-pro ryandkenny1@ iOS -` -> NO "offline" note, so the iPhone shows ONLINE in Tailscale right now (T1 saw offline, last seen 8d ago); `100.78.55.96 ryans-macbook-pro offline, last seen 38d ago` (irrelevant).
- Tailnet name the phone uses: `ryans-mac-studio.tailc3648a.ts.net` (bundle URL host, port 8081, plain http; the manifest bundle URL is `http://ryans-mac-studio.tailc3648a.ts.net:8081/expo-router.bundle?...`).
- `tailscale serve status` (head) shows funnel :10000 -> 127.0.0.1:7791 and `https://ryans-mac-studio.tailc3648a.ts.net (tailnet only)`; T1 recorded `:8443 -> http://127.0.0.1:7789` for the app's server (output truncated by head here; not re-verified, but the server replied 200 on 127.0.0.1:7789). No network setting changed.

## App screens (mobile/src; line numbers re-checked after M51zu/M51zv)
- Mode: Projects/Jobs are Ken Code only (app/projects.tsx:91 "Projects are in Ken Code.", app/jobs.tsx:116 "Jobs are in Ken Code."). Switch on Models screen ("Ken-GPT | Ken Code", app/models.tsx).
- NEW (FR85): the header link row is gone. The conversations header (app/conversations.tsx:126-129) has the brand title and one `☰` button (ui/HeaderMenuView.tsx: testID `header-menu-button`, accessibilityLabel "Menu", label "☰"; component rendered at conversations.tsx:128 and chat.tsx:378). Tap ☰ -> a drop-down list under the header; tap an item to go; tap outside to close (ui/headerMenu.ts:33-37, :40-58).
  - Conversations list, Ken Code mode (headerMenu.ts:35-36 `[PROJECTS, JOBS, MODELS, SETTINGS]`): "Projects", "Jobs", "Models", "Settings" (labels headerMenu.ts:21-24). Ken-GPT mode: only "Models", "Settings".
  - Chat screen ☰ (headerMenu.ts:34): "Chats", "Models", "Settings".
- Projects/Jobs screens do NOT have the ☰ menu (HeaderMenu is used only in conversations.tsx and chat.tsx). They show the native stack header (app/_layout.tsx:86-98, `headerShown: true`, titles "Projects" and "Jobs") with the standard iOS back arrow to return to the conversations list. From Jobs, creating a job opens the job screen (jobs.tsx:100) and tapping a row opens it (jobs.tsx:161); back arrow returns.
- Projects create form (app/projects.tsx, now inside KeyboardAvoidingView :99-202): name box placeholder "project-name" (:155, testID project-name-input); language choice buttons "TypeScript" / "Python" (ui/projectsScreen.ts:21-22, rendered :160-186; tap TypeScript; no separate "kit" picker, TypeScript copies kits/typescript); button "Create" (:199, testID project-create); error line testID project-create-error (:189).
- Jobs "New job" form (app/jobs.tsx, KeyboardAvoidingView :126-231): heading "New job" (:174); project choice buttons showing each project's name (:189, testID job-project-<name>); request box placeholder "What do you want changed?" (:212, testID job-request-input); button "Create" (:228, testID job-create); list has "Run queue" button only in run-queue mode (queue_mode is start_at_once, so not shown).
- Job screen (app/job/[id].tsx; unchanged since T1, all anchors re-confirmed): state line testID job-state :237; labels ui/jobsScreen.ts:24 "Waiting for you", :28 "Ready for sign-off"; question box placeholder "Or type your own answer" :305, "Send" :317; "Check these scenarios" :323, "Approve" :345, "Reject" :373, note box "What should change?" :359; "Package request" :380, "Allow" :390, "Refuse" :397 (alert confirm "Go ahead" :173); library-step card :404 (Show/Hide old and new code :414, Allow :434, Refuse :441; not expected); sign-off heading "Ready for sign-off" :469, "Approve" :527 (testID signoff-approve), `Branch: <name>` :534 (testID job-branch), "Send back" :562; "Stop" :572, "Resume" :581, "Throw away" :590, "Cancel job" :606.
- Chat refusal: server/src/http/server.ts:464 returns 409 job_running "A coding job is running — wait for it or stop it"; text constant mobile/src/api/errorMessages.ts:65 (JOB_RUNNING_MESSAGE); app/chat.tsx now shows it via `Alert.alert("Error", describeError(error))` at chat.tsx:310 (was :309 in T1; shifted by one line).
- Package-request trigger facts: unchanged from T1 readiness.md (server unchanged; no tool can force the model to ask for a package).

## Jobs/projects before
- Token from ~/.phone-models/token, never printed (verified the saved JSON does not contain it). `GET http://127.0.0.1:7789/v1/jobs` -> 200 (jobs-before-T2.json; queue_mode `start_at_once`). `GET /v1/projects` -> 200 (projects-before-T2.json).
- 68 jobs: stuck 52, ready_for_sign_off 12, thrown_away 4 (identical to T1). No job in running, queued, interrupted, stopped or waiting_for_you => nothing holds the one-job queue (jobQueue.ts holdsQueue); chat is allowed now; a new job starts at once.
- Projects: m51-ts (typescript), m51-py (python). No project named m52-ts exists; the name is free.
- The Jobs list will show 12 old "Ready for sign-off" rows; the owner should open the newest one created during the proof.

Verdict: READY
(Caveats: m51-readiness.sh exits 1 only on the expected started-after-head line; the iPhone is online in Tailscale now; no tool can force a package request; Projects/Jobs have no ☰, use the back arrow.)
