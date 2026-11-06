# M63zm-T1 pre-round check and launch (round 1, feature e2e-front-end-screen)

## Code commit and time
- HEAD: 114a16c9d654f6cdef65ef6d3ad4d2aea3bed99b (commit time 2026-11-06T13:44:32Z)
- Check time: 2026-11-06T14:43:46Z (UTC)

## Real server (read-only, GET only)
- com.harness.server: launchd state running, pid 54255, listening 127.0.0.1:7789, started Thu 5 Nov 22:13:12 2026
- GET /v1/jobs: 65 jobs: ready_for_sign_off 57, stuck 3, waiting_for_you 2, approved 2, thrown_away 1 (none running/queued/planning)
- GET /v1/features: 4 features: stopped 2 (4327e359, afee12a6), running 1 (a32f6a77, the owner's feature, left alone), waiting_for_plan_approval 1 (45b340bf)
- GET /v1/projects: 7 projects, all ready
- Busy or idle: no job is running/queued/planning, but the listing shows feature a32f6a77 with state "running" (the packet/routine call it paused). The runner's own busy check decides whether it proceeds.
- Saved: real-jobs-before.json, real-features-before.json, real-projects-before.json (valid JSON)
- Pre-launch `pgrep -fl e2e-runner`: no output (exit 1), so no runner was running.

## Test server
- `bun run scripts/test-server.ts restart` -> "restarted: pid 44395, port 7799"; exit 0
- `bun run scripts/test-server.ts status` -> "running: pid 44395, port 7799, home /Users/ryankenny/.phone-models-test"; exit 0
- pid 44395, start time Fri 6 Nov 14:43:50 2026 (machine clock is UTC, matches `date -u`), command `bun src/index.ts`
- Started after HEAD commit time (13:44:32Z): yes, by about 1 hour.
- Model source: per the test-server.ts header the child reads the real server's job-model.json and coding-models.json (from ~/.phone-models, read-only) and Ollama URL (default http://127.0.0.1:11434, no --ollama-url passed). Real model, not a stub.

## Runner launch
- Launch UTC: 2026-11-06T14:44:04Z (run once; a first attempt was blocked by a tool hook before executing and launched nothing)
- Command (from server/, T=20261106T144404Z):
  nohup sh -c 'bun run scripts/e2e-runner.ts --base-url http://127.0.0.1:7799 --token-file "$HOME/.phone-models-test/token" --features ../.harness/e2e/test-features.json --name e2e-front-end-screen --real-url http://127.0.0.1:7789 --real-token-file "$HOME/.phone-models/token" > "$0" 2>&1; echo $? > "$1"' "$OUT" "$EXITF" > /dev/null 2>&1 &
- Wrapper pid: 44457 (alive at check, elapsed 00:11)
- Runner (bun) pid: 44459 (alive at check)
- Stdout: /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/stdout/e2e-front-end-screen-20261106T144404Z.txt (exists, empty at check)
- Exit file (written when the run ends): /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/stdout/e2e-front-end-screen-20261106T144404Z.exit (not yet present)
