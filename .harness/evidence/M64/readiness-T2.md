# M64-T2 readiness after the one authorised restart

## Restart
- Pre-check: authenticated GET /v1/jobs -> 60 jobs: ready_for_sign_off 57, approved 2, waiting_for_you 1 (94f7e227-... waiting_for "approval"). None running, queued or interrupted; nothing held the queue.
- Command (run once): `launchctl kickstart -k gui/$(id -u)/com.harness.server` -> exit 0, at 2026-10-27T17:59:58Z.
- launchctl before: `runs = 26`, `pid = 58886`. After: `state = running`, `runs = 27`, `pid = 27960`.
- Health: GET /v1/state -> 200 on the first check.

## Server
- `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` -> exit 0 (readiness-T2-server.exit = 0), `failures: 0`; log: readiness-T2-server.log.
  - `OK launchd: state=running pid=27960`
  - `OK process-start: Tue 27 Oct 17:59:58 2026 (epoch 1793123998)`
  - `OK started-after-head: process start 1793123998 > HEAD commit time 1793123026` (HEAD 5f897f47 is a .harness-only commit)
- `ps -o lstart= -p 27960` -> Tue 27 Oct 17:59:58 2026.
- `git log -1 --format='%H %cI' -- server` -> c7e5192382efbe7d4c02de54b4e64668fd550bef 2026-10-27T15:11:00Z; same for `-- shared`. The process started 2h49m after both, so it runs the current server/ and shared/ code.

## Feature route
- GET /v1/features -> 200, body `{"features":[]}` (T1: 404).
- GET /v1/features/nonexistent -> 404 `feature_not_found` (route exists, no such feature).
- Controls: GET /v1/jobs -> 200; GET /v1/projects -> 200.

## Jobs after restart
- GET /v1/jobs saved to jobs-after-restart.json; token occurrences: 0.
- State counts before (jobs-before.json) and after: both `{waiting_for_you: 1, approved: 2, ready_for_sign_off: 57}`. No job interrupted.
- Job 94f7e227-ab7a-488d-8fb9-4987fed36d7c: `waiting_for_you`, waiting_for `approval` — unchanged.

## Bundle host
- launchctl com.harness.bundle-host: `runs = 2`, `pid = 39863` (not restarted).
- Manifest GET http://127.0.0.1:8081/ (expo-platform: ios) -> 200, createdAt 2026-10-27T18:00:33.924Z (request time).
- Bundle GET (curl --max-time 180) -> 200, 4140625 bytes. Marker counts (bundle-check-T2.log): `Ask for feature` 1; `feature-plan-approve` 1; `Try again (suggested)` 1; `Nothing was merged or pushed.` 1; `feature-checks-progress` 1; literal `feature checks pass` 0 (the progress line is built from parts, not one literal; the testID is present).
- `git log -1 -- mobile` -> 78765a8b 2026-10-27T17:24:48Z (test-only); `-- mobile/src` -> ea2dd388 (2026-10-27T16:08:05Z). No newer mobile commit than T1 saw.

## Phone
- `/usr/local/bin/tailscale status`: `100.107.223.61  iphone-15-pro  ryandkenny1@  iOS  -` (listed, not marked offline).

## Project m52-ts
- `git status --short` -> empty; current branch `main`.
- Branches: main, ken-code/763cdd49-52c0-4279-add7-67b313b9bb38, ken-code/d87a1ed7-19ae-4312-9dcd-dac33f1c4e37. No ken-code/feature-*.

## Ollama
- GET /api/ps: `qwen3.8:27b` loaded (17.4 GB); nothing else listed; no job running.

Verdict: READY
