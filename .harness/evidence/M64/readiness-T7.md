# M64-T7 readiness after M63d/M63e (read-only; nothing restarted)

No restart, kickstart, kill, unload or reload was done. Only GET requests, read-only git, launchctl print, ps, tailscale status.

## Server
- `git log -3 --format='%h %cI %s' -- server shared`: 0ccba4b9 2026-10-28T05:16:26Z (test-only), c815700c 2026-10-27T21:23:19Z (M63a FR110), c7e51923 2026-10-27T15:11:00Z. No server/shared commit after 0ccba4b9 (M63d/M63e changed mobile/ only).
- `launchctl print gui/$(id -u)/com.harness.server | grep -E '^\s*(pid|runs|state) ='` -> `state = running`, `runs = 28`, `pid = 19459` (unchanged from T5).
- `ps -o lstart= -p 19459` -> Wed 28 Oct 06:34:51 2026 (06:34:51Z), after 0ccba4b9 (05:16:26Z) and c815700c. It runs the last server/shared code.
- `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` -> exit 1 (readiness-T7-server.exit = 1), `failures: 1`; log readiness-T7-server.log. The only failure is `FAIL started-after-head: process start 1793169291 not after HEAD commit time 1793174635`: HEAD d0755b08 is a mobile (M63e) commit, so this line is expected; judged by server/shared commit times above. All other lines OK (launchd running pid=19459, server-reply GET /v1/state -> 200, job-model-config qwen3-coder-next:latest num_ctx=32768, ollama 0.32.14, model installed).
- Authenticated GET: /v1/features -> 200, /v1/jobs -> 200, /v1/projects -> 200.

## Jobs and features
- jobs-T7.json and features-T7.json saved; token occurrences 0 in each.
- GET /v1/features -> `{"features":[]}`.
- Job counts: 60 jobs `{waiting_for_you: 1, approved: 2, ready_for_sign_off: 57}`, identical to jobs-after-restart-T5.json. None running, queued or interrupted; nothing holds the queue.
- Job 94f7e227-ab7a-488d-8fb9-4987fed36d7c (m52-ts): `waiting_for_you`, waiting_for `approval`, unchanged.

## Bundle host
- `launchctl print gui/$(id -u)/com.harness.bundle-host | grep -E '^\s*(pid|runs) ='` -> `runs = 2`, `pid = 39863` (unchanged, not restarted).
- `git log -1 --format='%h %cI' -- mobile` -> c930db8d 2026-10-28T07:59:49Z.
- Manifest GET http://127.0.0.1:8081/ (expo-platform: ios) -> 200, createdAt 2026-10-28T08:10:03.089Z. Bundle GET (curl --max-time 180) -> 200, 4164111 bytes (T5: 4155843).
- New markers (absent from mobile/src at de9e6cd4; counts in served bundle, bundle-check-T7.log): jobs-tab-bar 1, feature-card-arrow- 1, feature-card-hint- 1, feature-card-request- 1, feature-card-status-row- 1, "Tap to hide its jobs" 1, "Tap to show its" 2. All >= 1.
- T5 markers: jobs-tab-features 1, jobs-tab-jobs 1, feature-card-toggle- 1, feature-card-open- 1, Open feature 2, Pick a project to start a feature 1.
- Conclusion: the bundle host serves M63d/M63e phone code.

## Phone
- `/usr/local/bin/tailscale status | grep iphone` -> `100.107.223.61  iphone-15-pro  ryandkenny1@  iOS  -` (not marked offline).

## Project m52-ts
- `git -C /Users/ryankenny/Projects/ken-code/m52-ts status --short` -> empty; branch `main`.
- Branches: main, ken-code/763cdd49-52c0-4279-add7-67b313b9bb38, ken-code/d87a1ed7-19ae-4312-9dcd-dac33f1c4e37. No ken-code/feature-*.

## Ollama
- GET /api/ps: `aratan/qwen3.7-abliterated-35b-q4:latest` loaded (23734538729 bytes). Recorded only.

## Phone labels
Paths relative to mobile/src.
- Screen heading (stack header title): "Jobs" - app/_layout.tsx:96.
- Tab labels, Features LEFT, Jobs RIGHT: "Features" (ui/jobsTabs.ts:20), "Jobs" (ui/jobsTabs.ts:21); order from JOBS_TABS rendered in app/jobs.tsx:281-293; opens on Features (ui/jobsTabs.ts:16).
- "All" chip: ALL_PROJECTS_LABEL = "All" (ui/jobsProjectFilter.ts:12), chip rendered at app/jobs.tsx:258-277 (first filter choice).
- Features tab with All picked: form hidden, shows "Pick a project to start a feature" (NEW_FEATURE_PICK_PROJECT_MESSAGE, ui/jobsTabs.ts:29), under heading "New feature". Empty list text: "No features yet." (ui/jobsTabs.ts:42) or "No features for <project> yet.".
- New feature form: label "New feature" (app/jobs.tsx:464); placeholder "What feature do you want?" (app/jobs.tsx:479); button "Ask for feature" (app/jobs.tsx:495).
- Closed card (app/jobs.tsx:298-362): arrow "▸" (ui/featureCards.ts:143, shown at app/jobs.tsx:316-318); checks "<passed> of <total> checks pass" (ui/featureCards.ts:131, shown app/jobs.tsx:355-359, only when a check run exists); hint "Tap to show its <n> jobs" (ui/featureCards.ts:149), "Tap to show its 1 job" for one job; project name shown only under All (ui/featureCards.ts:128 `filter === null ? f.project : null`, app/jobs.tsx:310-314); request text limited to 2 lines, "…" cut (REQUEST_MAX_LINES = 2, ui/featureCards.ts:139; numberOfLines app/jobs.tsx:321).
- Open card (app/jobs.tsx:364-396): arrow "▾" (ui/featureCards.ts:143); hint "Tap to hide its jobs" (ui/featureCards.ts:148); job row = "<number>." then job title, then state words (e.g. "Not started"), then chevron "›" (app/jobs.tsx:381-386; JOB_ROW_CHEVRON ui/featureCards.ts:156); not-started job tap shows its planned request and builds-on line (app/jobs.tsx:388-393); button "Open feature ›" (app/jobs.tsx:395).
- Feature screen (app/feature/[id].tsx): "Feature done" (:334); "Feature branch: <branch|unknown>" (ui/featureFinish.ts:77, shown :345); "Nothing was merged or pushed." (ui/featureFinish.ts:78, shown :348); pause choices "Try again (suggested)" (ui/featureFinish.ts:48), "Skip this job" (:49), "Re-plan the rest" (:50).
- Tab-bar look as built: full width (alignSelf "stretch", row, 1px divider line under the bar - ui/jobsTabs.ts:61-68); two equal halves (flex: 1, min height 44 - jobsTabs.ts:73-74, TAB_MIN_HEIGHT :52); underline under the chosen half 2px thick (TAB_UNDERLINE_HEIGHT = 2, :55, borderBottomWidth :77) in accent teal (#0F766E light, #5EEAD4 dark; ui/look.ts:85,130), transparent on the other half (jobsTabs.ts:78); chosen label accent teal and bold "700" (jobsTabs.ts:85-86); other label textSecondary grey (#4F6461 light, #7A9592 dark; look.ts:77,122), weight "400" (jobsTabs.ts:85-86).

Verdict: READY
