# M63zzzzz review, cycle 1

Verdict: CHANGES REQUIRED

Diff reviewed: git diff 95ba99d2 HEAD (a751bb91). Full validation output: .harness/evidence/M63zzzzz-review.log. The full test suite was not run, because the owner's standing rule (2026-10-18) allows focused tests only per milestone; the focused groups were run in the foreground.

## Validation (re-run)

- `bun test src/jobs/gateCorpus.test.ts`: 161 pass, 0 fail. All eight gate count lines are printed (feature-plan 5, checks 2, checks-fixup 2, scenario-proposal 11, review-verdict 3, red 68 (1 known-wrong, 2 context incomplete), plan-accept 62 (20 context incomplete), already-done 3), and all nine slip lines show at least one case each.
- `bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`: 16 pass, 0 fail.
- `bun run typecheck`: exit 0.
- Ran all five collectors again in the order the README gives: the corpus tree is byte-identical afterwards (git status clean).
- Independent count of the saved decisions under .harness/evidence/e2e: proposal calls 409 (= 11 cases + 398 excluded), scenario_review 341 (= 3 + 338), checks answers 102 (= 2 + 100), fix-ups 12 (= 2 + 10). Plan/split model calls: 193, against 180 FR179 fixtures (62 cases + 118 excluded). The 13 calls with no fixture are in the resumed runs 6dqbvh, 62e7n2 and yuiirl (job f88d18c6). They are neither cases nor excluded.md lines.

## Acceptance criteria

Acceptance Criterion:
M63zzzzz-AC1: The corpus gains one case for each feature plan, checks and checks fix-up, scenario proposal, scenario review verdict handling, and plan and split acceptance decision in the saved runs; FR179 cases brought in or referenced, none relabelled differently; counts in Evidence.

Implementation Evidence:
server/fixtures/gate-corpus/collect-plan.ts, collect-feature.ts, collect-scenarios.ts; cases/ (feature-plan 5, checks 2, checks-fixup 2, scenario-proposal 11, review-verdict 3, plan-accept 62); per-gate counts in the milestones.md Evidence. FR179 fixtures are referenced, not copied. All 40 accepted.json ids are labelled `accepted` and no case contradicts accepted.json (checked).

Test Evidence:
gateCorpus.test.ts per-case tests, 161 pass. The independent count accounts for every proposal, review, checks and fix-up decision. But 13 plan/split calls (4 of them new decisions) are not covered (Finding 1).

Result:
FAIL

Acceptance Criterion:
M63zzzzz-AC2: Cases for the labelled reviewer scenario names (smr8pj, kx2of4) and the server-installed package blamed on the worker (c0sinu); a test asserts at least one case for every known slip FR221 lists.

Implementation Evidence:
review-verdict-...smr8pj__9d19c0af-r1, review-verdict-...kx2of4__1943081d-r1/-r2 (slip field); red-slip-c0sinu-server-install-blamed (collect.ts); KNOWN_SLIPS in server/src/jobs/gateCorpus.test.ts.

Test Evidence:
"every known FR221 slip has at least one case (by the case's slip field)" prints nine slip lines, each with at least one case, and passes. The T5 log shows that removing the r61via slip makes it fail.

Result:
PASS (see Finding 2, OPTIONAL)

Acceptance Criterion:
M63zzzzz-AC3: The corpus test prints counts for every one of the eight gates, passes on the current code, and fails naming the case when any one case is altered (one per gate shown in Evidence, not committed).

Implementation Evidence:
GATES list, per-gate count lines and the per-gate "some cases" assertion in gateCorpus.test.ts.

Test Evidence:
The re-run prints all eight gates and passes (161/0). .harness/evidence/M63zzzzz-T5-fail-demo.log alters one case per gate, and each run fails naming that case. The files were restored with matching sha256, and the corpus tree is clean now.

Result:
PASS

Acceptance Criterion:
M63zzzzz-AC4: Every left-out case listed with run, decision and reason next to the corpus; a short note says how a later loop fix adds its run's decisions; existing test assertions unchanged; typecheck and focused tests pass with counts recorded.

Implementation Evidence:
excluded.md has five parts with run / decision / reason. The README has "Adding a later run", a per-family note and the collector table. The jobs.ts change is only two `export` keywords. The diff removes no expect line. Re-running the collectors gives a byte-identical tree.

Test Evidence:
gateCorpus 161/0, planReplay+redReplay 16/0, typecheck 0. But the 13 plan/split decisions in Finding 1 are left out with no line in excluded.md.

Result:
FAIL

## Findings

Severity:
IMPORTANT

Problem:
13 saved plan/split decisions are neither a case nor a line in excluded.md. Four are new decisions made in the resumed runs: the splits at 2026-11-10T16:56:41.677Z and 16:56:52.412Z in 2026-11-10T16-56-56-580Z-6dqbvh, and at 20:35:56.420Z and 20:36:04.768Z in 2026-11-10T20-36-09-686Z-62e7n2. The other nine are carried-over copies of 9hursh's plan-1 / split-1 / split-2, in 6dqbvh, 62e7n2 and 2026-11-10T21-30-44-813Z-yuiirl. The other collectors list copies like these as "same decision as ...". collect-plan.ts does not.

Evidence:
server/fixtures/gate-corpus/collect-plan.ts enumerates only server/fixtures/plan-replies/replies/ (180 fixtures, none for these three runs). The "Plan and split acceptance decisions left out" part of server/fixtures/gate-corpus/excluded.md has no 6dqbvh / 62e7n2 / yuiirl lines. The calls themselves are in .harness/evidence/e2e/<run>/jobs/*.json, model_calls with step plan/split.

Why it matters:
AC1 requires a case for each plan and split decision in the saved runs. AC4 requires every left-out decision to be listed with its run, decision and reason. The plan family is enumerated from the FR179 fixture set rather than from the saved runs, so any decision without an FR179 fixture drops out silently. The same will happen to later runs whose fixtures are missing.

Suggested correction:
In collect-plan.ts, also walk each run's jobs/*.json model_calls (step plan/split), the way collect-scenarios.ts does. For each call with no FR179 fixture, do one of two things. Either add the fixture (the FR179 (5) way) and case it, or list it in excluded.md with a reason. Carried-over copies get "same decision as <9hursh fixture id> (the job file was carried into this resumed run)". The four new splits get "unlabelled: the run has no diagnosis.md" (those runs have none), unless the fixtures are added. Then re-run the collectors and update the counts in Evidence.

Severity:
OPTIONAL

Problem:
The c0sinu case (red-slip-c0sinu-server-install-blamed) gives checkRedStage a server_files list that the saved call never passed. So it only checks that the gate honours serverFiles. It would still pass if jobs.ts stopped adding the install's manifest files (server/src/jobs/jobs.ts:3749, :3787). The case's input.note and the milestone Follow-ups already say this.

Evidence:
server/fixtures/gate-corpus/collect.ts (the c0sinu hand case); the redChangedFiles adapter in server/src/jobs/gateCorpus.test.ts.

Why it matters:
The c0sinu slip was in what jobs.ts passed to the gate, not in the gate itself. This case cannot catch that slip coming back.

Suggested correction:
Nothing is needed in this milestone, because AC4 rules out a server extraction. Keep the Follow-up. Add a regression case once the manifestFiles building is a pure function (for example in FR222's red-stage module).
