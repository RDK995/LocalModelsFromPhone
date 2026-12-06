TASK M63zo-T1 — pre-round read-only check, test server on HEAD, and launch of the live runner on feature (a) as a detached process

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "live-environment operation (test server restart, detached long-running launch, read-only snapshot of the owner's server) not settled by one command".

Context:
This is Round 1 of the automatic end-to-end loop (Run 2: the re-run of the feature that failed in Run 1, after fix milestone M63zn was built; routine step (5) then step (1)) of the written routine `.harness/e2e/routine.md` (read sections "Fixed facts", "(1) Run one test feature" steps 1-4, and "Rules that apply throughout"). The owner OK'd this one long detached run on 2026-11-06 ("Yes, start it (Recommended)"). Read .harness/evidence/M63zm/precheck-and-launch.md as the worked precedent for the shape of your record (Run 1). You do the steps up to and including the launch, then return immediately — you do NOT wait for the run to finish (it takes an hour or more). The coordinating session waits for it.

Goal:
1. Record the code commit (`git rev-parse HEAD` in the repo root) and the UTC time.
2. Read-only snapshot of the owner's REAL server (com.harness.server, 127.0.0.1:7789, token file ~/.phone-models/token): its pid (`launchctl print gui/$(id -u)/com.harness.server` and/or `lsof -nP -iTCP:7789 -sTCP:LISTEN`), its start time (`ps -o lstart= -p <pid>`), and GET /v1/jobs, GET /v1/features, GET /v1/projects saved as JSON. GET requests ONLY. Read the token into a shell variable from the file; never print it or write it to any file.
3. Confirm no e2e-runner process is already running (`pgrep -fl e2e-runner` — record the output).
4. Restart the TEST server on HEAD's code (routine step (5): HEAD includes M63zn's FR139 change, commits 56a978af and 8fe6b99a - confirm with `git merge-base --is-ancestor 56a978af HEAD && echo yes`): from `server/`, `bun run scripts/test-server.ts restart` then `bun run scripts/test-server.ts status`; both must exit 0. Record both outputs and exit codes, the test server's pid and its start time (`ps -o lstart=`), and show it started after HEAD's commit time (`git log -1 --format=%cI HEAD`). Record which Ollama URL / model files the test server child uses (per the header of server/scripts/test-server.ts: the real server's job-model.json and coding-models.json and Ollama URL) — i.e. it uses the real model, not a stub. Do not restart or stop the real server, ever.
5. Launch the runner DETACHED on feature `e2e-front-end-screen` (feature (a), first in .harness/e2e/test-features.json), capturing its exit status to a file (routine step (1).4 loses the exit status with plain `nohup ... &`; fix that with a wrapper). From `server/`, with T=<UTC time compact, e.g. 20261106T101500Z>:

   mkdir -p /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/stdout
   OUT=/Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/stdout/e2e-front-end-screen-$T.txt
   EXITF=/Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/stdout/e2e-front-end-screen-$T.exit
   nohup sh -c 'bun run scripts/e2e-runner.ts --base-url http://127.0.0.1:7799 --token-file "$HOME/.phone-models-test/token" --features ../.harness/e2e/test-features.json --name e2e-front-end-screen --real-url http://127.0.0.1:7789 --real-token-file "$HOME/.phone-models/token" > "$0" 2>&1; echo $? > "$1"' "$OUT" "$EXITF" > /dev/null 2>&1 &
   echo $! (the wrapper pid)

   Then within ~10 seconds record the wrapper pid, the bun runner's pid (`pgrep -fl e2e-runner`), and confirm both are alive (`ps -p`). Confirm the stdout file exists. If the runner already exited (exit file present), record its contents and the stdout file — do not relaunch.
6. Write everything into `.harness/evidence/M63zo/precheck-and-launch.md` with headed sections: Code commit and time; Real server (pid, start time, job/feature/project counts by state, busy or idle as far as the listings show: anything running/queued/planning); Test server (restart/status output, pid, start time vs HEAD commit time, model source); Runner launch (exact command with no token, wrapper pid, runner pid, stdout path, exit-file path, launch UTC time). Save the three real-server listings as `.harness/evidence/M63zo/real-jobs-before.json`, `real-features-before.json`, `real-projects-before.json`.

Acceptance Criteria:
- precheck-and-launch.md exists with all four sections filled; the three JSON files exist and are valid JSON.
- The test server status exits 0 and its start time is after HEAD's commit time.
- The runner was launched once, with both --real-url and --real-token-file; the wrapper pid and runner pid are recorded and were alive at the check (or the exit file is recorded if it already ended).
- No token appears in any file you wrote (`grep -c` the token value against every file you wrote, using a variable; report the counts, all 0).

Relevant Files:
- .harness/e2e/routine.md, .harness/e2e/test-features.json, server/scripts/test-server.ts (header), server/scripts/e2e-runner.ts (header for options only)

Files Allowed To Change:
- .harness/evidence/M63zo/ (new files)
- .harness/evidence/e2e/stdout/ (the runner's stdout and exit files)
- The runner itself will create .harness/evidence/e2e/<run id>/ — that is expected.

Constraints:
- Never restart, stop or send a non-GET request to the real server (port 7789). Never touch feature a32f6a77.
- Do not launch the runner more than once. Do not wait for it to finish; return right after step 6.
- No source or test edits. No git commit, add, stash, reset or checkout.
- Do not print or store any token.
- Foreground commands only except the one detached launch.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run scripts/test-server.ts status; echo "status exit $?"; pgrep -fl e2e-runner; ls -la /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/stdout/ /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zo/; for f in /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zo/*.json; do python3 -m json.tool "$f" >/dev/null && echo "$f ok"; done

Return:
- Summary, Files changed, Tests run, Test result, code commit, wrapper pid, runner pid, stdout path, exit-file path, launch UTC time, real server pid and start time, test server pid and start time, Unresolved issues
