TASK M51zzi-T24 — try 6: read-only diagnosis of why job 06-py-greet-default ended stuck at scenario proposal (model variance, or a gap in the agreed behaviour?)

Tier: Top (opus). Routing: reason_code NO_TEST_ORACLE, detail "classifying a recurring live failure (2 of 4 tries since try 3) as model variance vs a code/requirement gap is judgement over job records with no test oracle; it decides whether try 7 runs unchanged, a fix milestone is planned, or the stage stops for the owner".

Goal:
M51zzi try 6 (six-job run, 2026-10-22 19:33Z-20:11Z, server code f0429b4, unchanged since try 5) failed the 6/6 bar at 5/6: 01, 02, 04, 05 ready for sign-off, impossible 03 stuck as expected, but:
- 06-py-greet-default (id 6a1d3acb-...): STUCK after 24.1 s, 4 model calls, 3 proposal_rejected, 0 plan attempts. Stuck reason: "The model gave no usable scenario proposal in 3 attempts." (stuck 20:10:17.844Z). Per the watcher: rejections 1 and 3: new step `the greeting is "Hello, friend!"` matches library step `the greeting is "{expected}"`; rejection 2: new step `greet() returns "Hello, friend!"` contains '('.
Job 06 failed the same way in try 3 (stuck at proposal after 5 rejections; diagnosed by T12, .harness/evidence/M51zzi/try3/diagnosis.md). It passed in tries 4 and 5 of M51zzi (and try 1/2 if it ran — check), and alone in M51zzh. So since try 3, proposal failed in 2 of 4 tries. T12 left two follow-ups that may be the cause rather than noise: (a) the fixed reword example `greet returns "Hello, friend!"` is shown even when the matched step is a Given (or is shown at all — note rejection 2's text `greet() returns "Hello, friend!"` is close to that example); (b) each proposal rejection names only the first bad step. Also T12 noted the drop-conflicting-objections rule (server/src/jobs/jobs.ts ~57-65) keeps generic 'use library steps' objections.
M51zzi-AC3 (.harness/milestones.md "## M51zzi") allows a re-run with no change ONLY when the failure is diagnosed as model variance (diagnosis recorded); a fix within the agreed requirements needs a planned, checked, reviewed milestone; a fix needing a requirement change stops and goes to the owner. Decide which, with evidence — and weigh the recurrence honestly: a failure the server's own feedback makes likely is not variance just because some runs escape it.

Do:
1. Read .harness/evidence/M51zzi/try6/records/06-py-greet-default.json. Reconstruct a compact timeline of all 4 model calls: what the proposer was asked (the library steps it was shown, the instructions about new vs existing steps), what it proposed, the exact rejection text it was SHOWN for its next attempt (does the rejection say to reuse the library step, and how? does it show a reword example, which one?), and the stuck event.
2. Compare with try 3's job 06 record (.harness/evidence/M51zzi/try3/records/06-*.json) and with passing job 06 proposals (try 4, try 5 records under .harness/evidence/M51zzi/try4|try5/records/, and M51zzh's evidence under .harness/evidence/M51zzh/ if present). What did passing runs propose on their first attempt, and how did failing runs diverge? Did any passing run recover from a library-match rejection, and what feedback did it see?
3. Find where the rejection text and reword example are produced in server/src/jobs/** (grep for "matches library step", "contains", "Hello, friend", the reword example). Is the example fixed text independent of the job and of the matched step? Does the feedback show the model exactly how to write the step as an existing library step (e.g. `the greeting is "Hello, friend!"` marked existing)? Does it name only the first bad step?
4. Count job 06 proposal outcomes across all saved runs (M51zzc, M51zzf, M51zzh, M51zzi tries, any other .harness/evidence/M51*/ with a 06 record): first-attempt success rate, rejections, stuck-at-proposal rate.
5. Gap check, read only, against .harness/requirements.md (scenario proposal rules, library-step matching, the proposal attempt cap, what feedback a rejection must carry — FR78(A), FR84, FR62-FR68 and others you find): did the server give the model what the agreed requirements say it must, and behave as agreed? Is the misleading/fixed example something a requirement mandates (requirement change needed) or a server choice the requirements do not require (fixable within requirements)?
6. Classify, one of:
   - MODEL_VARIANCE: server behaved exactly as agreed and its feedback was adequate; the failure is the model's choice that passing runs did not make. Re-run allowed.
   - GAP_WITHIN_REQUIREMENTS: the server did something the agreed requirements say it should not, or failed to do something they require, or its feedback is defective in a way the requirements leave room to fix. Name the requirement and code location, and the smallest fix (not made).
   - NEEDS_REQUIREMENT_CHANGE: the server behaved as agreed, but the agreed behaviour itself makes this outcome likely (name the rule and the smallest change).
   Give evidence for the class and against the other two, and in plain words how likely a re-run is to hit it again (use the counts from step 4).
7. Write the findings to .harness/evidence/M51zzi/try6/diagnosis.md: timeline table, feedback source (file:line), comparison with passing runs, pass history counts, gap check (file:line), class and evidence; for a gap, the smallest fix named (not made).

Relevant Requirements: M51zzi-AC3 (.harness/milestones.md "## M51zzi"); requirements governing scenario proposals, library steps, proposal review and attempt caps in .harness/requirements.md.

Acceptance Criteria:
- diagnosis.md exists with every section in step 7 and exactly one line beginning `CLASS-06: `.
- Every factual claim cites a record event (kind + timestamp) or file:line.

Relevant Files (read only): .harness/evidence/M51zzi/try6/{records/,results.json,watch.log,live-run.log}, .harness/evidence/M51zzi/try3/diagnosis.md and try5/diagnosis.md (format precedent), .harness/tasks/M51zzi-T12.md, other .harness/evidence/M51*/ runs, server/src/**, server/scripts/*, .harness/requirements.md.

Files Allowed To Change:
- .harness/evidence/M51zzi/try6/diagnosis.md (new)

Constraints:
- Read only toward source, tests, config, the server, jobs and git. Do NOT call any server API (not even GET), restart anything, start, answer, stop or throw away any job. No git commit, stash, push. Do not run any test suite. Do not make code changes; only name them.
- Keep reads targeted (grep, jq, line ranges); the records are large. Write diagnosis.md early and refine it, so a turn limit does not lose the work.

Tests:
bash -c 'cd /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzi/try6 && test -s diagnosis.md && test "$(grep -c "^CLASS-06: " diagnosis.md)" = 1 && grep -E "^CLASS-06: " diagnosis.md'

Return: the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact, Completed Work, Remaining Work, Unresolved Issues). Summary must state the class, a one-paragraph reason, what feedback the model saw on each rejection and where it comes from (file:line), job 06's proposal pass history with counts, and — if a fix — whether it fits within the agreed requirements and the smallest fix.
