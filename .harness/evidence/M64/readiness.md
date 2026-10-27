# M64-T1 readiness check (read-only), 2026-10-27

HEAD c6d472b6d8c04838a601ee3f6ad6f782abbcbc68 on branch m64-feature-live-phone. Nothing was restarted, killed or changed; every HTTP call was a GET; the token was read from ~/.phone-models/token and never printed (grep for it in jobs-before.json / projects-before.json -> 0 matches each).

## Server

Command: `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` -> exit 1 (log: .harness/evidence/M64/readiness-server.log, exit file readiness-server.exit). Job model per ~/.phone-models/job-model.json: `{"model": "qwen3-coder-next:latest", "num_ctx": 32768, "review_model": "qwen3.8:27b"}`.

Key lines:
- `OK launchd: state=running pid=58886`
- `OK process-start: Sun 25 Oct 19:53:43 2026 (epoch 1792958023)` (= 2026-10-25T19:53:43Z)
- `FAIL started-after-head: process start 1792958023 not after HEAD commit time 1793122140` (the one failure; but here it is a REAL signal, not only a .harness-only-HEAD artefact, see below)
- `OK server-reply: GET /v1/state -> 200`; `OK job-model-config ... model=qwen3-coder-next:latest num_ctx=32768`; `OK ollama-version: 0.32.14`; `OK model-installed: qwen3-coder-next:latest`

launchctl (com.harness.server): `runs = 26`, `pid = 58886`, program /opt/homebrew/bin/bun, arguments `src/index.ts`, working directory /Users/ryankenny/Projects/CodingHarnessv2/server (the main checkout on disk, currently branch m64-feature-live-phone). `ps -o lstart= -p 58886` -> Sun 25 Oct 19:53:43 2026. Bun loads the code once at start, so it runs the code as of 2026-10-25T19:53Z (the last server/shared commit before the process start is a5e39f27, 2026-10-25T18:19:15Z).

Last commits: `git log -1 --format='%H %cI' -- server` -> c7e5192382efbe7d4c02de54b4e64668fd550bef 2026-10-27T15:11:00Z; `-- shared` -> the same c7e51923 2026-10-27T15:11:00Z; `-- mobile` -> 78765a8b 2026-10-27T17:24:48Z.

Commits after the process start touching non-.harness, non-mobile paths: 27 (`git log --since=@1792958023 -- . ':!.harness' ':!mobile'`), from 21076d0b (requirements, 2026-10-26T22:18:28Z) and aa2c585f (2026-10-26T22:32:30Z, M53) through M53 T1/T1b/T2, M54 T1-T3 and M55-M60 to c7e51923 (M60 T4, 15:11:00Z), plus 21076d0b (requirements/docs). Server/shared files among them include server/src/http/featureRoutes.ts, server/src/jobs/featureJobs.ts, featureStore.ts, featurePlan.ts, featureQuestions.ts, featureRewrite.ts, featureHandoff.ts, featureChecks.ts, jobs.ts, jobStore.ts, worktree.ts, http/server.ts, jobRoutes.ts, index.ts, and shared/api.ts. Newest ones: c7e51923 (M60 T4 re-plan), f241ee34 (M60 T3 try again/skip), a8a022d0 (M60 T2 stop), 61546820 (M60 T1 pause), da061b77 (M59 F1 feature checks switched on in index.ts), dd4fce1a, 1169e682, af964ee3, a024ef0a (M59), 7ff712d8, 3222a452, 546819c4 (M58), 5c97d8ba, cb40570d, c0685cb1 (M57 jobs from the feature branch; index.ts `featureJobs: true` line 149, `featureChecks: true` line 151), ee694b2a, f70c8408, 955d14ab (M56 shared slot, restart recovery), 2bf64ee9 (M55 T2 plan approve), 455cfcc0 (M55 T1 plan).

Feature-route probe (authenticated GET, 127.0.0.1:7789):
- `GET /v1/features -> 404` body `Not Found`
- `GET /v1/features/nonexistent -> 404`
- `GET /v1/nosuchroute -> 404` body `Not Found` (identical)
- control: `GET /v1/jobs -> 200`, `GET /v1/projects -> 200`
At HEAD the route exists (server/src/http/featureRoutes.ts:149-151 `method: "GET", path: "/v1/features"`); the running server answers it exactly like an unknown route.

**Answer: the server does NOT run code identical to HEAD's server/ and shared/.** It runs the code from 2026-10-25T19:53Z and lacks all 27 commits above (the whole feature back end, M53-M60). Without it the phone's New feature button would fail with "not found". A restart of com.harness.server is NEEDED (not done, no owner OK). Restart only; the bundle host does not need one (below).

## Restart impact

- `GET /v1/jobs` -> 200, saved to .harness/evidence/M64/jobs-before.json (7,987,392 bytes; 60 jobs), `queue_mode: "start_at_once"`. States: ready_for_sign_off 57, approved 2 (763cdd49, d87a1ed7, both m52-ts), waiting_for_you 1. No running, queued, interrupted or stopped job.
- The one waiting_for_you job is 94f7e227-ab7a-488d-8fb9-4987fed36d7c (m52-ts, "Add a function capitalize(text)...", created 2026-10-26T21:25:23Z, updated 21:27:24Z), `waiting_for: "approval"` (the owner's own throw-away job from the last phone run).
- holdsQueue (server/src/jobs/jobQueue.ts:24-28): `running || interrupted || stopped || (waiting_for_you && waiting_for in {package, library_step, task_question})`. 94f7e227 waits for "approval", so it does NOT hold the queue; nothing holds it. A new job or feature would start at once.
- `GET http://127.0.0.1:11434/api/ps` -> only `qwen3.8:27b` loaded (17.4 GB, context 32768, expires_at 2319 = kept loaded); no qwen3-coder-next loaded; server.log last written 26 Oct 21:27. No model call in flight is inferred from no job running (/api/ps lists loaded models only, not calls in flight).
- `GET /v1/projects` -> 200, saved to projects-before.json (343 bytes).
- What a restart does (code): startup recovery server/src/jobs/jobs.ts:630-668 `recover()` turns a job saved as running, or waiting_for_you for package / library_step / task_question, into "interrupted"; "No other job changes (a job waiting for answers or approval keeps waiting)" (comment lines 631-635). So with the current state NO job changes on restart (94f7e227 keeps waiting for approval). The new code's feature recovery is featureRoutes.ts:105 (FR108: a call cut off mid-flight is made again; nothing waits for the Mac). No feature records exist yet (~/.phone-models/features does not exist; server/src/index.ts:21,142 default dir). The phone's polling shows a short "Mac unreachable" style error while the server is down, then recovers. A restart also clears the in-memory run-on-my-word flag (jobQueue.ts:32-35); irrelevant in start_at_once mode.
- A safe moment for a restart exists now (idle).

## Bundle host

- launchctl com.harness.bundle-host: `runs = 2`, `pid = 39863`, program /opt/homebrew/bin/bun, arguments `x expo start --no-dev --minify --port 8081`, working directory /Users/ryankenny/Projects/CodingHarnessv2/mobile. `ps`: started Mon 19 Oct 18:31:35 2026; command `node .../mobile/node_modules/.bin/expo start --no-dev --minify --port 8081`. It serves from the checkout on disk and builds (Metro, minified, Hermes bytecode) on request; bundle-host.log shows `iOS Bundled ... expo-router.js` per request.
- Manifest GET `http://127.0.0.1:8081/` (expo-platform ios): `createdAt 2026-10-27T17:37:34.465Z` (request time; the manifest is built per request). Last mobile/ commit 78765a8b 2026-10-27T17:24:48Z (test-only); last non-test mobile/src commit ea2dd388 2026-10-27T16:08:05Z (M63 T2). The launchAsset URL host is `ryans-mac-studio.tailc3648a.ts.net:8081`.
- Bundle GET (curl --max-time 180) -> 200, 4,140,625 bytes, exit 0. grep counts (full list in .harness/evidence/M64/bundle-check.log), strings chosen from `git show` of the M61/M62/M63 commits:
  - M61 (7afefeb2 feature screen, cf03c880 New feature entry, 399c4043 client): `feature-answer-input` 1, `feature-answer-send` 1, `feature-enough` 1, `feature-question` 1, `feature-state` 1, `That's enough, write the plan` 3, `Waiting for plan approval` 1, `feature-description-input` 1, `feature-create` 2, `New feature` 3, `Ask for feature` 1, `What feature do you want?` 1
  - M62 (1ea73bb2, 860daa5c): `feature-plan-approve` 1, `feature-plan-reject` 1, `feature-plan-note` 1, `feature-jobs` 1, `feature-progress` 1, `Write what should change before sending the plan back.` 1, `job-planned-request` 1
  - M63 (ea2dd388): `feature-checks-progress` 1, `feature-pause-choices` 1, `feature-try-again` 1, `feature-skip` 1, `feature-replan` 1, `feature-stop` 1, `Try again (suggested)` 1, `Skip this job` 1, `Re-plan the rest` 1, `Stop this feature?` 1, `feature-done` 1, `feature-final-checks` 1, `feature-branch` 1, `feature-nothing-merged` 1, `Nothing was merged or pushed.` 1, `Feature done` 1
  - Older code still present: `jobs-delete-dead` 2, `job-new-message` 1, `Pick a project to start a job` 1, `jobs-filter-all` 2, `job-question` 4, `job-send-answers` 1, `header-menu-button` 1, `job-progress-popup` 1, `job-files-changed` 1
  - `feature checks pass` -> 0 by design: the phone shows the server's own text (server/src/jobs/featureChecks.ts:54 `summary: \`${passed} of ${total} feature checks pass\``, mobile/src/ui/featureFinish.ts:25-35 prints `latest.summary`), so the sentence comes from the Mac, not the bundle.
- Verdict for the bundle host: it serves the newest phone code (M61-M63). No restart of com.harness.bundle-host is needed.

## Phone reachability

`/usr/local/bin/tailscale status` -> exit 0:
- `100.82.139.85   ryans-mac-studio   ryandkenny1@  macOS  -`
- `100.107.223.61  iphone-15-pro      ryandkenny1@  iOS    -` (no "offline": the iPhone is online)
- `100.78.55.96    ryans-macbook-pro  ryandkenny1@  macOS  offline, last seen 17m ago`
The phone loads the app from `ryans-mac-studio.tailc3648a.ts.net:8081` (manifest launchAsset URL above).

## Projects

From GET /v1/projects (projects-before.json):
- m51-ts, typescript, ready, /Users/ryankenny/Projects/ken-code/m51-ts
- m51-py, python, ready
- **m52-ts, typescript, ready**, /Users/ryankenny/Projects/ken-code/m52-ts
m52-ts: `git status --short` empty (clean), branch `main`, one commit `4551412 2026-10-25T05:49:27Z Initial commit from the TypeScript starter kit`; existing branches by name: `ken-code/763cdd49-52c0-4279-add7-67b313b9bb38`, `ken-code/d87a1ed7-19ae-4312-9dcd-dac33f1c4e37` (no ken-code/feature-* yet). m52-ts has 3 jobs (763cdd49 approved, d87a1ed7 approved, 94f7e227 waiting_for approval). m51-ts is also a ready TypeScript project. Either can be used; m52-ts is the proposed one (clean main, files from the starter kit: src/, features/, cucumber.json, biome.json).

## App screens (labels with file:line)

(a) Asking for a feature: Jobs screen (mobile/src/app/jobs.tsx). Entry: pick a ready project in the Jobs filter row (the same filter as New job; "All" hides it, mobile/src/ui/featuresList.ts:12 `NEW_FEATURE_NO_PROJECT_MESSAGE = "Pick a project first."`, newFeatureTarget featuresList.ts:39). Section heading `New feature` (jobs.tsx:351), request box placeholder `What feature do you want?` (jobs.tsx:364, testID feature-description-input), button `Ask for feature` (jobs.tsx:380, testID feature-create), error testID feature-create-error (jobs.tsx:370). Handler jobs.tsx:153-164 opens /feature/<id> on success. The project is the one chosen in the Jobs filter. Feature rows (project, title, state) appear in the Jobs list (jobs.tsx:242-253, testID feature-row-<id>).

(b) Feature questions: mobile/src/app/feature/[id].tsx:162-215 (testID feature-question). The one waiting question is the heading (line 164); each option is a button (testID feature-option-i), the suggested one reads `<label> (suggested)` (line 173); a text box with placeholder `Or type your own answer` (line 189) and button `Send answer` (line 203, testID feature-answer-send; disabled while empty); a button `That's enough, write the plan` (line 211, testID feature-enough). Tapping an option sends at once (no check page, no Send step). Cap: 8 questions (FR). Empty answer message: featureScreen.ts:58 `Write an answer, or tap one of the options.`

(c) Plan approval: [id].tsx:217-282 (state label `Waiting for plan approval`, featureScreen.ts:20). Heading `The plan` (221), each job `n. title` with its request and `Builds on: job n` (featurePlan.ts:39); heading `Feature checks` (234) with the checks text; button `Approve` (242, testID feature-plan-approve) approves the job list AND the feature checks together. Reject: box `What should change?` (262, testID feature-plan-note) and button `Send back with this note` (278, testID feature-plan-reject; disabled while the note is empty; third rejection ends "Not agreed"). Too-big case: heading `Too big: <reason>` (247) and `Suggested split:` with `- <title>` lines (248-251); no Approve, only the note box and send-back.

(d) Progress and job rows: state line (testID feature-state) from featureScreen.ts:11-31 (e.g. `Running, <progress>`), notice `Waiting for the Mac: a job is running.` / `Paused: <reason>` (featureScreen.ts:50-56). Heading `Jobs` (365), progress line (testID feature-progress, 367), job rows `Job n: <title> — <outcome | In progress>` (featurePlan.ts:64; [id].tsx:371-380, testID feature-job-n) which open the job screen with `router.push('/job/<id>')` (line 375). Feature checks block (284-296): heading `Feature checks`, `n of m feature checks pass` (testID feature-checks-progress, 287-289, text from the server) and rows `<name>: Passes | Fails | Not yet runnable — <detail>` (featureFinish.ts:18-22, 34).

(e) Per-job check approval and sign-off: the job screen is the ordinary one (mobile/src/app/job/[id].tsx). Order as in M52: question flow (heading = question text line 408, `Next` 459, `Check your answers` 474, `Back` 495, `Send` 503), `Check these scenarios` (522) with box `What should change?` (561, testID job-reject-note) above `Approve` (571, testID job-approve) and `Reject` (582, testID job-reject); `Package request` (589) with Allow; `Ready for sign-off` (678) with `Approve` (736, testID signoff-approve) and a `Branch: <name>` line (743, testID job-branch); Files changed button (job-files-changed). A feature job differs only by an extra line `Planned: <planned request>` under the request when its questions/scenarios reach the owner and the rewritten request differs from the planned one (job/[id].tsx:253,358-362, testID job-planned-request; mobile/src/ui/featureJobRequest.ts:10-16). Server side, sign-off approval of a feature job fast-forwards the feature branch and starts the next job at once (server/src/jobs/jobs.ts:493,962 listener; featureJobs.ts), the sign-off screen itself is unchanged.

(f) Pause choices: [id].tsx:298-330 (testID feature-pause-choices): `Try again (suggested)` (featureFinish.ts:48, testID feature-try-again), `Skip this job` (:49, only when the server allows it, i.e. nothing built on the job, testID feature-skip), `Re-plan the rest` (:50, testID feature-replan; a new list waits for approval as the plan does). Stop: button `Stop the feature` (359, testID feature-stop), shown until the feature ends (featureFinish.ts:61-63); confirmation (featureFinish.ts:65-67 via [id].tsx:126-133) title `Stop this feature?`, message `Any job running now is stopped and thrown away. The feature branch is kept with every approved job.`, buttons `Cancel` and `Stop the feature`.

(g) Done screen: [id].tsx:332-351 (testID feature-done): heading `Feature done`, final checks line `n of m feature checks pass` (or `No feature checks were run`, featureFinish.ts:76), each check row, `Feature branch: ken-code/feature-<id>` (featureFinish.ts:77, testID feature-branch) and `Nothing was merged or pushed.` (featureFinish.ts:78, testID feature-nothing-merged).

(h) Feature record: GET /v1/features/{id} (server/src/http/featureRoutes.ts:159-165; list GET /v1/features?project=<name> at :149-155), authenticated with the bearer token; the record JSON file on the Mac is ~/.phone-models/features/<id>.json (server/src/index.ts:21,142; FeatureStore under featuresDir, jobRoutes.ts:81). M59 T4 (dd4fce1a) put plan approval time, rejection times, handoff notes, rewritten requests, each job's outcome and the feature-model calls in it. These routes 404 until the server is restarted onto HEAD.

(i) Feature branch name: server/src/jobs/worktree.ts:52 `const branch = \`ken-code/feature-${featureId}\`;` (createFeatureBranch, lines 47-56; made from the project's current commit when the plan is approved, FR104; no checkout in the owner's folder).

Verdict: NOT READY — com.harness.server (pid 58886, started 2026-10-25T19:53:43Z) runs code older than 27 server/shared commits (M53-M60: GET /v1/features answers 404 like an unknown route), so it needs one restart of com.harness.server (e.g. `launchctl kickstart -k gui/$(id -u)/com.harness.server`, with owner OK; the Mac is idle, nothing running or holding the queue, nothing would be interrupted); the bundle host already serves M61-M63 and the iPhone is online in Tailscale, so no other action is needed.
