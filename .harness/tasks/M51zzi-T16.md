TASK M51zzi-T16 — try 4: read-only diagnosis of why job 04-py-farewell ended stuck again, at the same stage as try 3 (model variance, or a gap in the agreed behaviour?)

Tier: Top (opus). Routing: reason_code NO_TEST_ORACLE, detail "classifying a repeated live failure (same job, same task, two tries running) as model variance vs a code/requirement gap is judgement over a 75-call record with no test oracle; it decides whether try 5 runs unchanged, a fix milestone is planned, or the stage stops for the owner".

Goal:
M51zzi try 4 (six-job run, 2026-10-22 16:00Z-16:42Z, server code c549f06, unchanged since try 3) failed the 6/6 bar at 5/6: 01, 02, 05, 06 ready for sign-off, impossible 03 stuck as expected, but:
- 04-py-farewell (id ce362fd4...): STUCK 562.1 s, 75 model calls, 1 send-back, 1 plan attempt. Task 1 'Add farewell(name) function in src/kit/farewell.py' hit its 5-attempt cap after a split; unit check `uv run pytest tests/test_farewell.py` exit 2 ModuleNotFoundError; a refused package request (pypi src@0.0.1); a task question answered 'Use from src.kit.farewell import farewell'.
In try 3 the same job failed at the same task (worker imported src.kit.farewell instead of kit.farewell under pythonpath=["src"]; lint loop; FR71 split gave an unpassable `-k` command). T12 classed try 3 as MODEL_VARIANCE (.harness/evidence/M51zzi/try3/diagnosis.md). Job 04 has now failed two tries running in the same way, so this diagnosis must weigh variance against a gap seriously, not assume variance.
M51zzi-AC3 (.harness/milestones.md "## M51zzi") allows a re-run with no change ONLY when the failure is diagnosed as model variance (diagnosis recorded); a fix within the agreed requirements needs a planned, checked, reviewed milestone; a fix needing a requirement change stops and goes to the owner. Decide which, with evidence.

Do:
1. Read .harness/evidence/M51zzi/try4/records/04-py-farewell.json. Reconstruct the timeline (compact): proposal, plan, each task attempt with its command, exit status and relevant output lines, the package request and refusal reason, the split, the task question — WHO answered it ('Use from src.kit.farewell import farewell': the driver's scripted answers in server/scripts/m51-live-jobs.ts, a model, or the server?) and whether that answer was itself wrong for this project layout — and the cap.
2. Establish the project facts: the job-04 project's pyproject (pythonpath setting), test file imports, and layout (find the fixture under server/ or the job's branch/worktree, read only). What import is correct? What did the passing runs' code import?
3. Pass history for job 04 across every run you can find (.harness/evidence/M51zzg/, M51zzi/try1..try4, M51zzf, M51zzc, M51zzs, M51zr etc.; T12 counted 6 of 8 through try 3). For passing runs: what did the worker know about the import convention (task context, plan text, file contents shown, question/answer) that the failing runs did not?
4. Gap check, read only: does the task context the server gives the worker include what it needs to get the import right (pyproject, the test file, existing src/kit files)? Compare against the agreed requirements in .harness/requirements.md (task context, task questions and who answers them, FR68-FR71 attempts/splits, FR70 packages). If the scripted answer in the driver misled the worker, that is a driver/test-harness gap — say whether the driver's answers are within agreed requirements (grep requirements and the M51/M51zm milestones for scripted owner answers). Note whether server/src or server/scripts changed between try 3/4 and the earlier passing runs (git log --oneline, read only).
5. Classify, one of:
   - MODEL_VARIANCE: server and driver behaved exactly as agreed; the failure is the models' choice that passing runs did not make. Re-run allowed.
   - GAP_WITHIN_REQUIREMENTS: the server or driver/scripted answers did something the agreed requirements say they should not, or failed to do something they require. Name the requirement and code location, and the smallest fix.
   - NEEDS_REQUIREMENT_CHANGE: the server behaved as agreed, but the agreed behaviour itself makes this outcome likely (name the rule).
   Give evidence for the class and against the other two. Given two consecutive identical-stage failures, state the probability reasoning explicitly (pass history, and whether try 3 and try 4 share a cause the passing runs avoided).
6. Write the findings to .harness/evidence/M51zzi/try4/diagnosis.md: timeline table, project facts, pass history table, gap check (file:line), class and evidence, and for MODEL_VARIANCE an estimate in plain words of how likely a re-run is to hit it again; for a gap, the smallest fix named (not made).

Relevant Requirements: M51zzi-AC3 (.harness/milestones.md "## M51zzi"); requirements governing task context, task questions, task attempts, splits and package requests (FR68-FR71 and others you find) in .harness/requirements.md.

Acceptance Criteria:
- diagnosis.md exists with every section in step 6 and exactly one line beginning `CLASS-04: `.
- Every factual claim cites a record event (kind + timestamp) or file:line.

Relevant Files (read only): .harness/evidence/M51zzi/try4/{records/,results.json,watch.log,live-run.log}, .harness/evidence/M51zzi/try3/ (records, diagnosis.md as format precedent), .harness/evidence/M51zzi/try2/, try1/, .harness/evidence/M51zzg/, other .harness/evidence/M51*/ runs, server/src/**, server/scripts/m51-live-jobs.ts, .harness/requirements.md.

Files Allowed To Change:
- .harness/evidence/M51zzi/try4/diagnosis.md (new)

Constraints:
- Read only toward source, tests, config, the server, jobs and git. Do NOT call any server API (not even GET), restart anything, start, answer, stop or throw away any job. No git commit, stash, push. Do not run any test suite. Do not propose or make code changes beyond naming them.

Tests:
bash -c 'cd /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzi/try4 && test -s diagnosis.md && test "$(grep -c "^CLASS-04: " diagnosis.md)" = 1 && grep -E "^CLASS-04: " diagnosis.md'

Return: the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact, Completed Work, Remaining Work, Unresolved Issues). Summary must state the class, a one-paragraph reason, who supplied the 'Use from src.kit.farewell import farewell' answer, and job 04's pass history.
