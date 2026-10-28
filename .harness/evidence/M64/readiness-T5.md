# M64-T5 readiness after the one authorised restart

## Restart
- Pre-check (GET only): /v1/jobs -> 60 jobs: ready_for_sign_off 57, approved 2, waiting_for_you 1 (94f7e227-... waiting_for "approval"). None running, queued or interrupted. GET /v1/features -> `{"features":[]}`. Nothing held the queue.
- Command (run once): `launchctl kickstart -k gui/$(id -u)/com.harness.server` -> exit 0, at 2026-10-28T06:34:51Z.
- launchctl before: `runs = 27`, `pid = 27960`. After: `state = running`, `runs = 28`, `pid = 19459`.
- Health: GET /v1/state -> 200 on the first check (a foreground `sleep` is blocked by policy, so none was used).

## Server
- `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` -> exit 0 (readiness-T5-server.exit = 0), `failures: 0`; log: readiness-T5-server.log.
  - `OK launchd: state=running pid=19459`
  - `OK process-start: Wed 28 Oct 06:34:51 2026 (epoch 1793169291)`
  - `OK started-after-head: process start 1793169291 > HEAD commit time 1793169271` (HEAD 5418964b is a .harness-only commit; judged by server/shared commit times below)
- `ps -o lstart= -p 19459` -> Wed 28 Oct 06:34:51 2026.
- `git log -3 --format='%h %cI %s' -- server shared`: 0ccba4b9 2026-10-28T05:16:26Z (test-only), c815700c 2026-10-27T21:23:19Z (M63a FR110), c7e51923 2026-10-27T15:11:00Z. The process started 06:34:51Z, after all of them, so it runs c815700c and the last server/shared code.

## Feature route
- GET /v1/features -> 200, body `{"features":[]}`.
- Controls: GET /v1/jobs -> 200; GET /v1/projects -> 200.

## Jobs after restart
- GET /v1/jobs saved to jobs-after-restart-T5.json; token occurrences: 0.
- State counts T4 (jobs-T4.json) and after: both 60 jobs `{waiting_for_you: 1, approved: 2, ready_for_sign_off: 57}`. No job interrupted.
- Job 94f7e227-ab7a-488d-8fb9-4987fed36d7c: `waiting_for_you`, waiting_for `approval` — unchanged.

## Bundle host
- launchctl com.harness.bundle-host: `runs = 2`, `pid = 39863` (not restarted).
- Manifest GET http://127.0.0.1:8081/ (expo-platform: ios) -> 200, createdAt 2026-10-28T06:35:09.305Z.
- Bundle GET (curl --max-time 180) -> 200, 4155843 bytes (same as T4). Markers (bundle-check-T5.log): jobs-tab-features 1, jobs-tab-jobs 1, feature-card-toggle- 1, feature-card-open- 1, Open feature 1, Pick a project to start a feature 1.
- Last mobile commit aea7f04e 2026-10-27T22:14:14Z; no later mobile commit.

## Phone
- `/usr/local/bin/tailscale status`: `100.107.223.61  iphone-15-pro  ryandkenny1@  iOS  -` (not marked offline).

## Project m52-ts
- `git status --short` -> empty; current branch `main`.
- Branches: main, ken-code/763cdd49-52c0-4279-add7-67b313b9bb38, ken-code/d87a1ed7-19ae-4312-9dcd-dac33f1c4e37. No ken-code/feature-*.

## Ollama
- GET /api/ps: `aratan/qwen3.7-abliterated-35b-q4:latest` loaded (23.7 GB); no job running. Recorded only.

Verdict: READY
