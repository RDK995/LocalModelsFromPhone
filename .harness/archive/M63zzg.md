## M63zzg — A script turns the saved fix-loop test runs into one table, a row per run showing the fix it was testing, how far it got and why it failed, and the driver refreshes it after every run and diagnosis

Status: DONE

### Outcome

FR153 (AC151). Owner direction 2026-11-07 in chat; agreement: owner, 2026-11-07 in chat: asked "Instead of a monitoring tool like Langfuse, I suggested a small script that turns the saved test runs into a table: one row per run, showing which fix it had, how far it got and why it failed. It needs no new software. Should I add it after these changes?", answered "Yes, add it"; later: "Let's add the logging too before we kick the loop back off". FR150's standing rule (mechanical, deterministic code first) applies. Mac ops / e2e tooling (C9). Signals: none (one subsystem; production files: new server/scripts/e2e-run-table.ts; server/scripts/e2e-driver.ts createSteps run (~line 300-341, after the run id is known) and diagnose (~line 344-366) for the refresh; .harness/e2e/routine.md one line; tests in a new server/scripts/e2e-run-table.test.ts over small fixture run folders under a temp dir, and beside the existing driver tests in server/scripts/e2e-driver.test.ts; 2 worker tasks; one outcome). Part 1: a pure builder and a CLI (`cd server && bun run scripts/e2e-run-table.ts [--evidence-dir] [--round-log] [--out]`, defaults .harness/evidence/e2e, its round-log.md, its run-table.md) read every run-id-named folder (report.md, feature.json, git-log.txt, diagnosis.json/diagnosis.md when present, jobs/*.json, runner.log) and the round log, and write run-table.md: heading, summary (runs, passes, fails, most common stop stage with count, ties by name), then one Markdown row per run oldest first: run id/start time, feature, Round, short code commit, fix tested (milestone ids at the start of the previous round-log entry's "Fix milestone" field, before the first "(" or ","), fix planned (same rule on the run's own entry), result, stage reached (last stage under "How long each stage took" other than total), where it stopped (report.md, short), failure reason (report.md "The server's reason", fixed-length clip), per-job tries in job file name order (step_definitions model calls; step_file_checks, step_match_check and red_gate events), diagnosis fix_kind. Missing or malformed file: empty cell, never a crash; `|` and line breaks escaped; same input gives byte-identical output (no clock, stable order); only named fields copied, so no request bodies, prompts, headers, tokens or secrets. Part 2: the driver regenerates the table (evidenceDir, roundLogPath from StepsConfig) after every run step and every diagnose step, finished or not, after the run folder is chosen; a failure is one driver.log line and never changes the step result or stops the loop. If wiring it in would change any existing test's assertions (recon: e2e-driver.test.ts ~line 147, 391, 592-593, 627-628, 731-743 assert on calls, driver.log and steps/ contents; none seen to be affected), leave the driver wiring out, have routine.md run the script after each run and diagnosis instead, and record that here and in Evidence. Part 3: routine.md gains one line naming .harness/evidence/e2e/run-table.md and how it is made. Unchanged: the runner, run folders, round log and its format, every driver step and stop rule, phone alerts. No existing expect line may change. Built red, green, refactor. Focused tests and server typecheck only (`cd server && bun run typecheck`; owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started.

Owns: FR153. Traces to: FR153, AC151, FR150, FR141, FR137.

### Architecture

C9

### As-Built

.harness/as-built/M63zzg.md — RECORDED; 4 of 8 files attributed, C9 only, 0 cross-component edges; 1 claim mismatch: C9 Location is ops/ but e2e-run-table.ts is under server/scripts/ (D-M63zs-1 records that location for the driver files only).

### Acceptance Criteria

- [x] **M63zzg-AC1**: A test over small fixture run folders and a fixture round log shows run-table.md has one row per run, oldest first, with run id/start time, feature, Round, code commit, fix tested (from the previous round-log entry), fix planned, result, stage reached, where it stopped, failure reason, per-job tries (step_definitions calls, step_file_checks, step_match_check, red_gate counts) and fix_kind, and a summary with runs, passes, fails and the most common stop stage (AC151 (a), FR153 (1), (2)).
- [x] **M63zzg-AC2**: A test shows a missing report.md, malformed feature.json or jobs/*.json, absent diagnosis.json and a run with no round-log entry give empty cells and no crash, folders not named as run ids (driver, dry-run, practice, stdout) are skipped, and a `|` or line break in a value keeps the row on one line (AC151 (b), FR153 (3)).
- [x] **M63zzg-AC3**: A test shows two builds from the same inputs are byte-identical, and a fake token placed in a fixture's runner.log, requests.jsonl and a job's request body never appears in the output (AC151 (c), (d), FR153 (3)).
- [x] **M63zzg-AC4**: A driver test (runDriver / createSteps with a fake runner and fake claude, as the existing e2e-driver.test.ts tests) shows run-table.md is written after a run step and refreshed after a diagnose step, and that an unreadable or unwritable table path gives one driver.log line while the loop carries on with the same step results; or, if that wiring would change an existing assertion, the wiring is left out, routine.md says to run the script after each run and diagnosis, and Evidence names the assertion (AC151 (e), FR153 (4)).
- [x] **M63zzg-AC5**: .harness/e2e/routine.md has one line naming .harness/evidence/e2e/run-table.md; git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the milestone's focused tests (e2e-run-table.test.ts, e2e-driver.test.ts, e2e-dry-run.test.ts, e2e-round-log.test.ts) pass with counts recorded (AC151, FR153 (5), (6)).

### Baseline

41cc9e14f6be29c4d4ebcba66c4d1d863ff50eae on m63zzg-e2e-run-table

### Evidence

- T0 — archive M63zzb-M63zze detail   Cheap, attempt 1, PASS (57f93f62; four cmp exit 0; .harness/evidence/M63zzg-T0-verifier.log)
- T1 — run-table builder and CLI (server/scripts/e2e-run-table.ts + test)   Mid attempt 3 FAIL (no test for a line break in a value) → Top attempt 4 FAIL (Escalated: tier; skip clause asserted only for driver; implementation correct) → closed by T1b (2d3a62fe)
- T1b — AC2 skip assertions for dry-run/practice/stdout   Cheap, attempt 1, PASS (2d3a62fe; 5/0, 48 expects, tsc 0; driver-only, line-break and pipe mutants fail; .harness/evidence/M63zzg-T1b-verifier.log)
- T2 — driver refresh after run and diagnose, routine.md line   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS (d3e981e9; .harness/evidence/M63zzg-T2-verifier.log)
- M63zzg-AC1: e2e-run-table.test.ts "M63zzg-AC1: one row per run, oldest first, with every named column and the summary" and "M63zzg-AC1: code commit falls back to the round-log entry".
- M63zzg-AC2: e2e-run-table.test.ts "M63zzg-AC2: missing or malformed files give empty cells..." and "M63zzg-AC2: a line break or pipe in a value keeps the run on exactly one table line"; mutants confirm both.
- M63zzg-AC3: e2e-run-table.test.ts "M63zzg-AC3: two builds are byte-identical and a planted token never appears" (runner.log, requests.jsonl, job request body).
- M63zzg-AC4: wiring in, no existing assertion affected (fallback not used). e2e-driver.test.ts describe "M63zzg-AC4", 3 tests; the failure line is captured through an injected StepsConfig.log, whose default console.log is driver.log under the driver (code reading).
- M63zzg-AC5: routine.md one added line naming .harness/evidence/e2e/run-table.md; test diffs from Baseline additions only; counts under Validation.

### Validation

- `cd server && bun test scripts/e2e-run-table.test.ts && bun test scripts/e2e-driver.test.ts && bun test scripts/e2e-dry-run.test.ts && bun test scripts/e2e-round-log.test.ts && bun run typecheck` — PASS (task verifiers T1b, T2): 5/0, 64/0, 3/0, 7/0, tsc exit 0; .harness/evidence/M63zzg-T1b-verifier.log, .harness/evidence/M63zzg-T2-verifier.log

### Review

- Cycle 1 (2026-11-08): PASS — tier Top, reviewer opus (reason TOP_ROUTED_TASK_IN_DIFF: T1 attempt 4 ran at Top and its implementation is in the diff), diff 41cc9e14..84afe2cb, full milestone. AC1-AC5 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran e2e-run-table.test.ts 5/0, e2e-driver.test.ts 64/0, e2e-dry-run.test.ts 3/0, e2e-round-log.test.ts 7/0, typecheck exit 0, and the script over the 10 real saved runs to /tmp (rows match sources); .harness/evidence/M63zzg-review.log.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-07 from owner direction in chat ("Yes, add it"; "Let's add the logging too before we kick the loop back off"). 5 criteria; shape OK (pure builder over fixture folders plus a driver run through runDriver, as the M63zs driver tests); signals none; one outcome.
- Fallback named in the Outcome: if driver wiring would change an existing assertion, leave it out and run the script from the routine; record it.
- milestones.md is over 400 lines: archive older settled detail as T0 at the start of this milestone, as M63zzf T0 did.
- Next after DONE: the fix-loop driver is restarted with --round 3 --feature e2e-front-end-screen (2 tries left); not by this milestone.
- T1 ladder note: T1 failed verification at Mid (attempt 3) and Top (attempt 4), each time only for a missing test assertion; the implementation was correct both times. The last gap was closed as separate Cheap task T1b with the assertions stated in its packet, rather than escalating; the reviewer may judge this.
- fix_kind is empty for every existing real run: their diagnosis.json files predate M63zzd's fix_kind field.

