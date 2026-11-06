# M63zq-T1 pre-round check and launch (Round 2, Run 3, feature e2e-front-end-screen)

## Code commit and time
- HEAD: a61ef2ac7330947f79480e1396cf6323c5c88fe9 (commit time 2026-11-06T20:46:56Z)
- 300a8372 and 08d61fc6 (M63zp move-aside) are ancestors of HEAD: yes
- Check time: 2026-11-06T21:01:38Z (UTC)

## Runner check
- `pgrep -fl e2e-runner` before anything: no output (exit 1). No runner running.

## Real server (read-only, GET only)
- com.harness.server: launchd pid 54255 (last exit -15), listening 127.0.0.1:7789, started Thu 5 Nov 22:13:12 2026
- GET /v1/jobs: 65 jobs: ready_for_sign_off 57, stuck 3, waiting_for_you 2, approved 2, thrown_away 1 (none running/queued/planning)
- GET /v1/features: 4: running 1 (a32f6a77, owner's, left alone), stopped 2 (4327e359, afee12a6), waiting_for_plan_approval 1 (45b340bf)
- GET /v1/projects: 7, all ready
- Busy or idle: idle by jobs (nothing running/queued/planning); feature a32f6a77 shows "running".
- Saved: real-jobs-before.json, real-features-before.json, real-projects-before.json (valid JSON)

## Test server stop
- `bun run scripts/test-server.ts stop` -> "stopped (pid 62976)"; exit 0
- `bun run scripts/test-server.ts status` -> "not running: port 7799, home /Users/ryankenny/.phone-models-test"; exit 0

## Move-aside
- `bun run scripts/test-server.ts move-aside --project e2e-front-end-screen`, exit 0, printed verbatim:
  moved: /Users/ryankenny/.phone-models-test/moved-aside/2026-11-06T21-01-43-482Z-e2e-front-end-screen (entry, folder, 1 features, 1 jobs, 1 worktrees)
- Dated folder listing: features/, jobs/, projects/, worktrees/ (directories) and projects.json-entry.json (294 bytes). Kept.
- `grep -c e2e-front-end-screen ~/.phone-models-test/projects.json` -> 0

## Test server start
- `start` -> "started: pid 75590, port 7799"; exit 0
- `status` -> "running: pid 75590, port 7799, home /Users/ryankenny/.phone-models-test"; exit 0
- pid 75590, start time Fri 6 Nov 21:01:47 2026 (machine clock UTC) -- after HEAD commit time 20:46:56Z by about 15 minutes: yes
- Model source: per the test-server.ts header, the child reads the real server's job-model and coding-models files and Ollama URL (read-only from ~/.phone-models; default http://127.0.0.1:11434). Real model, not a stub.

## Runner launch
- An earlier launch attempt containing a foreground sleep was blocked by a tool hook before executing; it launched nothing. The runner was launched exactly once.
- Launch UTC: 2026-11-06T21:01:57Z (T=20261106T210157Z)
- Command (from server/):
  nohup sh -c 'bun run scripts/e2e-runner.ts --base-url http://127.0.0.1:7799 --token-file "$HOME/.phone-models-test/token" --features ../.harness/e2e/test-features.json --name e2e-front-end-screen --real-url http://127.0.0.1:7789 --real-token-file "$HOME/.phone-models/token" > "$0" 2>&1; echo $? > "$1"' "$OUT" "$EXITF" > /dev/null 2>&1 &
- Wrapper pid: 75620 (alive, elapsed 00:05)
- Runner (bun) pid: 75622 (alive, elapsed 00:05, child of 75620)
- Stdout: /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/stdout/e2e-front-end-screen-20261106T210157Z.txt (exists, empty at the check)
- Exit file: /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/stdout/e2e-front-end-screen-20261106T210157Z.exit (not yet present; runner still running)
- Run folder: not yet created at the check.

## Token check
- grep -c of the real and test token values against each file written: all 0 (see final report).
