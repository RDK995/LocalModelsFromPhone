TASK M51zzi-T28 — try 7: read-only diagnosis of why jobs 02-ts-greet-title and 05-py-greet-shout ended stuck at task 1's attempt cap (model variance, or a gap in the agreed behaviour?)

Tier: Top (opus). Routing: reason_code NO_TEST_ORACLE, detail "classifying two live failures as model variance vs a code/requirement gap is judgement over large job records with no test oracle; it decides whether try 8 runs unchanged, a fix milestone is planned, or the stage stops for the owner".

Goal:
M51zzi try 7 (six-job run, 2026-10-23 05:30Z-06:26Z, server code 3f4535a = M51zzp's fix, the first try on that code) failed the 6/6 bar: 01, 04, 06 ready for sign-off, impossible 03 stuck as expected, but:
- 02-ts-greet-title (id 2d30bae4-...): STUCK after 338 s, 70 model calls; send-backs 1 (1 proposal_rejected + 0 checks_sent_back), plan attempts 2. Task 1 hit its 5-attempt cap after a retry, a fresh retry and a split into 2 sub-tasks (per the watcher).
- 05-py-greet-shout (id 5fccc618-...): STUCK after 1484.4 s, 90 model calls; send-backs 4 (3 proposal_rejected + 1 checks_sent_back: checks were sent back once on a keeps_working_default TypeError at the red gate), plan attempts 1; task 1 hit its 5-attempt cap. Job 05 had never failed before this try (check its history).
Job 02's earlier failures: try 2 (label contradiction, diagnosed NEEDS_REQUIREMENT_CHANGE in try2/diagnosis.md, fixed by M51zzm), try 5 (diagnosed MODEL_VARIANCE by T20, try5/diagnosis.md). It passed in tries 3, 4, 6.
M51zzp (DONE 3f4535a, diff 902662e..3f4535a or `git log --oneline` around it) changed scenario-proposal rejection feedback (server/src/jobs/scenarios.ts, jobs.ts). Check whether M51zzp's change touched these jobs' path at all (proposal rejections happened in both; did the new feedback text appear, and did it shape what was later built?).
M51zzi-AC3 (.harness/milestones.md "## M51zzi") allows a re-run with no change ONLY when the failure is diagnosed as model variance (diagnosis recorded); a fix within the agreed requirements needs a planned, checked, reviewed milestone; a fix needing a requirement change stops and goes to the owner. Decide which, per job, with evidence — and weigh recurrence honestly: a failure the server's own feedback or rules make likely is not variance just because some runs escape it.

Do:
1. Read .harness/evidence/M51zzi/try7/records/02-ts-greet-title.json and 05-py-greet-shout.json (large: use jq and targeted reads). For each, reconstruct a compact timeline: proposal and its rejections (exact rejection text shown), accepted scenarios and labels, plan, each task-1 attempt (what the worker changed, which check failed, the exact failure output the model was shown for its next attempt), retries / fresh retries / split sub-tasks (their unit commands and edit rights), the red-gate send-back on 05 (what keeps_working_default TypeError was, and whether the scenario or the code was at fault), and the stuck event.
2. For each failing attempt, decide: was the failure the model's mistake that the feedback adequately described, or did the server show misleading/insufficient output, apply a check the task could not pass, deny an edit right the fix needed, or otherwise block a correct solution? Note the T12 follow-ups (.harness/milestones.md M51zzi Follow-ups: quoted -k expressions split on whitespace; split sub-task unit commands not checked to be passable; split sub-tasks losing edit rights to the test file) and T20's hardening ideas — are any of these the cause here?
3. Compare with passing runs of the same jobs (02: try 3, 4, 6 records; 05: tries 3-6 and earlier M51 runs under .harness/evidence/M51*/). How did passing runs get past task 1, and where did try 7 diverge? Did the M51zzp feedback change anything upstream (different scenarios accepted than usual)?
4. Pass history per job across all saved runs (M51zzc, M51zzf, M51zzi tries 1-7, other .harness/evidence/M51*/ with a 02 or 05 record): ready vs stuck, and at which stage each stuck run stopped.
5. Gap check, read only, against .harness/requirements.md (task attempt caps, retries, fresh retry, FR71 splits, red-gate rules FR67/AC76, check feedback rules FR68/FR79 and others you find): did the server behave as agreed and give the model what the requirements say it must?
6. Classify each job, one of:
   - MODEL_VARIANCE: server behaved exactly as agreed and its feedback was adequate; the failure is the model's choice that passing runs did not make. Re-run allowed.
   - GAP_WITHIN_REQUIREMENTS: the server did something the agreed requirements say it should not, or failed to do something they require, or its feedback is defective in a way the requirements leave room to fix. Name the requirement and code location, and the smallest fix (not made).
   - NEEDS_REQUIREMENT_CHANGE: the server behaved as agreed, but the agreed behaviour itself makes this outcome likely (name the rule and the smallest change).
   Give evidence for the class and against the other two, and in plain words how likely a re-run is to hit it again (use the counts from step 4). Then give one overall line combining both.
7. Write findings to .harness/evidence/M51zzi/try7/diagnosis.md: per-job timeline table, feedback sources (file:line), comparison with passing runs, pass history counts, M51zzp involvement, gap check (file:line), class and evidence; for a gap, the smallest fix named (not made).

Relevant Requirements: M51zzi-AC3 (.harness/milestones.md "## M51zzi"); requirements governing task attempts, retries, splits, red gate and check feedback in .harness/requirements.md.

Acceptance Criteria:
- diagnosis.md exists with every section in step 7, exactly one line beginning `CLASS-02: `, exactly one beginning `CLASS-05: `, and exactly one beginning `CLASS-OVERALL: ` (value one of MODEL_VARIANCE, GAP_WITHIN_REQUIREMENTS, NEEDS_REQUIREMENT_CHANGE; the most severe of the two jobs).
- Every factual claim cites a record event (kind + timestamp) or file:line.

Relevant Files (read only): .harness/evidence/M51zzi/try7/{records/,results.json,watch.log,live-run.log,branch-checks.log}, .harness/evidence/M51zzi/try2|try3|try5|try6/diagnosis.md (format precedent), .harness/tasks/M51zzi-T20.md and M51zzi-T24.md (precedent packets), other .harness/evidence/M51*/ runs, server/src/**, server/scripts/*, .harness/requirements.md, git history (read only).

Files Allowed To Change:
- .harness/evidence/M51zzi/try7/diagnosis.md (new)

Constraints:
- Read only toward source, tests, config, the server, jobs and git. Do NOT call any server API (not even GET), restart anything, start, answer, stop or throw away any job. No git commit, stash, push, checkout. Do not run any test suite. Do not make code changes; only name them.
- Keep reads targeted (grep, jq, line ranges); the records are large. Write diagnosis.md early and refine it, so a turn limit does not lose the work.

Tests:
bash -c 'cd /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzi/try7 && test -s diagnosis.md && test "$(grep -c "^CLASS-02: " diagnosis.md)" = 1 && test "$(grep -c "^CLASS-05: " diagnosis.md)" = 1 && test "$(grep -c "^CLASS-OVERALL: " diagnosis.md)" = 1 && grep -E "^CLASS-(02|05|OVERALL): " diagnosis.md'

Return: the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact, Completed Work, Remaining Work, Unresolved Issues). Summary must state each class with a one-paragraph reason, what the model saw on each failing attempt and where it comes from (file:line), each job's pass history with counts, whether M51zzp's change was involved, and — if a fix — whether it fits within the agreed requirements and the smallest fix.
