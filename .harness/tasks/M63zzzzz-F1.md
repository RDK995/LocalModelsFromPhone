TASK M63zzzzz-F1 (fix cycle 1, finding 1; tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: extends an existing deterministic collector to enumerate the saved runs' plan/split model calls and account for each one; matching a call to an FR179 fixture needs care but has a clear oracle, the reconciliation count)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzz-rules.txt first and follow it exactly. Working directory: /Users/ryankenny/Projects/CodingHarnessv2 (branch m63zzzzz-gate-corpus-all-gates is checked out).

Goal:
Fix review finding 1 (IMPORTANT) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zzzzz-cycle1.md (read the "Findings" section; Finding 2 is OPTIONAL and needs NO change). Today server/fixtures/gate-corpus/collect-plan.ts enumerates only the FR179 fixtures in server/fixtures/plan-replies/replies/, so 13 saved plan/split model calls with no FR179 fixture (in runs 2026-11-10T16-56-56-580Z-6dqbvh, 2026-11-10T20-36-09-686Z-62e7n2, 2026-11-10T21-30-44-813Z-yuiirl) are neither a case nor a line in excluded.md. Make collect-plan.ts enumerate decisions FROM THE SAVED RUNS, so every plan/split decision is accounted for: either a case (as today) or an excluded.md line with run, decision and reason.

Relevant Requirements:
- .harness/requirements.md FR221 (grep -n 'FR221\]' .harness/requirements.md and read that item) and AC220.
- Milestone `## M63zzzzz` in .harness/milestones.md: criteria M63zzzzz-AC1 and M63zzzzz-AC4.

Acceptance Criteria:
- collect-plan.ts additionally walks every run directory under .harness/evidence/e2e/ (the way server/fixtures/gate-corpus/collect-scenarios.ts walks jobs/*.json), reading each jobs/*.json model_calls entry whose step is plan or split. Each such call maps to exactly one of: (a) an FR179 fixture it already corresponds to (counted via the existing case or existing excluded line, unchanged), (b) a NEW excluded.md line in the "Plan and split acceptance decisions left out" part.
- A call that is a carried-over copy of an earlier run's decision (the job file was carried into a resumed run; same job and same reply as an FR179 fixture from the earlier run, e.g. 9hursh plan-1/split-1/split-2) gets reason exactly of the form: `same decision as <fixture id> (the job file was carried into this resumed run)`. Decide "copy" by comparing the reply content (and job id) with the fixture, not by run name alone.
- A call that is a new decision with no FR179 fixture gets reason `unlabelled: the run has no diagnosis.md` ONLY after checking that run directory really has no diagnosis.md; if a run does have one, stop and report it under Unresolved issues rather than guessing a label. Do NOT add new FR179 fixtures and do NOT add new cases in this task.
- The collector prints one reconciliation line: total saved plan/split calls = cases + excluded lines + calls matched to an already-counted fixture, and exits non-zero if any saved call is unaccounted for (so a later run whose fixtures are missing can no longer drop out silently). Expected from the review: 193 saved calls, 180 FR179 fixtures (62 cases + 118 excluded), 13 new lines (4 new splits: 6dqbvh at 2026-11-10T16:56:41.677Z and 16:56:52.412Z; 62e7n2 at 20:35:56.420Z and 20:36:04.768Z; 9 carried copies). If your count differs, report the actual numbers and why.
- Every existing case file and every existing excluded.md line stays byte-identical; other families' parts of excluded.md untouched. Running all five collectors in README order leaves the tree byte-identical a second time (idempotent).
- README.md's "Plan and split acceptance cases" section (or "Adding a later run") gets one or two sentences saying collect-plan.ts now enumerates the saved runs and fails if a plan/split call is unaccounted for.
- gateCorpus.test.ts needs no change; plan-accept count stays 62 and all eight count lines are unchanged.

Relevant Files:
- server/fixtures/gate-corpus/collect-plan.ts, collect-scenarios.ts (pattern), excluded.md, README.md
- server/fixtures/plan-replies/replies/*.json, accepted.json (read only)
- .harness/evidence/e2e/<run>/jobs/*.json, diagnosis.md (read only)

Files Allowed To Change:
- server/fixtures/gate-corpus/collect-plan.ts
- server/fixtures/gate-corpus/excluded.md
- server/fixtures/gate-corpus/README.md

Constraints:
- Follow existing repository patterns. No server source change, no test file change, no new dependencies. Do not weaken tests; do not relabel or remove any existing corpus case or excluded line.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun fixtures/gate-corpus/collect-plan.ts && bun test src/jobs/gateCorpus.test.ts && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with the collector's reconciliation line and the gateCorpus printed count lines)
- Test result
- The 13 (or actual) new excluded lines, verbatim
- Idempotence check command and result (git status of server/fixtures/gate-corpus after a second run of all collectors)
- Unresolved issues
