# M63zo-T1 pre-round check and launch (Round 1 re-run, feature e2e-front-end-screen)

## Code commit and time
- HEAD: a9ba35fdf62094585c0500aee7c3a46ba8f9c928 (commit time 2026-11-06T19:20:07Z)
- 56a978af and 8fe6b99a (M63zn FR139) are ancestors of HEAD: yes, yes
- Check time: 2026-11-06T19:20:25Z (UTC)

## Real server (read-only, GET only)
- com.harness.server: launchd state running, pid 54255, listening 127.0.0.1:7789, started Thu 5 Nov 22:13:12 2026
- GET /v1/jobs: 65 jobs: ready_for_sign_off 57, stuck 3, waiting_for_you 2, approved 2, thrown_away 1 (none running/queued/planning)
- GET /v1/features: 4 features: running 1 (a32f6a77, owner's, left alone), stopped 2 (4327e359, afee12a6), waiting_for_plan_approval 1 (45b340bf)
- GET /v1/projects: 7 projects, all ready
- Busy or idle: no job running/queued/planning; feature a32f6a77 shows state "running".
- Saved: real-jobs-before.json, real-features-before.json, real-projects-before.json (valid JSON)
- Pre-launch `pgrep -fl e2e-runner`: no output (exit 1), no runner running.

## Test server
- `bun run scripts/test-server.ts restart` -> "restarted: pid 62976, port 7799"; exit 0
- `bun run scripts/test-server.ts status` -> "running: pid 62976, port 7799, home /Users/ryankenny/.phone-models-test"; exit 0
- pid 62976, start time Fri 6 Nov 19:20:28 2026 (machine clock UTC), command `bun src/index.ts`
- Started after HEAD commit time (19:20:07Z): yes, by about 21 seconds.
- Model source: per the test-server.ts header, the child reads the real server's job-model.json and coding-models.json (from ~/.phone-models, read-only) and Ollama URL (default http://127.0.0.1:11434). Real model, not a stub.

## Runner launch
- Launch UTC: 2026-11-06T19:20:38Z (launched once; an earlier attempt with a foreground sleep was blocked by a tool hook before executing and launched nothing)
- Command (from server/, T=20261106T192038Z):
  nohup sh -c 'bun run scripts/e2e-runner.ts --base-url http://127.0.0.1:7799 --token-file "$HOME/.phone-models-test/token" --features ../.harness/e2e/test-features.json --name e2e-front-end-screen --real-url http://127.0.0.1:7789 --real-token-file "$HOME/.phone-models/token" > "$0" 2>&1; echo $? > "$1"' "$OUT" "$EXITF" > /dev/null 2>&1 &
- Wrapper pid: 63031 (alive at the first check, elapsed 00:00)
- Runner (bun) pid: not captured; the runner had already exited by the next check (about 6 s later)
- Stdout: /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/stdout/e2e-front-end-screen-20261106T192038Z.txt
- Exit file: /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/stdout/e2e-front-end-screen-20261106T192038Z.exit
- RUNNER ENDED IMMEDIATELY. Exit file contains `1`. Stdout (one line):
  FAIL e2e-front-end-screen: POST /v1/projects was refused with 409: A project named "e2e-front-end-screen" already exists.
- Cause (diagnosis, not acted on): the test server's home (~/.phone-models-test) still holds the project created by the Run 1 attempt (M63zm, launched 2026-11-06T14:44:04Z). Not relaunched, per the packet.

## Token check
- grep -c of the real and test token values against every file written: see the final report (all 0).
