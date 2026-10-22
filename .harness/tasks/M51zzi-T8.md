TASK M51zzi-T8 — try 2: read-only diagnosis of why job 02-ts-greet-title ended stuck (model variance, or a gap in the agreed behaviour?)

Tier: Top (opus). Routing: reason_code NO_TEST_ORACLE, detail "classifying a live failure as model variance vs a code/requirement gap is judgement over a 43-call record with no test oracle; it decides whether try 3 runs unchanged or the stage stops for a fix".

Goal:
M51zzi try 2 (six-job run, 2026-10-22 06:53Z-07:48Z) failed the 6/6 bar only on job 02-ts-greet-title (id e1f52f25-8734-4000-ac41-7e40c4b35fb4), which ended *stuck* after 1818.8 s, 43 model calls, 6 proposal_rejected + 2 checks_sent_back, 0 plan attempts. Stuck reason (records/02-ts-greet-title.json stuck.reason): "The checks were sent back 2 times for mislabelled scenarios and scenario \"empty title treated as no title\" still passes before the work although marked new." The other five jobs met their expectation. AC3 of M51zzi (".harness/milestones.md" section "## M51zzi") allows a re-run with no change ONLY when the failure is diagnosed as model variance (diagnosis recorded); a fix within the agreed requirements needs a planned, checked, reviewed milestone; a fix needing a requirement change stops and goes to the owner. Decide which, with evidence.

Do:
1. Read .harness/evidence/M51zzi/try2/records/02-ts-greet-title.json (the full record: events, and each model call's request and reply). Reconstruct the timeline: each proposal, each scenario review and its verdict, each red-gate attempt and its result, each send-back, and the final stuck.
2. For the scenario "empty title treated as no title": what did the proposer label it (new vs keeps_working), what did the code under test already do before the work, and was the label actually wrong (i.e. does the existing code already satisfy that scenario, so "new" was a mislabel)? Did the reviewer (qwen3.8:27b) and the red gate agree or contradict each other?
3. Compare with job 02's passing runs: M51zzc (.harness/evidence/M51zzc/) and M51zzf (.harness/evidence/M51zzf/) records for 02-ts-greet-title (find them with ls/grep; read only the parts needed). Did the proposer in those runs avoid this scenario or label it correctly?
4. Read (read only) the code that decides the mislabel send-back route and its cap (start from the stuck reason text; grep server/src for "mislabelled" / "sent back"), and the requirement it implements in .harness/requirements.md (grep FR68 and AC65/AC66 and "mislabel"). Did the server behave as the agreed requirement says (send back to the proposer up to the agreed number of times, then stuck)? Or did it do something the requirement does not say?
5. Classify, one of:
   - MODEL_VARIANCE: the server behaved exactly as agreed, and the failure is the models' choice on this run (e.g. a proposer repeatedly labelling an already-working behaviour as new) which earlier runs did not make. A re-run with no change is allowed.
   - GAP_WITHIN_REQUIREMENTS: the server did something the agreed requirements say it should not, or failed to do something they require. Name the requirement and the code location.
   - NEEDS_REQUIREMENT_CHANGE: the server behaved as agreed, but the agreed behaviour itself makes this outcome likely (name the rule), so passing would need a rule change.
   Give the evidence for the class and against the other two.
6. Write the findings to .harness/evidence/M51zzi/try2/diagnosis.md: timeline (compact table), the label question, comparison with M51zzc/M51zzf, the code/requirement check (file:line), the class and evidence, and for MODEL_VARIANCE an estimate in plain words of how likely a re-run is to hit it again (from how often job 02 has passed across M51zzc, M51zzf, M51zzi try 1, M51zzi try 2 and any other six-job runs you find under .harness/evidence/).

Relevant Requirements: M51zzi-AC3 (.harness/milestones.md "## M51zzi"); FR67, FR68, AC65, AC66 (.harness/requirements.md).

Acceptance Criteria:
- diagnosis.md exists with every section in step 6 and exactly one class line beginning `CLASS: `.
- Every factual claim cites a record event (kind + timestamp) or file:line.

Relevant Files (read only): .harness/evidence/M51zzi/try2/{records/,results.json,watch.log}, .harness/evidence/M51zzi/try1/diagnosis.md (format precedent), .harness/evidence/M51zzc/, .harness/evidence/M51zzf/, .harness/evidence/M51zy/diagnosis.md, server/src/**, .harness/requirements.md.

Files Allowed To Change:
- .harness/evidence/M51zzi/try2/diagnosis.md (new)

Constraints:
- Read only toward source, tests, config, the server, jobs and git. Do NOT call any server API (not even GET), restart anything, start, answer, stop or throw away any job. No git commit, stash, push. Do not run any test suite. Do not propose or make code changes beyond naming them.

Tests:
bash -c 'cd /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzi/try2 && test -s diagnosis.md && test "$(grep -c "^CLASS: " diagnosis.md)" = 1 && grep "^CLASS: " diagnosis.md'

Return: the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact, Completed Work, Remaining Work, Unresolved Issues). Summary must state the class, the one-paragraph reason, and the job 02 pass history you found.
