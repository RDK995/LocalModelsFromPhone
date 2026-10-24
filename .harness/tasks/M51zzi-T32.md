TASK M51zzi-T32 — try 8: read-only diagnosis of why job 05-py-greet-shout ended stuck at the step-definition stage (model variance, or a gap in the agreed behaviour?)

Tier: Top (opus). Routing: reason_code NO_TEST_ORACLE, detail "classifying a live failure as model variance vs a code/requirement gap is judgement over a large job record with no test oracle; it decides whether try 9 runs unchanged, a fix milestone is planned, or the stage stops for the owner".

Goal:
M51zzi try 8 (six-job run, 2026-10-24 07:18Z-07:52Z, server code c4d9d91 = M51zzq (AC77, locked check send-back) + M51zzr (AC78, step guidance + trimmed output keeps values), the first try on that code) failed the 6/6 bar: 01, 02, 04, 06 ready for sign-off, impossible 03 stuck as expected, but:
- 05-py-greet-shout (id 923329bf-...): STUCK after 323.5 s, 9 model calls, send-backs 0, plan attempts 0. At 07:48:04Z the job said "The step definitions failed their checks 4 times; the last failure was the reply being rejected". Per the watcher: the new steps stored the result in context.result while a library Then step reads context.greeting; attempts 2 and 4 tried to replace that library step and were refused (step_definitions_rejected) as not used by the approved scenarios.
Job 05 history: passed in M51zzi tries 3-6 and earlier runs; stuck in try 7 at task 1's attempt cap (diagnosed NEEDS_REQUIREMENT_CHANGE in try7/diagnosis.md, fixed by M51zzq/M51zzr). Try 8 is a different stage (step definitions, before any task).
Key questions: (a) was the "not used by the approved scenarios" refusal of a library-step replacement correct — was that library Then step in fact used by an approved scenario? Check the FR84 rule (owner-OK library-step replacement) and its implementation, and what the model was told on refusal. (b) Did M51zzr's new step guidance (server/src/jobs/stepDefinitions.ts; diff baaf0bd^..c4d9d91 or `git log` for M51zzr) steer the model to context.result, or fail to tell it what the library steps read? (c) Did the model see, on each retry, which context attribute the library Then reads?
M51zzi-AC3 (.harness/milestones.md "## M51zzi", line 2041) allows a re-run with no change ONLY when the failure is diagnosed as model variance (diagnosis recorded); a fix within the agreed requirements needs a planned, checked, reviewed milestone; a fix needing a requirement change stops and goes to the owner. Weigh recurrence honestly: a failure the server's own feedback or rules make likely is not variance just because some runs escape it.

Do:
1. Read .harness/evidence/M51zzi/try8/records/ (the 05-py-greet-shout record; large: use jq and targeted reads). Reconstruct a compact timeline: accepted scenarios and the library steps they use, each step-definition attempt (what the model wrote, which check failed, the exact feedback shown for its next attempt), each step_definitions_rejected reason text, and the stuck event.
2. For each failing attempt decide: model mistake adequately described by the feedback, or did the server show misleading/insufficient output, refuse a change the agreed rules allow, or otherwise block a correct solution? In particular, whether the refusal reason "not used by the approved scenarios" was true.
3. Compare with passing runs of job 05 (try 3-6 records under .harness/evidence/M51zzi/try*/records/, and earlier .harness/evidence/M51*/): how did they write step definitions — did they use context.greeting, and did any library step text/attribute differ? Where did try 8 diverge? Did M51zzr's guidance change appear in the prompt and plausibly cause the divergence?
4. Pass history for job 05 across all saved runs: ready vs stuck, and at which stage each stuck run stopped. Note how often the step-definition stage ever failed for 05.
5. Gap check, read only, against .harness/requirements.md (FR84 library-step replacement, step-definition retry rules, FR67/FR69/FR71, AC77/AC78, others you find): did the server behave as agreed and give the model what the requirements say it must?
6. Classify job 05, one of:
   - MODEL_VARIANCE: server behaved exactly as agreed and its feedback was adequate; the failure is the model's choice that passing runs did not make. Re-run allowed.
   - GAP_WITHIN_REQUIREMENTS: the server did something the agreed requirements say it should not, or failed to do something they require, or its feedback is defective in a way the requirements leave room to fix. Name the requirement and code location, and the smallest fix (not made).
   - NEEDS_REQUIREMENT_CHANGE: the server behaved as agreed, but the agreed behaviour itself makes this outcome likely (name the rule and the smallest change).
   Give evidence for the class and against the other two, and in plain words how likely a re-run is to hit it again (use step 4's counts).
7. Write findings to .harness/evidence/M51zzi/try8/diagnosis.md: timeline table, feedback sources (file:line), comparison with passing runs, pass history counts, M51zzr involvement, gap check (file:line), class and evidence; for a gap, the smallest fix named (not made).

Relevant Requirements: M51zzi-AC3 (.harness/milestones.md "## M51zzi"); FR84, FR67, FR69, FR71, AC77, AC78 and the step-definition rules in .harness/requirements.md.

Acceptance Criteria:
- diagnosis.md exists with every section in step 7, exactly one line beginning `CLASS-05: ` and exactly one beginning `CLASS-OVERALL: ` (value one of MODEL_VARIANCE, GAP_WITHIN_REQUIREMENTS, NEEDS_REQUIREMENT_CHANGE).
- Every factual claim cites a record event (kind + timestamp) or file:line.

Relevant Files (read only): .harness/evidence/M51zzi/try8/{records/,results.json,watch.log,live-run.log,branch-checks.log}, .harness/evidence/M51zzi/try7/diagnosis.md (format precedent), .harness/tasks/M51zzi-T28.md (precedent packet), other .harness/evidence/M51*/ runs, server/src/**, server/scripts/*, .harness/requirements.md, git history (read only).

Files Allowed To Change:
- .harness/evidence/M51zzi/try8/diagnosis.md (new)

Constraints:
- Read only toward source, tests, config, the server, jobs and git. Do NOT call any server API (not even GET), restart anything, start, answer, stop or throw away any job. No git commit, stash, push, checkout. Do not run any test suite. Do not make code changes; only name them.
- Keep reads targeted (grep, jq, line ranges); the records are large. Write diagnosis.md early and refine it, so a turn limit does not lose the work.

Tests:
bash -c 'cd /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzi/try8 && test -s diagnosis.md && test "$(grep -c "^CLASS-05: " diagnosis.md)" = 1 && test "$(grep -c "^CLASS-OVERALL: " diagnosis.md)" = 1 && grep -E "^CLASS-(05|OVERALL): " diagnosis.md'

Return: the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact, Completed Work, Remaining Work, Unresolved Issues). Summary must state the class with a one-paragraph reason, what the model saw on each failing attempt and where it comes from (file:line), whether the library-step refusal was correct, job 05's pass history with counts, whether M51zzr's change was involved, and — if a fix — whether it fits within the agreed requirements and the smallest fix.
