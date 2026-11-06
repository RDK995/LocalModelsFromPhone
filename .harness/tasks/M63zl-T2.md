TASK M63zl-T2 — the loop's written routine (FR137, FR138, AC134)

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "a procedure document whose required contents are listed one by one below; checked by reading and grep".

Goal:
Write the routine a Claude session follows to run the automatic end-to-end fix loop: /Users/ryankenny/Projects/CodingHarnessv2/.harness/e2e/routine.md (new). Plain, numbered, exact. It is instructions for a coordinating Claude session, not for the owner.

Relevant Requirements (read them in full):
- .harness/requirements.md lines 1540-1595 (FR134-FR138), 2612-2632 (AC132-AC135), and the edge cases at 2955-2966.
- The owner's way of being asked (for step 3): /Users/ryankenny/.claude/CLAUDE.md, section "Ask questions like I'm 10" — read it; the routine must tell the session to follow it and include one short worked example of a failure question in that style.

Acceptance Criteria:
- M63zl-AC2: The written routine names each step (1)-(5), the diagnosing agent's inputs (a fresh agent that did not build or run the code, given only that run's evidence and the relevant code), the plain-words question to the owner with its choices (yes, a different fix, stop), how an agreed fix enters .harness/requirements.md as an amendment with the owner's words, the 5-round limit, the round log and what it records, features taken in turn, the end condition (all three passing one after another on the same code commit), that the real server is never restarted and gets read-only requests only, and the final phone run (AC105) with the owner's OK for its restart (FR137, FR138, AC134).

Facts to put in the routine (all exist in the repo; check each path):
- Test features: .harness/e2e/test-features.json (three features, taken in turn in file order: e2e-front-end-screen, e2e-word-count, e2e-list-screen; the owner may edit it). Being written by a parallel task — reference it by path; do not create or edit it.
- Test server (FR134): from server/, `bun run scripts/test-server.ts <start|stop|restart|status>` (see the header of server/scripts/test-server.ts for options; default port 7799, home ~/.phone-models-test, loopback only). The loop may start, stop and restart it without asking. Step (5) restarts it on the new code. Token file is under the test home (find its name in testServerPaths in test-server.ts).
- Runner (FR135/FR136): from server/, `bun run scripts/e2e-runner.ts --base-url http://127.0.0.1:7799 --token-file <test token file> --features ../.harness/e2e/test-features.json --name <feature name> --real-url http://127.0.0.1:7789 --real-token-file ~/.phone-models/token` (the --features/--name option is being added by the parallel task; write it this way). The runner writes its run folder .harness/evidence/e2e/<run id>/ (report.md, feature.json, jobs/, requests.jsonl, git-log.txt, runner.log; read the header of server/scripts/e2e-runner.ts for the exact list) and exits 0 on pass, 1 on fail. A real-model run can take an hour or more, over the 10-minute shell limit: run it as a detached process writing its own log and wait on it with a Monitor until-loop, never sleep-and-poll.
- Real server: com.harness.server on 127.0.0.1:7789. The loop never restarts it and sends it read-only (GET) requests only — the runner's busy check is the only contact. A run during which it became busy says so in its report; the diagnosis treats a stall then as not an app failure. The paused owner feature on it is left alone.
- Step (2) diagnosis: the coordinating session dispatches a FRESH agent (a worker cannot dispatch agents) that did not build or run the code; its inputs are only that run's folder and the relevant code (paths it may read), and it writes .harness/evidence/e2e/<run id>/diagnosis.md with three headed parts: Where it went wrong, Why, Proposed fix (in plain words; if the cause is the model's answer rather than the code, it says so and the fix may be a prompt or rule change).
- Step (3): the session brings the owner the failure and the proposed fix in plain words with three choices: Yes, do this fix / A different fix (the owner says which) / Stop the loop. Nothing is built until the owner says yes. The question asked is recorded word for word in the round log. If the owner says no and gives no fix, the loop stops.
- Step (4): on yes, the fix is written into .harness/requirements.md as a dated amendment with the owner's words quoted as its agreement (no separate requirements round), planned as a milestone in .harness/milestones.md and .harness/state.json (suffixed before M64, not renumbered), built and reviewed through the harness implement skill as usual.
- Rounds: a round is one approved fix built, reviewed and re-run. After 5 rounds without the end condition the loop stops and the owner decides what next. Features are taken in turn, one per run.
- End condition: all three features passing one after another on the same code commit (a fix that makes an earlier pass fail means the loop keeps going, within the 5 rounds). Then the owner does one final run on the phone (AC105, milestone M64), which needs the owner's OK for the real server's restart — the loop never does that restart itself.
- Round log: ONE file, .harness/evidence/e2e/round-log.md. Give its exact format: a header, then one entry per run with: round number, feature name, run id and run folder path, code commit, result (pass/fail), the runner's one-line reason, diagnosis path (fail only), the question asked to the owner (word for word), the owner's answer (word for word), the fix's milestone id, and the date. Say who writes each field and when (the result fields right after the run; the diagnosis path after the diagnosing agent returns; the question when asked; the answer and milestone when given).
- Dry run: say that a dry run with a stubbed model writes to its own round log under .harness/evidence/e2e/dry-run/ so it never mixes with the real loop's log.
- Also state: focused tests only per fix milestone; the full server suite in foreground groups of files, never in the background; no existing test is edited without the owner's OK.

Files Allowed To Change:
- .harness/e2e/routine.md (new)

Constraints:
- Do not create or edit any other file. Do not run git commit, git stash or git add. Do not contact any server.

Tests (each grep must print a match; run all):
cd /Users/ryankenny/Projects/CodingHarnessv2 && f=.harness/e2e/routine.md && for p in '(1)' '(2)' '(3)' '(4)' '(5)' 'fresh agent' 'did not build or run' 'diagnosis.md' 'A different fix' 'Stop the loop' 'requirements.md' 'amendment' '5 rounds' 'round-log.md' 'in turn' 'same code commit' 'never restart' 'GET' 'AC105' 'test-features.json' 'dry-run'; do grep -n -F -- "$p" "$f" | head -1 || echo "MISSING $p"; done; grep -c . "$f"

Return:
- Summary, Files changed, Tests run, Test result
- For M63zl-AC2: each item in the criterion with the routine's line number that states it
- Unresolved issues
