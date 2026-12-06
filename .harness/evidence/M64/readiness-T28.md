# M64-T28 readiness (2026-11-05)

## Pre-check (read-only, before the restart)
- `launchctl print gui/$(id -u)/com.harness.server` -> `state = running`, `runs = 32`, `pid = 95088`; `ps -o lstart= -p 95088` -> `Fri 30 Oct 14:33:23 2026`.
- `git log -10 --format='%h %cI %s' -- server shared` newest: `d8a49db3 2026-11-05T20:30:37Z` (M63zh T9 test-only), then `8f996098 2026-11-05T01:28:58Z`, `4029b880`, `b57d1665 2026-11-04T21:53:00Z` (stopped_reason), M63zg `26d36877 2ee513b1 36d01644 ea1eab16`. The process started 30 Oct, before all of them: STALE. (Judged by server/shared commit times, not HEAD.)
- GET /v1/jobs per state (jobs-T28-before.json): approved 2, ready_for_sign_off 57, stuck 3, thrown_away 1, waiting_for_you 1; queue_mode start_at_once. None running, queued, asking, clarifying, planning, checking or interrupted. Present and fine: approved d87a1ed7 and 763cdd49 (m52-ts, long known); stuck 0bbe98be, 7803dada, 86c0f29e (test-frontend-4); waiting_for_you 94f7e227 (m52-ts, waiting on the owner).
- GET /v1/features (features-T28-before.json): paused 1 (a32f6a77), stopped 2 (4327e359, afee12a6), waiting_for_plan_approval 1 (45b340bf, untouched since 2026-10-28T09:16:54Z; waiting on the owner, not running). Nothing running or holding the queue. Judgement: the plan-approval wait is an owner wait like a job waiting for approval, so the restart was allowed.
- Token grep count: jobs-T28-before.json 0, features-T28-before.json 0.

## Restart
- Command: `launchctl kickstart -k gui/$(id -u)/com.harness.server` run ONCE; exit 0; 2026-11-05T22:13:12Z. Old pid 95088 (runs 32) -> new pid 54255 (runs 33).
- Health: GET /v1/state -> 200 on the first check (the `sleep 5` was refused by the harness hook; the one curl was run immediately and was healthy).

## Server
- `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` -> exit 0 (readiness-T28-server.exit = 0), `failures: 0`. Key lines: `OK launchd: state=running pid=54255`; `OK process-start: Thu  5 Nov 22:13:12 2026`; `OK started-after-head: process start 1793916792 > HEAD commit time 1793916684`; `OK server-reply: GET /v1/state -> 200`; `OK model-installed: qwen3-coder-next:latest`.
- New process start 2026-11-05 22:13:12 (local clock shown as UTC by the script) is after the newest server/shared commit d8a49db3 (2026-11-05T20:30:37Z). Judged by server/shared commit times, not HEAD.

## Routes (GET, authenticated)
- /v1/features 200, /v1/jobs 200, /v1/projects 200, /v1/features/a32f6a77-652d-43e8-be72-eec27b24617f 200, its /live 200, its /commentary 200, /v1/jobs/0bbe98be-c7b8-40e0-a3d3-965b3aecba90 200.
- M63zh server field: `stopped_reason` on a feature's job entries (b57d1665; set only on tries that end after this server code runs: "Stuck: ..." or "Thrown away."). The three existing tries of a32f6a77 ended before the restart, so they carry no stopped_reason: `{86c0f29e outcome stuck, 7803dada outcome stuck, 0bbe98be outcome stuck}` with `stopped_reason: null/absent`. Nothing newly visible on stored data, as expected; the field appears for the next try that ends.
- Saved: jobs-T28-after.json, features-T28-after.json, feature-a32f6a77-T28.json, job-0bbe98be-T28.json; token grep count 0 each (all eight T28 json files).

## Jobs and features
- Jobs after: approved 2, ready_for_sign_off 57, stuck 3, thrown_away 1, waiting_for_you 1 - identical to before; `diff <(jq -S . before) <(jq -S . after)` empty for jobs; none interrupted.
- Features: `diff` of jq -S before/after is EMPTY (no field differs, not even updated_at).
- a32f6a77: state `paused`, pause_step `job`, pause_reason `Job 1 (Scaffold the Vite + Tailwind entry point) is stuck: The step definitions failed their checks 4 times; the last failure was the typecheck.`, pause_choices `["try_again","replan","stop"]` (replan offered), pause_suggested `try_again`. Not started running by the restart.
- 4327e359: state `stopped`. (afee12a6 `stopped`; 45b340bf `waiting_for_plan_approval`.)

## Bundle host (not restarted)
- `launchctl print gui/$(id -u)/com.harness.bundle-host` -> `runs = 2`, `pid = 39863` (same as T22; process start Mon 19 Oct 18:31:35 2026; serves source from disk). Last mobile commit `cbfe0a4e 2026-11-04T21:46:04Z` (M63zh T3), `17167438`, `20745ceb` (M63ze T3).
- Manifest GET http://127.0.0.1:8081/ (expo-platform: ios) -> 200; bundle GET (curl --max-time 180) -> 200, 4221314 bytes (T22: 4213231, so rebuilt with the new code).
- FR129 markers: `#6D28D9` 1 (mobile/src/ui/look.ts:110), `#C4B5FD` 1 (look.ts:156), `PASSED` 2 (mobile/src/ui/jobsScreen.ts:553), `job-signoff` 1, `signoff-approve` 1, `CHECKS · ` 3.
- M63ze (checks-sent-back note, mobile/src/app/job/[id].tsx testID `job-untestable-note`; mobile/src/ui/jobsScreen.ts `untestableNote()`): `job-untestable-note` 1, `untestable_note` 1. The note sentence text comes from the server's untestable_note, so these two identifiers are the markers in the bundle.
- M63zh (mobile/src/ui/featurePlan.ts:108 "1 earlier try"/"n earlier tries"; :124 "An earlier try of job"; mobile/src/app/job/[id].tsx:415 "Latest try: ", :423 "Open the latest try", testID job-earlier-try-link :421): `earlier tries` 2, `An earlier try of job` 1, `Open the latest try` 1, `Latest try: ` 1, `job-earlier-try-link` 1. All >= 1. Full output: bundle-check-T28.log.

## Phone
- `/usr/local/bin/tailscale status | grep -i iphone-15-pro` -> `100.107.223.61  iphone-15-pro      ryandkenny1@  iOS    -` (no "offline" text, i.e. online/idle; T22 showed offline).
- Phone: ONLINE

## test-frontend-4 sample code
- /Users/ryankenny/Projects/ken-code/test-frontend-4: `git log --oneline -5` -> `be1982d Initial commit from the TypeScript starter kit`; `git branch -a` -> `+ ken-code/0bbe98be-...`, `+ ken-code/7803dada-...`, `ken-code/feature-a32f6a77-...`, `* main`; `git status --short` empty; `git ls-files` holds only starter-kit files (.gitignore README.md biome.json bun.lock cucumber.json features/steps/.gitkeep kit-placeholder.test.ts package.json src/.gitkeep tsconfig.json).
- Sample code: NONE

## Ollama
- GET http://127.0.0.1:11434/api/ps -> loaded models: `qwen3-coder-next:latest` (record only).

Verdict: READY
