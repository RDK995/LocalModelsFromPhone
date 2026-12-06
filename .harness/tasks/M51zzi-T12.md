TASK M51zzi-T12 — try 3: read-only diagnosis of why jobs 04-py-farewell and 06-py-greet-default ended stuck (model variance, or a gap in the agreed behaviour?)

Tier: Top (opus). Routing: reason_code NO_TEST_ORACLE, detail "classifying two live failures as model variance vs a code/requirement gap is judgement over 72-call and 8-call records with no test oracle; it decides whether try 4 runs unchanged, a fix milestone is planned, or the stage stops for the owner".

Goal:
M51zzi try 3 (six-job run, 2026-10-22 15:05Z-15:45Z, server code c549f06) failed the 6/6 bar: 01, 02, 05 ready for sign-off, impossible 03 stuck as expected, but two jobs that passed in earlier runs ended stuck:
- 04-py-farewell (id 2dd3c033...): STUCK 414.9 s, 72 model calls, 1 send-back, 2 plan attempts. Task 1 'Create src/kit/farewell.py' hit its 5-attempt cap; unit check `uv run pytest tests/test_farewell.py -k ...` exited 4 (pytest "usage error / no tests collected" class); on the way: a refused package request (pypi pytest@8.0.0), a task split, and an answered task question.
- 06-py-greet-default (id eb22dc25...): STUCK 94.3 s, 8 model calls, 5 proposal_rejected, 0 plan attempts, reason 'The model gave no usable scenario proposal in 3 attempts.'; each rejection: a step marked new matched a library step (e.g. `the greeting is "{expected}"`, `the name "{name}"`).
M51zzi-AC3 (.harness/milestones.md "## M51zzi") allows a re-run with no change ONLY when the failure is diagnosed as model variance (diagnosis recorded); a fix within the agreed requirements needs a planned, checked, reviewed milestone; a fix needing a requirement change stops and goes to the owner. Decide which, for EACH job, with evidence.

Do:
1. Job 04: read .harness/evidence/M51zzi/try3/records/04-py-farewell.json. Reconstruct the timeline (compact): proposal, plan attempts, each task attempt with its command and exit status and the relevant output lines, the package request and its refusal reason, the split, the task question and its answer, the cap. Why did `uv run pytest tests/test_farewell.py -k ...` exit 4 every attempt? Was it the model's code/test, the `-k` expression the plan/task chose, a missing dependency (the refused pytest@8.0.0), the test file path, or something the server did (e.g. the command the server built, the worktree state, a split losing files)? Was the package refusal correct under the agreed rules?
2. Job 06: read .harness/evidence/M51zzi/try3/records/06-py-greet-default.json. For each of the proposal attempts: which steps were marked new, which library step each one matched, and was the match genuine (same wording) — i.e. was the proposer wrong to mark it new, or did the matcher reject something it should have allowed? Did the proposer get told which library steps exist and that it must reuse them (check the request text)? Did the retry prompts tell it what was wrong? Count proposal_rejected vs 'attempts' and confirm the cap applied is the agreed one.
3. Compare with the passing runs of each job: 04 in M51zzg (.harness/evidence/M51zzg/), M51zzi try 2 (.harness/evidence/M51zzi/try2/records/04-py-farewell.json), M51zzc/M51zzf if present; 06 in M51zzh (.harness/evidence/M51zzh/), M51zzi try 2 (try2/records/06-py-greet-default.json), M51zzr/M51zzs/M51zzc if present. Find them with ls/grep; read only the parts needed. What did the passing runs do differently (e.g. different -k expression, test file layout, reusing the library step wording)?
4. Check (read only) the server code that applies each behaviour against its agreed requirement in .harness/requirements.md: for 04 the task attempt cap, the package-request rule, the split, and how the unit-check command is formed; for 06 the scenario-proposal check that a 'new' step must not match a library step (FR84 / FR83 / whichever applies — grep requirements for "library step", "proposal", "3 attempts") and the proposal attempt cap. Did the server do exactly what was agreed, or something the requirements do not say? Note whether server/src changed since the earlier passing runs (git log --oneline <ref>..c549f06 -- server/src, read only), and whether any such change (e.g. M51zzm, c549f06; M51zzj/k/l) plausibly caused either failure.
5. Classify EACH job, one of:
   - MODEL_VARIANCE: server behaved exactly as agreed; the failure is the models' choice on this run that passing runs did not make. A re-run with no change is allowed.
   - GAP_WITHIN_REQUIREMENTS: the server (or driver/scripted answers) did something the agreed requirements say it should not, or failed to do something they require. Name the requirement and code location.
   - NEEDS_REQUIREMENT_CHANGE: the server behaved as agreed, but the agreed behaviour itself makes this outcome likely (name the rule).
   Give evidence for the class and against the other two. Then give one overall line for the try: the most restrictive of the two classes (NEEDS_REQUIREMENT_CHANGE > GAP_WITHIN_REQUIREMENTS > MODEL_VARIANCE).
6. Write the findings to .harness/evidence/M51zzi/try3/diagnosis.md: per job — timeline table, the key question, comparison with passing runs, code/requirement check (file:line), class and evidence; then the overall class; and for any MODEL_VARIANCE an estimate in plain words of how likely a re-run is to hit it again (from each job's pass history across the runs you found).

Relevant Requirements: M51zzi-AC3 (.harness/milestones.md "## M51zzi"); requirements governing task attempts, package requests, splits, scenario proposals and library-step reuse (FR84 and others you find) in .harness/requirements.md.

Acceptance Criteria:
- diagnosis.md exists with every section in step 6, exactly one line beginning `CLASS-04: `, exactly one line beginning `CLASS-06: `, and exactly one line beginning `CLASS: ` (the overall class).
- Every factual claim cites a record event (kind + timestamp) or file:line.

Relevant Files (read only): .harness/evidence/M51zzi/try3/{records/,results.json,watch.log,live-run.log}, .harness/evidence/M51zzi/try2/ (records, diagnosis.md as format precedent), .harness/evidence/M51zzi/try1/diagnosis.md, .harness/evidence/M51zzg/, .harness/evidence/M51zzh/, other .harness/evidence/M51*/ six-job runs, server/src/**, server/scripts/m51-live-jobs.ts, .harness/requirements.md.

Files Allowed To Change:
- .harness/evidence/M51zzi/try3/diagnosis.md (new)

Constraints:
- Read only toward source, tests, config, the server, jobs and git. Do NOT call any server API (not even GET), restart anything, start, answer, stop or throw away any job. No git commit, stash, push. Do not run any test suite. Do not propose or make code changes beyond naming them.

Tests:
bash -c 'cd /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzi/try3 && test -s diagnosis.md && test "$(grep -c "^CLASS: " diagnosis.md)" = 1 && test "$(grep -c "^CLASS-04: " diagnosis.md)" = 1 && test "$(grep -c "^CLASS-06: " diagnosis.md)" = 1 && grep -E "^CLASS(-04|-06)?: " diagnosis.md'

Return: the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact, Completed Work, Remaining Work, Unresolved Issues). Summary must state each job's class, a one-paragraph reason each, and each job's pass history you found.
