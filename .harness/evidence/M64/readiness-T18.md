# M64-T18 readiness (read-only, NO restart) - 2026-10-30

HEAD at check: 35f7a7d1 or later (branch m64-feature-live-phone). GET requests only; nothing restarted, no non-GET request, token never printed (grep count 0 in every saved file). Staleness judged by server/shared commit times, not HEAD. Continuation of attempt 3; the step list was moved to M64-T19.

## Server
- `launchctl print gui/$(id -u)/com.harness.server | grep -E '^\s*(pid|runs|state) ='` -> `state = running`, `runs = 31`, `pid = 76503`. `ps -o lstart= -p 76503` -> `Fri 30 Oct 06:42:44 2026` (local clock is UTC).
- `git log -1 --format='%h %cI' -- server shared` -> `340c28b6 2026-10-30T12:45:10Z`. Commits to server/shared AFTER the process start (06:42:44Z): 340c28b6 12:45:10Z (M63zb T4 typecheck), dfd3791d 10:19:33Z (M63z T2), c4de3a4d 10:09:55Z (M63z T1), c382c927 09:18:03Z (M63y T1), 6fbf87ca 08:26:23Z (M63x T2), 17484931 08:17:52Z (M63x T1).
- `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` -> exit 1 (readiness-T18-server.exit = 1; log readiness-T18-server.log): OK launchd pid=76503; OK process-start; OK commit; `FAIL started-after-head: process start 1793342564 not after HEAD commit time 1793369413`; OK server-reply GET /v1/state 200; OK job-model-config qwen3-coder-next:latest num_ctx=32768; OK ollama-version 0.32.14; OK model-installed; `failures: 1`.
- **STALE.** Process start 2026-10-30T06:42:44Z is before the newest server/shared commit 340c28b6 (12:45:10Z) and six commits in all.
- Behaviour probe (GET): M63y T1 made the server add `actions` and `work_started` to every served job (server/src/http/jobRoutes.ts:55-56, `served`; shared/api.ts). The running server's GET /v1/jobs and GET /v1/jobs/86c0f29e-... have neither: `jq '.actions, .work_started'` -> null, null. Confirms the running server lacks M63y code.

## Running work
- GET /v1/jobs -> jobs-T18.json (61 jobs; queue_mode "start_at_once"): approved 2 (d87a1ed7-19ae-4312-9dcd-dac33f1c4e37, 763cdd49-52c0-4279-add7-67b313b9bb38), ready_for_sign_off 57, stuck 1 (86c0f29e-5106-47d2-876e-fe99652a077a), waiting_for_you 1 (94f7e227-ab7a-488d-8fb9-4987fed36d7c, waiting_for approval). GET /v1/features -> features-T18.json (4): paused 2, stopped 1, waiting_for_plan_approval 1.
- Nothing running, queued, asking, planning, checking or interrupted; nothing holds the queue (the two "approved" jobs and 94f7e227 are the same as T16). Nothing running would block a restart. (A restart would not touch the paused features or the stuck job; their records are on disk.)
- Differences from T16-after (jobs-T16-after.json, features-T16-after.json):
  - Jobs: 60 -> 61. New: 86c0f29e-5106-47d2-876e-fe99652a077a (created 2026-10-30T07:12:03Z), state `stuck` (new count stuck 1). All 60 earlier jobs: id/state/waiting_for identical.
  - Feature a32f6a77-652d-43e8-be72-eec27b24617f: state paused -> paused; pause_step `checks_fixup` -> `job`; pause_choices [try_again,carry_on,stop] -> [try_again,replan,stop]; updated_at 2026-10-29T18:24:59Z -> 2026-10-30T07:12:56Z; plan approved; job 1 made.
  - Feature afee12a6-2d50-466e-8230-ebae45248827 (test-frontend-2): waiting_for_plan_approval -> `stopped` (updated_at 2026-10-30T06:55:49Z; the owner stopped it).
  - 4327e359 and 45b340bf: unchanged.

## Feature a32f6a77 and job 86c0f29e
- GET /v1/features/a32f6a77-652d-43e8-be72-eec27b24617f -> 200 (feature-a32f6a77-T18.json), verbatim: state `paused`; pause_step `job`; pause_reason `Job 1 (Scaffold the Vite + Tailwind entry point) is stuck: The model gave no usable scenario proposal in 3 attempts.`; pause_choices `["try_again","replan","stop"]`; pause_suggested `try_again`; current_job 1; paused_job `{"index":1,"job_id":"86c0f29e-5106-47d2-876e-fe99652a077a","outcome":"stuck"}`; plan_approved_at set; branch ken-code/feature-a32f6a77-652d-43e8-be72-eec27b24617f.
- Its saved jobs list: 1. "Scaffold the Vite + Tailwind entry point", job id 86c0f29e-5106-47d2-876e-fe99652a077a, outcome `stuck`. (Jobs 2-4 are not made yet; the plan holds 4 jobs, "total":4.)
- GET .../live -> 200 `{"kind":"waiting","step":null,"thinking":"","words":"","waiting":"Waiting for you"}`. GET .../commentary -> 200 (list of lines, first: "The feature paused: Job 1 (Scaffold the Vite + Tailwind entry point) is stuck: The model gave no usable scenario proposal in 3 attempts.").
- GET /v1/jobs/86c0f29e-5106-47d2-876e-fe99652a077a (job-86c0f29e-T18.json), verbatim: state `stuck`; waiting_for `null`; stage `null`; worktree `null`; branch `null`; feature `{id a32f6a77-..., index 1, total 4, branch ken-code/feature-a32f6a77-...}`. stuck.reason `The model gave no usable scenario proposal in 3 attempts.`; stuck.failing_check `scenario_proposal`; the 3 refusals: (1) a new step contained "/" ("package.json lists react, react-dom, ..."), (2) "The proposal leaves out the feature check "Scaffolded project boots and renders a blank page"", (3) "The proposal changes the feature check "Scaffolded project boots and renders a blank page" (steps)".
- 4327e359-279f-42b4-a746-cb91ac6dedb1 (test-frontend-3), verbatim: state `paused` (NOT stopped); pause_step `checks_fixup`; pause_reason `The feature model's checks did not fit the expected form 3 times: job 3 has no feature check.`.
- Try again on a32f6a77 at pause_step `job`, code at HEAD (not run; needs the restarted server):
  - Phone: sendTryAgain(client, id, note) mobile/src/ui/featureFinish.ts:110-115 -> client.tryAgainFeature (mobile/src/api/client.ts:693-). Note box: label/placeholder "What should change?" (TRY_AGAIN_NOTE_LABEL, featureFinish.ts:102), trimmed by tryAgainNote (:105), box mobile/src/app/feature/[id].tsx:~480-492 (testID feature-try-again-note), optional.
  - Server: POST /v1/features/{id}/try-again server/src/http/featureRoutes.ts:543; body `{note?}` read :546-556 (empty/blank = no note; non-text = 400). `job = pause_step === "job"` (:558) -> `retryFeatureJob(..., note)` (:560) -> server/src/jobs/featureJobs.ts:302-310: sets feature state `running`, current_job 1, progress "job 1 of 4", clears the pause (NO_PAUSE), then `makeJobOf(deps, featureId, 1, note)` (:257-273; with rewrite on, `makeRewrittenJob` featureRoutes.ts:103-116 -> makeFeatureJobWithRewrite). So job 1 is REMADE: a NEW job (new id) is made from the planned job, its request rewritten afresh from the feature branch's latest commit. The stuck 86c0f29e is NOT reused (it stays as the record of the failed try). The decision, with the note if any, is stored in pause_decisions (recordDecision, featureRoutes.ts:44-47, :562).
  - Note destination (M63z, FR128): given to the rewrite and every model call of the new job only (featureJobs.ts:64,76,94,300; jobs.ts:725,765 stores it on the new job's record as `try_again_note`; read jobs.ts:4084). Not kept for later jobs.
  - Because the plan is already approved, no plan approval follows; the owner next sees the feature "Running", then the new job's scenario proposal (with the approved checks marked new, M63x) waiting for approval.
  - Note: the new job's scenario proposal now gets the approved feature checks put in by code (M63x T2, 6fbf87ca), which targets exactly the refusals 2 and 3 above; refusal 1 ("/" in a step) is fixed by 17484931. This needs the restart.

## Bundle host
- `launchctl print gui/$(id -u)/com.harness.bundle-host | grep -E '^\s*(pid|runs) ='` -> `runs = 2`, `pid = 39863` (not restarted). Last mobile/ commit 3567f15b 2026-10-30T11:58:23Z.
- Manifest GET http://127.0.0.1:8081/ (expo-platform: ios) -> 200; bundle GET (curl --max-time 180) -> 4204271 bytes. Full counts in bundle-check-T18.log.
- NEW markers in the served bundle (all >= 1): feature-try-again-note 1 (mobile/src/app/feature/[id].tsx:491), feature-card-arrow- 1, "Hide jobs" 1, "Show jobs" 1, job-feature-link 1, "got stuck before its work started" 1, work_started 1, automaticallyAdjustKeyboardInsets 7, feature-progress-live 1, stepKeywordColour|Given 14 occurrences.
- REMOVED markers (all 0): "Open feature ›" 0, "Open feature ›" 0, feature-card-open- 0, feature-card-hint- 0, feature-card-state-button- 0, feature-progress-commentary 0, feature-card-toggle- 0, "Tap to show its" 0, "Tap to hide its jobs" 0. (getFeatureCommentary = 1 is only the client method in mobile/src/api/client.ts, not UI.)
- The bundle host serves from disk and holds the M63y-M63zb phone code. The phone code is READY; the server is not.

## Phone
- `/usr/local/bin/tailscale status | grep -i iphone-15-pro` -> `100.107.223.61  iphone-15-pro      ryandkenny1@  iOS    -` (online, not marked offline).

## FR114 kit
- `launchctl print gui/$(id -u)/com.harness.server | grep -c KEN_CODE_KITS_DIR` -> 0. `git ls-tree -r --name-only HEAD kits/typescript` -> .gitignore, README.md, biome.json, cucumber.json, features/steps/.gitkeep, kit-placeholder.test.ts, package.json, src/.gitkeep, tsconfig.json; `grep -ic greet` -> 0. No greet sample.

## Ollama
- GET http://127.0.0.1:11434/api/ps -> loaded: ["qwen3-coder-next:latest"] (record only).

## test-frontend-4 sample code
- Folder (GET /v1/projects): /Users/ryankenny/Projects/ken-code/test-frontend-4 (typescript).
- `git log --oneline -5` -> `be1982d Initial commit from the TypeScript starter kit`. `git branch -a` -> `ken-code/feature-a32f6a77-652d-43e8-be72-eec27b24617f` and `* main`. `git log` on the feature branch -> same single commit be1982d; `git diff --stat main <branch>` -> empty (no difference). `git status --porcelain` -> empty. `git ls-files` -> .gitignore README.md biome.json bun.lock cucumber.json features/steps/.gitkeep kit-placeholder.test.ts package.json src/.gitkeep tsconfig.json; `ls -A src` -> .gitkeep only.
- A ken-code/feature-a32f6a77-... branch EXISTS (made when the plan was approved) but holds no commits beyond main.
- Sample code: NONE

## Step list
Moved to M64-T19 (step-list-T18.md was not written here by design).

Verdict: NOT READY — server stale, restart needed (pid 76503 started 2026-10-30T06:42:44Z, before server/shared commits up to 340c28b6 12:45:10Z); nothing running or queued would block a restart
