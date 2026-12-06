TASK M63zq-T1 — pre-round check, stop test server, move Run 1's leftovers aside, restart test server on HEAD, read-only snapshot of the real server, and launch the live runner on feature (a) detached

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "live-environment operation (test server stop/move-aside/start, detached long-running launch, read-only snapshot of the owner's server) not settled by one command".

Context:
This is Round 2 of the automatic end-to-end fix loop: Run 3, the re-run of feature `e2e-front-end-screen` after fix milestone M63zp (move-aside command, commits 300a8372 and 08d61fc6) was built. Follow the written routine `.harness/e2e/routine.md`: read "Fixed facts", "(5) Restart the test server on the new code and go back to (1)" and "(1) Run one test feature" steps 1-4, and "Rules that apply throughout". No owner OK is needed: FR137 as amended starts every live run without asking. The worked precedent for the shape of your record is `.harness/evidence/M63zo/precheck-and-launch.md` (Run 2) — read it and follow its sections.

Goal (in this order):
1. Record the code commit (`git rev-parse HEAD` in the repo root), its commit time (`git log -1 --format=%cI HEAD`), and the UTC time. Confirm M63zp's change is in HEAD: `git merge-base --is-ancestor 300a8372 HEAD && git merge-base --is-ancestor 08d61fc6 HEAD && echo yes`.
2. Confirm no e2e-runner process is running: `pgrep -fl e2e-runner` (record output; expect none). If one is running, STOP and return BLOCKED without touching anything.
3. Read-only snapshot of the owner's REAL server (com.harness.server, 127.0.0.1:7789, token file ~/.phone-models/token): its pid (`launchctl list | grep com.harness.server` and/or `lsof -nP -iTCP:7789 -sTCP:LISTEN`), its start time (`ps -o lstart= -p <pid>`), and GET /v1/jobs, GET /v1/features, GET /v1/projects saved as JSON. GET only. Read the token into a shell variable from the file; never print it or write it anywhere. From the listings, record counts by state and whether anything is running/queued/planning (the busy check, as the routine says; feature a32f6a77 is the owner's paused/running feature — leave it alone, just report it).
4. Routine step (5): from `server/`, `bun run scripts/test-server.ts stop`, then `bun run scripts/test-server.ts status` (must say not running). Record both outputs and exit codes.
5. Routine (5) step 3: from `server/`, `bun run scripts/test-server.ts move-aside --project e2e-front-end-screen`. It must exit 0 and print a line starting `moved: ` (expected: Run 1's leftovers — projects.json entry, project folder, feature db893b7a, job 291c76df, step library). Record the printed output verbatim and the exit code, then `ls -la` the dated folder it names under `~/.phone-models-test/moved-aside/` (list only; do not read token files), and confirm `e2e-front-end-screen` is no longer in `~/.phone-models-test/projects.json` (grep -c). If it exits non-zero or prints `nothing to move:`, record it and STOP: return FAIL without launching.
6. Routine (5) step 4: `bun run scripts/test-server.ts start`, then `status`. Both must exit 0. Record outputs, the test server's pid and its start time (`ps -o lstart=`), and show it started after HEAD's commit time. Record which Ollama URL / model the test server child uses (per the header of server/scripts/test-server.ts and its log).
7. Launch the runner DETACHED on feature `e2e-front-end-screen`, capturing its exit status to a file through a wrapper (as in Run 2). From `server/`, with T=<UTC compact, e.g. 20261106T231500Z>:

   mkdir -p /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/stdout
   OUT=/Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/stdout/e2e-front-end-screen-$T.txt
   EXITF=/Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/stdout/e2e-front-end-screen-$T.exit
   nohup sh -c 'bun run scripts/e2e-runner.ts --base-url http://127.0.0.1:7799 --token-file "$HOME/.phone-models-test/token" --features ../.harness/e2e/test-features.json --name e2e-front-end-screen --real-url http://127.0.0.1:7789 --real-token-file "$HOME/.phone-models/token" > "$0" 2>&1; echo $? > "$1"' "$OUT" "$EXITF" > /dev/null 2>&1 &
   echo $!   (the wrapper pid)

   Within ~15 seconds record the wrapper pid, the bun runner's pid (`pgrep -fl e2e-runner`), and confirm both are alive (`ps -p`). Confirm the stdout file exists, and record its first lines (head -5). Record the new run folder name under .harness/evidence/e2e/ if one has appeared. If the runner already exited (exit file present), record the exit file and stdout — do NOT relaunch.
8. Write everything into `.harness/evidence/M63zq/precheck-and-launch.md` with headed sections: Code commit and time; Runner check; Real server (pid, start time, counts by state, busy or idle); Test server stop; Move-aside (the printed line verbatim, exit code, dated folder listing, projects.json check); Test server start (start/status output, pid, start time vs HEAD commit time, model source); Runner launch (exact command with no token, wrapper pid, runner pid, stdout path, exit-file path, launch UTC time, run folder if known). Save the three real-server listings as `.harness/evidence/M63zq/real-jobs-before.json`, `real-features-before.json`, `real-projects-before.json`.

Acceptance Criteria:
- precheck-and-launch.md exists with all sections filled; the three JSON files exist and are valid JSON.
- move-aside exited 0 and printed a `moved: ` line, recorded verbatim; the dated folder exists and is kept; e2e-front-end-screen is no longer in the test home's projects.json.
- The test server status exits 0 after start and its start time is after HEAD's commit time.
- The runner was launched exactly once, with both --real-url and --real-token-file; the wrapper pid and runner pid are recorded and were alive at the check (or the exit file is recorded if it already ended).
- No token appears in any file you wrote (grep -c the token value, held in a shell variable, against every file you wrote; report the counts, all 0).

Relevant Files:
- .harness/e2e/routine.md, .harness/e2e/test-features.json, server/scripts/test-server.ts (header), server/scripts/e2e-runner.ts (header for options only), .harness/evidence/M63zo/precheck-and-launch.md (precedent)

Files Allowed To Change:
- .harness/evidence/M63zq/ (new files)
- .harness/evidence/e2e/stdout/ (the runner's stdout and exit files)
- The runner itself creates .harness/evidence/e2e/<run id>/ — expected.
- The test home ~/.phone-models-test (changed only by the test-server.ts stop/move-aside/start commands)

Constraints:
- Never restart, stop or send a non-GET request to the real server (port 7789). Never touch feature a32f6a77.
- Do not launch the runner more than once. Do not wait for it to finish; return right after step 8.
- No source or test edits. No git commit, add, stash, reset or checkout.
- Do not print or store any token.
- Foreground commands only, except the one detached launch. No polling loops.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run scripts/test-server.ts status; echo "status exit $?"; pgrep -fl e2e-runner; ls -la /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/stdout/ /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zq/ ~/.phone-models-test/moved-aside/; grep -c e2e-front-end-screen ~/.phone-models-test/projects.json; for f in /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zq/*.json; do python3 -m json.tool "$f" >/dev/null && echo "$f ok"; done

Return:
- Summary, Files changed, Tests run, Test result, code commit, move-aside printed line, dated folder, wrapper pid, runner pid, stdout path, exit-file path, launch UTC time, run folder (if known), real server pid and start time, test server pid and start time, Unresolved issues
