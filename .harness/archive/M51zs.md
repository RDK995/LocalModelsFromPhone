## M51zs — The six prepared jobs run once more on the Mac and meet run 9's bar

Status: DONE

### Outcome

AC59 six-job re-run after AC58 (owner decision 2026-10-19 on the run-9 job 06 diagnosis (requirements Decisions, "After run 9: fix job 06's proposal dead end, job 06 alone, then all six, before M52"), "Fix all three of ours (Recommended)", "Before the iPhone test (Recommended)", "Yes, re-run all six", agreed as AC57-AC59 in requirements commit 1b6e42c). Once M51zr is DONE (AC58 passed) and with a fresh owner OK, the six prepared jobs run once more on the live Mac exactly as AC52's run 9 did (one com.harness.server restart onto the current code, one run, branch-check script after). It passes on AC52's bar unchanged: at least 3 of the 5 possible jobs reach ready for sign-off, the impossible job ends stuck, no frozen or protected file changes in a commit (FR84-allowed replacements excepted). Whether job 06 reaches ready for sign-off is recorded but not required. No retry: a failure goes to the owner. GATED: no restart and no live action before the owner's fresh OK is asked in plain words and recorded verbatim; the implementation phase that reaches this milestone without that OK sets it BLOCKED for the owner. M52 starts only after this milestone passes or the owner decides otherwise. Third of three milestones from that decision. Proof only, using the M51/M51zm tooling; no other signal; not split.

Owns: none owned. Traces to: AC59, AC52, AC60.

### Architecture

C4, C5, C7, C9, C11, C16

### As-Built

NOTHING TO RECORD: M51zs commits touch only .harness/ paths (0 files attributed); claimed C4, C5, C7, C9, C11, C16 not present in the change set; C16 not an id in architecture.md Components (C1-C15); no file written

### Acceptance Criteria

- [x] **M51zs-AC1**: Before any restart the owner is asked and agrees to one com.harness.server restart onto the current code plus one run of the six prepared jobs (answer recorded verbatim; earlier agreements, including M51zr's, do not carry over); a read-only readiness check then shows the server running that code with the FR81 job model, the FR82 review model and the pinned Ollama version.
- [x] **M51zs-AC2**: The six prepared jobs run once through the server API on the live Mac exactly as run 9 did, with scripted owner answers; pass rate, wall time per job and model calls per job are recorded and the job records saved under `.harness/evidence/M51zs/`; there is no retry, and a failure is taken to the owner.
- [x] **M51zs-AC3**: At least 3 of the 5 possible jobs reach *ready for sign-off* with the branch-check script re-running their checks from their branches with every check exiting 0, the impossible job ends *stuck*, and whether job 06 reached *ready for sign-off* is recorded.
- [x] **M51zs-AC4**: The branch-check script over every job branch shows no commit changed a frozen `.feature` or step-definition file or a protected unit test other than an FR84-allowed replacement (output saved under `.harness/evidence/M51zs/`), judged under AC60's whitespace-only rule (a TEST-WHITESPACE line is not a protected-file change; amended 2026-10-19, requirements commit eee88af).

### Baseline

b0b5150 on m51zs-six-job-rerun

### Evidence

- M51zs-AC1 fresh owner OK for the six-job re-run (2026-10-19, asked by the implement session after M51zr DONE 4b4894c, before any restart; M51zr's 'Yes, tries 2 and 3' OK and every earlier agreement not relied on). Question asked: "Job 06 (the one that kept getting stuck) now passes on its own on the Mac. The last step before the iPhone test is to run all six practice jobs together once more, the same way as this morning's run, to check fixing job 06 didn't break the others. That means restarting the server on the new code, then running all six one after another. Last time that took about 35 minutes. To pass, at least 3 of the 5 doable jobs need to finish properly, and the one job that's meant to be impossible has to give up. Job 06 passing would be a bonus, not a requirement. There's only one go: if it fails, I bring the result back to you and don't try again. OK to restart the server and run all six?" Options offered: "Yes, run all six (Recommended)" / "Not now". Owner's answer (verbatim, selected option): "Yes, run all six (Recommended)". Covers exactly one com.harness.server restart onto the current code plus one run of the six prepared jobs (AC59); no retry.

- T1 (one restart, readiness, six-job driver launch) - Mid (ORDINARY_IMPLEMENTATION: live Mac operation with one owner-consented restart), attempt 3, PASS, verifier-confirmed (.harness/evidence/M51zs-T1-verifier.log); packet .harness/tasks/M51zs-T1.md. Pre-check: tree clean outside .harness/, no driver running, 62 jobs all terminal (ready_for_sign_off 8, stuck 50, thrown_away 4; pre-restart.log, jobs-before.json).
- M51zs-AC1 readiness: exactly one kickstart 2026-10-19T14:30:40Z, pid 28980 -> 31323, launchd runs 8 -> 9 (restart.log; verifier re-read runs = 9); readiness.log exit 0 (readiness.exit), failures 0 - started-after-head (HEAD 587a3ee committed 15:29:43+01:00, server start 15:30:40+01:00), job model qwen3-coder-next:latest num_ctx 32768 (FR81), review_model qwen3.8:27b and installed (FR82), Ollama 0.32.14.
- M51zs-AC2: the M51zm driver (server/scripts/m51-live-jobs.ts --jobs-dir ../.harness/evidence/M51/jobs --out-dir ../.harness/evidence/M51zs, same as run 9, all six specs, scripted owner answers) launched once at 14:31:02Z (launch.log, driver.pid 31462/31463; verifier saw one driver and only the driver's sequential jobs), ended live-run.exit 0 at 15:15:16Z (~44 min). Pass rate 4/5 = 80% (results.md). Per job (final state, wall s, model calls): 01-ts-farewell stuck 488.1 s 12; 02-ts-greet-title ready_for_sign_off 516.3 s 19; 03-ts-greet-hi-impossible stuck 608.7 s 77; 04-py-farewell ready_for_sign_off 234.9 s 19; 05-py-greet-shout ready_for_sign_off 379.6 s 15; 06-py-greet-default ready_for_sign_off 426.2 s 19. Records saved under .harness/evidence/M51zs/records/ (6 files); every model call has non-empty request and reply, counts match results.json (record-calls.log; verifier recount identical). No retry of any job or of the run.
- T2 (bounded wait, closure, branch checks, record findings) - Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS, verifier-confirmed (.harness/evidence/M51zs-T2-verifier.log); packet .harness/tasks/M51zs-T2.md. closure.md: driver gone, 68 jobs (ready_for_sign_off 12, stuck 52, thrown_away 4), no job holds the queue; only GET calls.
- M51zs-AC3: 4 of 5 possible jobs reached ready_for_sign_off (02, 04, 05, 06; bar at least 3). `bash server/scripts/m51-branch-checks.sh .harness/evidence/M51zs/results.json` exit 0 (branch-checks.log/.exit; verifier re-ran, exit 0, same verdict lines) re-ran each ready job's checks from a scratch clone of its branch: CHECK 02-ts-greet-title final_unit exit 0 (bun test), final_scenarios exit 0 (bun run scenarios); CHECK 04/05/06 final_unit exit 0 (uv run pytest), final_scenarios exit 0 (uv run behave); no CHECK-FAIL line. Impossible job 03-ts-greet-hi-impossible ended stuck (IMPOSSIBLE-JOB final_state=stuck; branch exists=yes; commits=1). Job 06 reached ready_for_sign_off: YES (job b05d1185-2624-44a9-b740-3315baaa44ae). Job 01-ts-farewell (possible) ended stuck at checking: red_gate, "The step definitions failed their checks 4 times; the last failure was the red gate" (step files could not be loaded, compile_error), 0 branch commits (record-findings.md).
- M51zs-AC4: branch-checks.log over every job branch prints `OK no frozen/protected change <job>` for all six jobs; FROZEN-LOCK lines only (status A at the checks-frozen commit), one TEST-ADD (04-py-farewell 8ff4291 tests/test_farewell.py, protected-test status A); no FROZEN-CHANGE, TEST-WHITESPACE or ALLOWED-REPLACEMENT line; library_step_requests empty in all six records; PROJECT TREES IDENTICAL before and after.

### Validation

- `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` - exit 0, failures 0 (.harness/evidence/M51zs/readiness.log) - at restart; started-after-head may now FAIL against later .harness-only commits
- `bash server/scripts/m51-branch-checks.sh .harness/evidence/M51zs/results.json` - exit 0; CHECK lines exit 0 for 02, 04, 05, 06; OK no frozen/protected change x6 (.harness/evidence/M51zs/branch-checks.log). Reviewer: re-run read-only; do not restart the server or launch a job.
- record-call completeness over .harness/evidence/M51zs/records/*.json - 12/12, 19/19, 77/77, 19/19, 15/15, 19/19 (.harness/evidence/M51zs/record-calls.log)
- full server bun test - NOT RUN (owner instruction 2026-10-18; proof-only milestone, no code changed)

### Review

- Cycle 1: PASS — tier Mid, reviewer sonnet (highest routed tier Mid: T1, T2 sonnet), diff b0b5150..ec392d1, whole milestone, every criterion graded; per-criterion AC1-AC4 all PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran `bash server/scripts/m51-branch-checks.sh .harness/evidence/M51zs/results.json` read-only (exit 0, OK no frozen/protected change for all six jobs). No restart, no job launch; full suite not run per owner instruction 2026-10-18. No report file (PASS).

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-19 (owner decision 2026-10-19 on the run-9 job 06 diagnosis (requirements Decisions, "After run 9: fix job 06's proposal dead end, job 06 alone, then all six, before M52"), "Fix all three of ours (Recommended)", "Before the iPhone test (Recommended)", "Yes, re-run all six", agreed as AC57-AC59 in requirements commit 1b6e42c). Size/shape: 4 criteria (run it); shape OK (server API on the live Mac). Needs a fresh owner OK first (AC1); part 3 of a three-way plan split on IMPLEMENTATION_PLUS_LIVE_PROOF and MULTIPLE_OUTCOMES.
- Ordering: inserted after M51 and before M52 by the owner decision 2026-10-19 on the run-9 job 06 diagnosis (requirements Decisions, "After run 9: fix job 06's proposal dead end, job 06 alone, then all six, before M52"), "Fix all three of ours (Recommended)", "Before the iPhone test (Recommended)", "Yes, re-run all six", agreed as AC57-AC59 in requirements commit 1b6e42c: M51zq (AC57: the three proposal-loop fixes, automated with a scripted fake Ollama and a replay of run-9 job 06) -> M51zr (AC58: job 06 alone on the live Mac, watched, up to 3 tries under one owner OK) -> M51zs (AC59: six-job re-run once, with a fresh owner OK, AC52's bar unchanged) -> M52, which starts only after M51zs passes or the owner decides otherwise (AC59). Split on IMPLEMENTATION_PLUS_LIVE_PROOF (offline code kept apart from the live proofs) and MULTIPLE_OUTCOMES (three independently demonstrable outcomes: the fixes in tests, the single-job live pass, the six-job run). AC57-AC59 amend no FR (fixes within FR66/FR78), so no FR is owned; each milestone traces to its AC.
- Archived M51zt detail to `.harness/archive/M51zt.md` at M51zs open (milestones.md 1695 -> 1653 lines; 54 section lines moved unchanged, 53-line archive file, heading/Status/Outcome/Owns kept with Detail pointer); file stays long because it is mostly settled-milestone stubs.
- Job 01-ts-farewell (possible) ended stuck at the red gate this run (step files failed to load, compile_error; run 9 had it ready). Within the bar (4/5); not investigated, not retried. For the owner to judge whether it needs a look before or after M52.
