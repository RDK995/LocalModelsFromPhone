# M64-T22 readiness re-check after M63zc-M63zd (read-only, NO restart) - 2026-11-03

GET requests only. Token never printed (grep count 0 in jobs-T22.json, features-T22.json, feature-a32f6a77-T22.json). Local clock UTC. Staleness judged by server/shared commit times, not HEAD.

## Server
- `launchctl print gui/$(id -u)/com.harness.server | grep -E '^\s*(pid|runs|state) ='` -> `state = running`, `runs = 32`, `pid = 95088` (same as T20, not restarted).
- `ps -o lstart= -p 95088` -> `Fri 30 Oct 14:33:23 2026`.
- `git log -1 --format='%h %cI' -- server shared` -> `340c28b6 2026-10-30T12:45:10Z`. Server/shared commits newer than the process start: none (0). Server is FRESH.
- HEAD f8c322514513e4a3bd34b47e4834b517d81f6caf; last mobile/ commit `68a08fcd 2026-10-30T17:52:10Z` (mobile only, does not affect the server).
- `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` -> exit 1 (readiness-T22-server.exit = 1; log readiness-T22-server.log). OK: launchd, process-start, commit, server-reply 200, job-model-config, ollama-version 0.32.14, model-installed. The only FAIL is `started-after-head: process start 1793370803 not after HEAD commit time 1793695120`; this is the script's HEAD-time rule tripping on the mobile-only and evidence commits after T20, not a real stale server. `failures: 1`.

## Running work
- GET /v1/jobs 200, /v1/features 200. Jobs per state: approved 2, ready_for_sign_off 57, stuck 1, waiting_for_you 2 (total 62). Features: a32f6a77 paused (job), 4327e359 running, afee12a6 stopped, 45b340bf waiting_for_plan_approval.
- Nothing running as a job, queued, asking, planning, checking or interrupted. BUT feature 4327e359 is in state `running` (progress "job 1 of 4"), and two jobs are waiting_for_you / approval: 94f7e227 (known) and c987393d-e855-4717-9ac3-35ed700f8f95 (NEW).
- Differences vs T20-after:
  - jobs: new job c987393d (absent, now waiting_for_you, waiting_for approval). No other id/state/waiting_for change.
  - features: 4327e359 state paused -> running; pause_step checks_fixup -> null; current_job null -> 1; updated_at 2026-10-29T13:55:38.233Z -> 2026-10-30T16:15:24.376Z; new fields base_commit 0af2ad5849ba8f1b42897114e6eacc9033675342 and branch ken-code/feature-4327e359-279f-42b4-a746-cb91ac6dedb1; plan_approved_at 2026-10-30T16:14:41.012Z; pause_decisions: try_again at 2026-10-30T16:10:56.717Z on step checks_fixup; job_requests[1] job_id c987393d (rewritten).
  - a32f6a77, afee12a6, 45b340bf: no change.
- So the owner DID act on 4327e359 since T20 (Try again at 16:10:56Z, then approved its plan at 16:14:41Z, job 1 "Configure Tailwind CSS" started 16:15:24Z). The owner did nothing with a32f6a77.
- 4327e359 verbatim now: state `running` (pause_step null, pause_reason null).

## Feature a32f6a77
- GET /v1/features/a32f6a77-652d-43e8-be72-eec27b24617f -> 200 (feature-a32f6a77-T22.json). Verbatim:
  - state: `paused`
  - pause_step: `job`
  - pause_reason: `Job 1 (Scaffold the Vite + Tailwind entry point) is stuck: The model gave no usable scenario proposal in 3 attempts.`
  - pause_choices: `["try_again","replan","stop"]`
  - pause_suggested: `try_again`
  - jobs: `[{"id":"86c0f29e-5106-47d2-876e-fe99652a077a","title":"Scaffold the Vite + Tailwind entry point","outcome":"stuck","ended_at":"2026-10-30T07:12:56.971Z"}]`
- /live -> 200 `{"kind":"waiting",...,"waiting":"Waiting for you"}`; /commentary -> 200.

## Bundle host (FR129 markers)
- `launchctl print gui/$(id -u)/com.harness.bundle-host` -> `runs = 2`, `pid = 39863` (not restarted). Manifest GET http://127.0.0.1:8081/ (expo-platform: ios) -> 200; bundle GET (curl --max-time 180) -> 200, 4213231 bytes (T20: 4204271, so it has changed and is rebuilt from disk). Full output: bundle-check-T22.log.
- FR129 markers (all >= 1): `#6D28D9` 1 (mobile/src/ui/look.ts:110, purple And); `#C4B5FD` 1 (look.ts:156); `CHECKS · ` 3 (mobile/src/app/feature/[id].tsx:386 and :611); `PASSED` 2 (mobile/src/ui/jobsScreen.ts:553, labelled count boxes); `job-signoff` 1 and `signoff-approve` 1 (mobile/src/app/job/[id].tsx:723, :810); `feature-plan-job-`/`checks-label` 2 (feature/[id].tsx:389); plus older ones still present: feature-try-again-note 1, job-feature-link 1, feature-card-arrow- 1. (Step-word column and "new" badge, ui/CheckStepsText.tsx:101-150, have no unique ASCII testID; the bundle growth and the colour hex values show the change is served.)
- Removed markers: `Checks:` 0 (removed from feature/[id].tsx by M63zc; source now only has it inside a structure test asserting it is absent: app-routing/featureCheckLayout.structure.test.ts:35); `Tap to show its` 0; `feature-card-open-` 0; `feature-progress-commentary` 0. The trailing "  new" suffix removed from job/[id].tsx is a template string and cannot be searched on its own, so only one distinct string removed by M63zc-M63zd could be counted (the other removed strings are from earlier changes).
- The bundle host serves the current source from disk (new bytes, new markers, removed markers gone).

## Phone
- `/usr/local/bin/tailscale status | grep -i iphone-15-pro` -> `100.107.223.61  iphone-15-pro      ryandkenny1@  iOS    offline, last seen 1m ago`. The iPhone is OFFLINE right now (T20 showed online).

## FR114 kit
- `launchctl print ... com.harness.server | grep -c KEN_CODE_KITS_DIR` -> 0. `git ls-files kits/typescript` holds only placeholders (.gitignore README.md biome.json cucumber.json features/steps/.gitkeep kit-placeholder.test.ts package.json src/.gitkeep tsconfig.json); `git grep -il greet -- kits/typescript` empty.

## Ollama
- GET http://127.0.0.1:11434/api/ps -> loaded models: [] (nothing loaded; record only; T20 had qwen3-coder-next:latest).

## test-frontend-4 sample code
- Folder /Users/ryankenny/Projects/ken-code/test-frontend-4. `git log --oneline -5` -> `be1982d Initial commit from the TypeScript starter kit`. `git branch -a` -> `ken-code/feature-a32f6a77-652d-43e8-be72-eec27b24617f`, `* main` (one ken-code/feature-* branch, no commits beyond main: `git diff --stat main <branch>` empty). `git status --porcelain` empty. `git ls-files` -> .gitignore README.md biome.json bun.lock cucumber.json features/steps/.gitkeep kit-placeholder.test.ts package.json src/.gitkeep tsconfig.json; `ls -A src` -> .gitkeep only.
- Sample code: NONE

Verdict: NOT READY — iPhone is offline in Tailscale, and the owner has live work on 4327e359 (running, job c987393d waiting for approval); server and bundle host are fresh and need no restart
