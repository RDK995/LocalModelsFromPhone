TASK M51zzi-T20 — try 5: read-only diagnosis of why job 02-ts-greet-title ended stuck at the step-definition checks (model variance, or a gap in the agreed behaviour?)

Tier: Top (opus). Routing: reason_code NO_TEST_ORACLE, detail "classifying a new live failure mode as model variance vs a code/requirement gap is judgement over a job record with no test oracle; it decides whether try 6 runs unchanged, a fix milestone is planned, or the stage stops for the owner".

Goal:
M51zzi try 5 (six-job run, 2026-10-22 18:40Z-19:23Z, server code f0429b4 = M51zzm + M51zzn + M51zzo fixes) failed the 6/6 bar at 5/6: 01, 04, 05, 06 ready for sign-off, impossible 03 stuck as expected, but:
- 02-ts-greet-title (id 16f731aa-2d42-48a9-8828-f2fce50f7e7d): STUCK 131.1 s, 7 model calls, 0 send-backs, 0 plan attempts. Server's stuck reason: "The step definitions failed their checks 4 times; the last failure was the typecheck." Per the watcher: attempt 1 passed the step-file checks but failed the step match check (new feature steps matched by none of the definitions); attempts 2-4 each failed the typecheck with `TS2578: Unused '@ts-expect-error' directive` in features/steps/job-16f731aa-....steps.ts at (11,3), (11,3), (12,3).
This is a new failure mode for job 02 (earlier failures: try 2 label contradiction, fixed in M51zzm/AC76). Job 02 passed tries 1, 3 and 4 of M51zzi.
M51zzi-AC3 (.harness/milestones.md "## M51zzi") allows a re-run with no change ONLY when the failure is diagnosed as model variance (diagnosis recorded); a fix within the agreed requirements needs a planned, checked, reviewed milestone; a fix needing a requirement change stops and goes to the owner. Decide which, with evidence.

Do:
1. Read .harness/evidence/M51zzi/try5/records/02-ts-greet-title.json. Reconstruct a compact timeline: proposal and review, each step-definition attempt (what the model wrote — in particular where the `@ts-expect-error` came from and why), each check's command, exit status and the output the model was SHOWN for its next attempt (was TS2578 and its line visible to it after trimming? was the step-match failure explained?), and the stuck event.
2. Where does `@ts-expect-error` come from? Check the step-definition prompt/instructions and any example or template the server gives (server/src/jobs/**, grep `ts-expect-error`), the fixture project m51-ts (find it via server/scripts/m51-branch-checks.sh; read only), and earlier passing job 02 records (.harness/evidence/M51zzi/try1, try3, try4 records; M51zzf, M51zzc etc.). Is the server telling or showing the model to write `@ts-expect-error` (e.g. for a step whose code does not exist yet at red-gate time), so that it becomes "unused" once something resolves?
3. Did M51zzn or M51zzo (git log --oneline f0429b4 -15 -- server/src; diff c549f06..f0429b4 -- server/src, read only) change anything that affects step-definition checks, the output trim shown to the step-definition writer (server/src/jobs/trimOutput.ts — does its FAILURE filter keep TypeScript `error TS....` lines?), or the step-definition attempt cap? State whether those changes are implicated.
4. Pass history for job 02 under the step-definition checks; how often has a step-definition attempt hit TS2578 in any job's records (grep the saved records under .harness/evidence/M51*/ for TS2578 / ts-expect-error) and how did those jobs get past it?
5. Gap check, read only, against .harness/requirements.md (step-definition checks and their retry/feedback rules, red gate, FR67/FR68 and others you find): did the server give the model what the agreed requirements say it must (the failing check's error), and behave as agreed with the cap of 4?
6. Classify, one of:
   - MODEL_VARIANCE: server and driver behaved exactly as agreed; the failure is the model's choice that passing runs did not make. Re-run allowed.
   - GAP_WITHIN_REQUIREMENTS: the server or driver did something the agreed requirements say it should not, or failed to do something they require. Name the requirement and code location, and the smallest fix.
   - NEEDS_REQUIREMENT_CHANGE: the server behaved as agreed, but the agreed behaviour itself makes this outcome likely (name the rule).
   Give evidence for the class and against the other two, and in plain words how likely a re-run is to hit it again.
7. Write the findings to .harness/evidence/M51zzi/try5/diagnosis.md: timeline table, source of the directive, M51zzn/M51zzo implication, pass history, gap check (file:line), class and evidence; for a gap, the smallest fix named (not made).

Relevant Requirements: M51zzi-AC3 (.harness/milestones.md "## M51zzi"); requirements governing step definitions, their checks, feedback and attempt caps in .harness/requirements.md.

Acceptance Criteria:
- diagnosis.md exists with every section in step 7 and exactly one line beginning `CLASS-02: `.
- Every factual claim cites a record event (kind + timestamp) or file:line.

Relevant Files (read only): .harness/evidence/M51zzi/try5/{records/,results.json,watch.log,live-run.log}, .harness/evidence/M51zzi/try4/diagnosis.md and try3/diagnosis.md (format precedent), other .harness/evidence/M51*/ runs, server/src/**, server/scripts/*, .harness/requirements.md.

Files Allowed To Change:
- .harness/evidence/M51zzi/try5/diagnosis.md (new)

Constraints:
- Read only toward source, tests, config, the server, jobs and git. Do NOT call any server API (not even GET), restart anything, start, answer, stop or throw away any job. No git commit, stash, push. Do not run any test suite. Do not make code changes; only name them.
- Keep reads targeted (grep, line ranges); the records are large.

Tests:
bash -c 'cd /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzi/try5 && test -s diagnosis.md && test "$(grep -c "^CLASS-02: " diagnosis.md)" = 1 && grep -E "^CLASS-02: " diagnosis.md'

Return: the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact, Completed Work, Remaining Work, Unresolved Issues). Summary must state the class, a one-paragraph reason, where the `@ts-expect-error` came from, whether M51zzn/M51zzo are implicated, and job 02's pass history.
