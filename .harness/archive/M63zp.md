## M63zp — A failed test feature's re-run starts clean and the loop runs on its own: the routine takes the diagnosis's fix without asking and tells the owner afterwards, moves the failed run's leftovers aside with the test server stopped, and a stubbed dry run makes the same feature's project twice without a 409

Status: DONE

### Outcome

FR137 as amended 2026-11-06 (AC137 build part). Fix loop round 2's fix (FR137 step 4; owner's answer to Run 2 "Yes, do this fix (Recommended)", then "Fully on its own (Recommended)"; requirements 2826551b). A setup-only fix (routine, test tooling and test data; no app code), counted as a round. Split from AC137 at planning on two signals (IMPLEMENTATION_PLUS_LIVE_PROOF and MULTIPLE_OUTCOMES): this part changes the routine and the test tooling and proves them with the stubbed dry run; M63zq clears Run 1's leftovers with the new step and re-runs feature (a) live. Signals for this part: none (one subsystem, the Mac ops / e2e tooling C9: .harness/e2e/routine.md, a move-aside command in or beside server/scripts/test-server.ts, server/scripts/e2e-dry-run.ts; about 2-3 production files; 3-4 worker tasks; one outcome). The routine's step (3) no longer asks the owner before a fix or a live run: it takes the diagnosis's proposed fix as agreed, writes it into the requirements as an amendment quoting FR137's standing OK as its agreement, and afterwards tells the owner in a short plain-words note (failure, fix, milestone, next run); each live run, including the hour-long detached runner, starts without asking. It keeps every stop FR137 still lists: the 5-round limit; the final phone run and any restart of the owner's real server; a diagnosis that proposes no fix or says the real server was busy; a fix milestone that becomes BLOCKED in the harness; a fix that needs an existing test's assertions changed. Before step (5)'s re-run of a failed feature, with the test server stopped, one command the routine names moves that feature's leftovers in the test server's data folder (its projects.json entry and project folder, its features and jobs) to a dated folder, not deleted. Existing tests' assertions are not changed (FR137 as amended stops for that): the dry run's existing one-pass-one-fail result and its test stay as they are, and the clean re-run case is added beside them (a new option or a new test). Where the move-aside command lives, the dated folder's name and how a feature's features and jobs are found in the test home are settled from the code at task planning.

Owns: FR137. Traces to: FR137, AC137, AC134, FR134, FR135, FR136, FR138.

### Architecture

C9

### As-Built

`.harness/as-built/M63zp.md` - RECORDED: 6 of 12 files attributed; C9 changed (via D-M63zi-1), NEW-e2e-loop observed but unclaimed, C4/NEW-e2e-runner/NEW-e2e-stub context only; 4 edges; 3 claim mismatches (C9 claimed but nothing under ops/; C9's C8/C10/C13/C14 dependencies not reached; e2e-dry-run/e2e-round-log not claimed). Owner's untracked reports/research_notes unmapped.

### Acceptance Criteria

- [x] **M63zp-AC1**: The routine's step (3) no longer asks the owner before a fix or a live run: it takes the diagnosis's proposed fix as agreed, writes it into `.harness/requirements.md` as an amendment quoting the standing OK as its agreement, tells the owner afterwards in a short plain-words note (failure, fix, milestone, next run), and the round log format records that agreement and the note (AC137, FR137 as amended).
- [x] **M63zp-AC2**: The routine keeps every stop FR137 as amended still lists - the 5-round limit; the final phone run and any restart of the owner's real server; a diagnosis that proposes no fix or says the real server was busy; a fix milestone that becomes BLOCKED in the harness; a fix that needs an existing test's assertions changed - and counts a setup-only fix as a round (AC137, FR137 as amended).
- [x] **M63zp-AC3**: Before step (5)'s re-run of a failed feature the routine stops the test server and runs one named command that moves that feature's leftovers in the test server's data folder (its projects.json entry and project folder, its features and jobs) aside to a dated folder, not deleted; tests with temp homes show those moved and kept, every other project, feature and job left as it was, and nothing moved while the test server is running (AC137).
- [x] **M63zp-AC4**: Through the dry run's command (`cd server && bun run scripts/e2e-dry-run.ts`, with the stubbed model and a test server on a temp home) a run of a feature, the move-aside and a second run of the same feature show the second run creating its project without a 409 and the moved-aside folder kept, both runs recorded in the dry-run round log; the existing dry run's one pass and one fail and its test are unchanged; server typecheck and the milestone's focused tests pass with counts recorded (AC137, AC134).

### Baseline

f46c61a6ca292ce9597233899aab9ae8802367ea on m63zp-autonomous-loop-clean-rerun (tree clean apart from the owner's untracked reports/ and research_notes/ files, left alone and not committed)

### Evidence

Phase 1 (implementation, handed off CONTINUE at the turn budget). Accepted tasks:
- T1 — move-aside command (server/scripts/test-server.ts `moveAside` / CLI `move-aside --project <name>`; tests server/scripts/test-server-move-aside.test.ts)   Mid attempt 3 FAIL (verifier: criteria (a) isolation-guard refusal, (b) outside-home entry folder, (c) unparseable feature file untested; (d)/(e) only partly compared; EPERM treated as dead) → Top attempt 4 PASS (verifier .harness/evidence/M63zp-T1-verifier.log: 19 pass 0 fail, typecheck exit 0; test-server.test.ts byte-identical; start/stop/restart/status unchanged). Commit 300a8372. Accepted on my judgement over the verifier's FAIL: its two remaining gaps were the CLI `nothing to move:` print branch (the function branch is tested; the packet's CLI test list named only moved/refused) and the usage/header comment text (read-verified in the diff); recorded under Follow-ups.
- T2 — round-log helper `setStandingOkFields` and `set --agreement/--note` (server/scripts/e2e-round-log.ts; tests server/scripts/e2e-round-log-standing-ok.test.ts)   Cheap attempt 1 FAIL (missing-log clause untested) → Cheap attempt 2 PASS (verifier .harness/evidence/M63zp-T2-verifier.log: 14 pass 0 fail, typecheck exit 0; e2e-round-log.test.ts byte-identical). Commit 881a867c.
- T4 — routine (.harness/e2e/routine.md: (3) "Take the fix and tell the owner", (4).1/.5/.6/.7, (5) stop → move-aside → start, Stop list, Rules, Dry run, second round-log block)   Mid attempt 3, worker PASS; verifier .harness/evidence/M63zp-T4-verifier.log: `bun test scripts/e2e-round-log.test.ts` 6 pass 0 fail, entry fenced block byte-identical by cmp, every criterion present by reading. The verifier returned FAIL only because prose has no automated oracle (routed NOT_EASILY_VERIFIED for exactly that reason). Accepted on my judgement after reading routine.md lines 98-193 myself. Commit d88b8f91.

Phase 1 continuation 1 (implementation). Accepted tasks:
- T1b — moveAside also moves `<home>/jobs/step-library/<project>.json` to `<dated>/step-library/` (server/scripts/test-server.ts; five `M63zp-AC3:` tests in server/scripts/test-server-move-aside.test.ts)   Cheap attempt 1 PASS (verifier .harness/evidence/M63zp-T1b-verifier.log: 24 pass 0 fail across test-server-move-aside.test.ts and test-server.test.ts, typecheck exit 0; test-server.test.ts unchanged). Commit 08d61fc6.
- T3 — dry run `--clean-rerun` (server/scripts/e2e-dry-run.ts `mainCleanRerun`, `cleanRerunVerdict`; new server/scripts/e2e-dry-run-clean-rerun.test.ts)   Mid attempt 3 BLOCKED (T1 gap, above) → Mid attempt 3b, re-entry not a climb (attempt 3 stopped on a dependency outside its allowed files, not a capability failure): worker PASS; verifier .harness/evidence/M63zp-T3-verifier.log: typecheck 0, clean-rerun test 3 pass 0 fail, e2e-dry-run.test.ts 3 pass 0 fail (file unchanged), `--clean-rerun` exit 0; verifier FAIL only because test (b) "importing starts nothing" could not fail. Default path: main() untouched in the diff. Accepted with T5 as the correction. Commit 9c79c37e.
- T5 — the import test now spawns `bun -e` importing the script and fails if it runs; evidence folder regenerated once   Cheap attempt 1 PASS (verifier .harness/evidence/M63zp-T5-verifier.log: 3 pass 0 fail, typecheck exit 0; worker's Red run with the guard bypassed 2 pass 1 fail, .harness/evidence/M63zp-T5-worker-red.log; e2e-dry-run.ts and .harness/evidence/e2e/dry-run/ identical to HEAD). Commit 9abab774.

Per criterion:
- M63zp-AC1: .harness/e2e/routine.md (3) and (4) (T4, d88b8f91); round-log `set --agreement/--note` (T2, 881a867c).
- M63zp-AC2: routine.md Stop list and Rules (T4, d88b8f91).
- M63zp-AC3: `bun run scripts/test-server.ts move-aside --project <name>` (T1 300a8372, T1b 08d61fc6); routine.md (5) stop → move-aside → start (T4).
- M63zp-AC4: `cd server && bun run scripts/e2e-dry-run.ts --clean-rerun` exit 0; .harness/evidence/e2e/dry-run-clean-rerun/round-log.md (Run 1 Round 0 pass, Run 2 Round 1 pass; run 2's POST /v1/projects 201, no 409), moved-aside.md (Kept: yes; lists projects.json-entry.json and projects/e2e-front-end-screen); existing dry run and its test unchanged (T3 9c79c37e, T5 9abab774).

### Validation

Milestone focused tests (owner rule: no full suite), foreground: `cd server && bun run typecheck && bun test scripts/test-server-move-aside.test.ts scripts/test-server.test.ts scripts/e2e-round-log.test.ts scripts/e2e-round-log-standing-ok.test.ts scripts/e2e-dry-run.test.ts scripts/e2e-dry-run-clean-rerun.test.ts`. The live proof command is `cd server && bun run scripts/e2e-dry-run.ts --clean-rerun --out-dir <tmp>` (the default out dir appends to the committed evidence folder).

### Review

Cycle 1: PASS (tier Top, model opus, reason HIGHEST_TASK_TOP: T1 accepted at Top inside the diff; diff f46c61a6..553859a4; scope FULL). AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 1 OPTIONAL. Reviewer re-ran typecheck (exit 0), 38 + 3 + 3 tests pass 0 fail, and the live `--clean-rerun` proof with a scratch out dir (exit 0, no 409, moved-aside kept). Log: `.harness/evidence/M63zp-review.log`.

### Review Cycles

0

### Follow-ups

- M63zp continuation (2026-11-06): `jobs/step-library/` is left empty after move-aside (nothing deleted, by design). Dry-run evidence folders accumulate on re-runs (round-log.md appends). T1b changed the nothing_to_move reason wording to "no entry, folder, feature, job or step library" (not parsed, untested).
- M63zp T1 (2026-11-06): the move-aside CLI `nothing to move:` line (exit 0) has no CLI-level test (the function branch is tested). `isAlive` in test-server.ts still treats EPERM as dead for stop/start/status; only move-aside uses the conservative `mayBeAlive`.
- M63zp: state file is 3237+ lines, but every settled milestone is already a stub with a Detail: pointer except M63zo (most recently settled) and M64 (BLOCKED), which must not be archived. No archiving possible this phase.
- Planned 2026-11-06 (planning-only phase, after requirements 2826551b): split from AC137 on IMPLEMENTATION_PLUS_LIVE_PROOF and MULTIPLE_OUTCOMES; this part 4 criteria (run it); shape OK (AC4 through the dry run's command); signals for this part none. FR137 ownership moves here from M63zl (DONE before the amendment; precedent M27d/FR55, M51t/FR78). M63zn's detail archived to `.harness/archive/M63zn.md` in the same planning step.
- Recon for task planning: the 409 is server/src/jobs/createProject.ts:112-114; the runner makes one plain POST /v1/projects (server/scripts/e2e-runner.ts:290); test-server.ts start writes token, projects.json, pid and log when missing and clears nothing; the dry run is server/scripts/e2e-dry-run.ts with its test e2e-dry-run.test.ts; the round-log helper is server/scripts/e2e-round-log.ts. Diagnosis: .harness/evidence/e2e/2026-11-06T19-20-38-600Z-2soc4u/diagnosis.md.
- Ordering: M63zm (Run 1 failed) -> M63zn (FR139 built, DONE) -> M63zo (Run 2: 409 from Run 1's leftover project; settled DEFERRED on the owner's answer) -> M63zp (FR137 amended: the routine runs the loop on its own and moves a failed feature's leftovers aside before its re-run; stubbed dry-run proof; AC137 build part) -> M63zq (Round 2: Run 1's leftovers moved aside with the new step, test server restarted on M63zp's code, e2e-front-end-screen re-run live as Run 3; AC137 live part) -> further rounds per FR137 as amended (each fix planned on its own as its own suffixed milestone; features (b) and (c) in turn after (a) passes) -> M64 (one final phone run, AC105, owner's OK for the real server restart). Planned 2026-11-06 after requirements 2826551b. Suffixed, not renumbered. Build and live re-run are separate milestones because AC137 joins implementation with live-environment proof (IMPLEMENTATION_PLUS_LIVE_PROOF) and the two are independently demonstrable (MULTIPLE_OUTCOMES): two signals require a split, as M63zn/M63zo. The build comes first because the re-run uses its step and proves it.
- M63zp review OPTIONAL (2026-11-06): `moveAside` in server/scripts/test-server.ts judges "server stopped" from server.pid alone; a running test server with a missing or stale pid file would not be detected. Possible fix: also check the test port is not listening before moving anything.
