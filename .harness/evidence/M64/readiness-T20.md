# M64-T20 readiness (one owner-authorised restart of com.harness.server) - 2026-10-30

GET requests only apart from the one restart. Token never printed (grep count 0 in every saved file). Local clock is UTC. Staleness judged by server/shared commit times, not HEAD.

## Pre-check
- `launchctl print gui/$(id -u)/com.harness.server | grep -E '^\s*(pid|runs|state) ='` -> `state = running`, `runs = 31`, `pid = 76503`; `ps -o lstart= -p 76503` -> `Fri 30 Oct 06:42:44 2026`.
- `git log -8 --format='%h %cI %s' -- server shared`: newest 340c28b6 2026-10-30T12:45:10Z (then dfd3791d 10:19:33Z, c4de3a4d 10:09:55Z, c382c927 09:18:03Z, 6fbf87ca 08:26:23Z, 17484931 08:17:52Z). Process started BEFORE all six: STALE.
- GET /v1/jobs and /v1/features -> 200 (jobs-T20-before.json, features-T20-before.json; token grep 0). Jobs 61: approved 2 (d87a1ed7, 763cdd49 - the known two), ready_for_sign_off 57, stuck 1 (86c0f29e), waiting_for_you 1 (94f7e227, waiting_for approval). Features 4: a32f6a77 paused (pause_step job), 4327e359 paused (checks_fixup), afee12a6 stopped, 45b340bf waiting_for_plan_approval.
- Nothing running, queued, asking, planning, checking or interrupted; nothing holds the queue. Restart allowed.

## Restart
- Command: `launchctl kickstart -k gui/$(id -u)/com.harness.server`, run once, exit status 0, at 2026-10-30T14:33:23Z.
- Old pid 76503 (runs 31) -> new pid 95088 (runs 32), `state = running`.
- Health: GET /v1/state -> 200 on the first check (one check, no second restart).

## Server
- `ps -o lstart= -p 95088` -> `Fri 30 Oct 14:33:23 2026`. Newest server/shared commit 340c28b6 12:45:10Z. Process started AFTER it (and after all six commits).
- `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` -> exit 0 (readiness-T20-server.exit = 0; log readiness-T20-server.log): OK launchd pid=95088; OK process-start; OK commit; OK started-after-head (1793370803 > 1793370727); OK server-reply 200; OK job-model-config; OK ollama-version 0.32.14; OK model-installed; `failures: 0`.

## Routes
- GET /v1/features 200, /v1/jobs 200, /v1/projects 200; /v1/features/a32f6a77-... 200; its /live 200 (`{"kind":"waiting",...,"waiting":"Waiting for you"}`); its /commentary 200; /v1/jobs/86c0f29e-5106-47d2-876e-fe99652a077a 200.
- Job 86c0f29e now carries the M63y fields. Verbatim: state `stuck`; waiting_for `null`; actions `{"send_back":false,"throw_away":false,"delete":true,"stop":false,"resume":false}`; work_started `false`. (At T18 both were null/absent.)
- Saved: jobs-T20-after.json, features-T20-after.json, feature-a32f6a77-T20.json, job-86c0f29e-T20.json.

## Jobs and features
- Jobs per-state counts before and after identical: approved 2, ready_for_sign_off 57, stuck 1, waiting_for_you 1. id/state/waiting_for diff of all 61 jobs: none. No job turned interrupted. 94f7e227 still waiting_for_you / approval; 86c0f29e still stuck.
- Features: full sorted JSON diff before vs after -> no difference at all (not even updated_at).
- a32f6a77 verbatim: state `paused`; pause_step `job`; pause_reason `Job 1 (Scaffold the Vite + Tailwind entry point) is stuck: The model gave no usable scenario proposal in 3 attempts.`; pause_choices `["try_again","replan","stop"]`; pause_suggested `try_again`. Not started running by the restart.
- 4327e359 verbatim: state `paused`; pause_step `checks_fixup`; pause_reason `The feature model's checks did not fit the expected form 3 times: job 3 has no feature check.`

## Bundle host
- `launchctl print gui/$(id -u)/com.harness.bundle-host` -> `runs = 2`, `pid = 39863` (same as T18; NOT restarted). Last mobile/ commit 3567f15b 2026-10-30T11:58:23Z.
- Manifest GET http://127.0.0.1:8081/ (expo-platform: ios) -> 200; bundle GET (curl --max-time 180) -> 200, 4204271 bytes (same as T18). Markers all >= 1: feature-try-again-note 1, feature-card-arrow- 1, Hide jobs 1, Show jobs 1, job-feature-link 1, "got stuck before its work started" 1, work_started 1, automaticallyAdjustKeyboardInsets 7, feature-progress-live 1; removed markers 0. Full output: bundle-check-T20.log.

## Phone
- `/usr/local/bin/tailscale status | grep -i iphone-15-pro` -> `100.107.223.61  iphone-15-pro      ryandkenny1@  iOS    -` (online).

## test-frontend-4 sample code
- /Users/ryankenny/Projects/ken-code/test-frontend-4: `git log --oneline -5` -> `be1982d Initial commit from the TypeScript starter kit`; branches `ken-code/feature-a32f6a77-...` and `* main`; `git diff --stat main <branch>` empty; `git status --porcelain` empty; `git ls-files` -> .gitignore README.md biome.json bun.lock cucumber.json features/steps/.gitkeep kit-placeholder.test.ts package.json src/.gitkeep tsconfig.json; `ls -A src` -> .gitkeep only.
- Sample code: NONE

## Ollama
- GET http://127.0.0.1:11434/api/ps -> loaded: ["qwen3-coder-next:latest"] (record only).

Verdict: READY
