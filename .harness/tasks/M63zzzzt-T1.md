TASK M63zzzzt-T1 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: new pure tests-only check plus plan-check wiring beside the existing harnessFolderRefusal; small blast radius, clear test oracle)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzt-rules.txt first and follow it exactly.

Goal:
validateFeaturePlan and validateFeatureReplan turn a feature plan down when a job is tests-only AND its builds_on names an earlier job that is not itself tests-only, with the reason
`job N only adds tests for job M's work; every job writes its own tests first, so fold these test cases into job M's request`
(N = the tests-only job's number, M = the FIRST entry of its builds_on), through the existing plan retry (MAX_FEATURE_PLAN_ATTEMPTS unchanged). This is FR216 part (1) only. Part (2) (the red-gate "already done" safety net in jobs.ts/featureJobs.ts) is a separate task T2 being done by another worker; do NOT touch it.

Relevant Requirements (read in full):
- FR216 in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 4355-4395; AC215 lines 6155-6162.
- Milestone: /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md section "## M63zzzzt" (lines 3824-3871): Outcome, Acceptance Criteria, Follow-ups.
- Diagnosis: /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-12T12-36-19-678Z-572c8x/diagnosis.md (layer 1).

Definition of tests-only (from FR216 (1)):
A job is tests-only when (a) its title (trimmed) starts with a test-writing phrase, case-insensitive: "add/write/create [the/a/unit/some/more] test(s)", "add/write/create [a/the] test file", "tests for", "test the"; AND (b) every file path named in its title and request is a test file: `*.test.*`, `*.spec.*`, `test_*.py`, `*_test.py`, or under a `test/` or `tests/` folder. A request naming no path counts as all-test-files. A title naming something else to build alongside tests ("Add word count with tests", "Add a word count summary with tests") is NOT tests-only (it does not start with a test-writing phrase). Paths may appear in backticks or quotes (e.g. "`src/word-count.test.ts`").
Refusal: a tests-only job with non-empty builds_on whose first builds_on entry (also check: ANY entry? — FR says "its builds_on names an earlier job that is not itself tests-only"; refuse when any builds_on entry names a non-tests-only job, and the reason names M = the first builds_on entry) is not tests-only. Tests-only with empty builds_on: accepted. For validateFeatureReplan, numbering follows its existing fromIndex convention (see harnessFolderRefusal(jobs, fromIndex, ...) at featurePlan.ts:318); a new job may build on a kept job (an index < fromIndex) — a kept job's tests-only-ness is unknown from the replan input unless the function receives it; treat a kept job (index < fromIndex) as not tests-only (it is the earlier job's work being tested), and record this choice in your return. Keep the check after the existing checks (beside the harnessFolderRefusal call), so every other refusal is unchanged and ordering of existing refusals is preserved.

Acceptance Criteria (M63zzzzt-AC1..AC3, plus your share of AC6):
- AC1: Run 2026-11-12T12-36-19-678Z-572c8x's job list (from /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-12T12-36-19-678Z-572c8x/feature.json key `job_list` — that folder is NOT tracked by git, so copy the exact jobs into a committed fixture server/fixtures/feature-plans/2026-11-12T12-36-19-678Z-572c8x__9b33a055__job-list.json, same shape as the existing fixture in that folder: {too_big:false,title,jobs}) through validateFeaturePlan is turned down with a reason naming job 2 and job 1 and saying to fold the test cases into job 1's request; the same list with job 2's builds_on emptied is accepted, and with job 2 retitled "Add a word count summary with tests" is accepted.
- AC2: titles "Add tests for X", "Write unit tests for X", "Create a test file for X", "Tests for X" with requests naming only test files (src/a.test.ts, tests/test_a.py, a_test.py) or no path are tests-only; a title naming another thing to build, or a request also naming a non-test file such as src/a.ts, is not; validateFeatureReplan turns down a new tests-only job building on a kept job (fromIndex > 1) the same way, naming the right job numbers. Export the pure test (e.g. `isTestsOnlyJob(job)`) so it can be unit-tested.
- AC3: runFeaturePlan with a scripted model whose first plan reply has a tests-only job 2 building on job 1 and whose second reply has none accepts the second plan on try 2, records the first refusal with the new reason, and asks for checks only on the accepted plan. Copy the scripted-model/deps pattern from server/src/jobs/featurePlanHarnessFolders.test.ts (its AC4 test does exactly this for the harness-folder refusal).
- AC6 (your share): no changed or removed expect line in any existing test file; no prompt or schema change; plan replay keeps every accepted id and red replay gets none wrong outside known-wrong.json (report the score/summary lines the replay tests print); typecheck passes.

Relevant Files:
- server/src/jobs/featurePlan.ts (harnessFolderRefusal 120-133; validateFeaturePlan 141, call at 169; validateFeatureReplan 297, call at 318; runFeaturePlan 658; MAX_FEATURE_PLAN_ATTEMPTS 20)
- server/src/jobs/featurePlanHarnessFolders.test.ts (pattern to copy; do not change its assertions)
- server/fixtures/feature-plans/2026-11-12T11-29-24-017Z-g48dmq__a3e897fe__job-list.json (fixture shape)
- Known at planning: featurePlanHarnessFolders.test.ts AC4's second plan ("Add src/wordCount.test.ts", titles "Job 1"/"Job 2") has empty builds_on and non-test-phrase titles, so it must still be accepted. Check the plan replay (server/src/jobs/planReplay.test.ts and server/fixtures/plan-replies/) still accepts every id it accepted before — run it BEFORE your change too and report both lines. If a recorded real plan reply in the replay is now refused and the replay's expectations say accepted, STOP and return BLOCKED with the fixture id and title (do not edit replay expectations).

Files Allowed To Change:
- server/src/jobs/featurePlan.ts
- server/src/jobs/featurePlanTestsOnly.test.ts (new)
- server/fixtures/feature-plans/2026-11-12T12-36-19-678Z-572c8x__9b33a055__job-list.json (new)

Constraints:
- Follow existing repository patterns. No new dependencies. Do not weaken tests. Do not change unrelated behaviour.
- Existing tests' assertions unchanged. If an existing test fails because its made-up plan reply has a tests-only follow-on job, you may edit that made-up reply with assertions unchanged (class-level OK) and must list it (file:line); any expect line change is a stop: return BLOCKED naming file:line and received value.
- Unchanged: harness-folder refusal (FR215), every other plan check, the checks call and fix-up, prompts and schemas, MAX_FEATURE_PLAN_ATTEMPTS.
- Red -> Green: write the new tests first and see them fail, then implement.

Tests:
- cd server && bun test src/jobs/featurePlanTestsOnly.test.ts src/jobs/featurePlan.test.ts src/jobs/featurePlanHarnessFolders.test.ts src/jobs/featurePlanMenu.test.ts src/jobs/featurePlanMovedSteps.test.ts src/jobs/featureReplan.test.ts src/jobs/featureChecksFixUp.test.ts
- cd server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts
- cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts)
- Test result
- Replay score/summary lines before and after
- Any edited made-up model answer in an existing test (file:line) — assertions unchanged
- Interpretation choices made
- Unresolved issues
- Terminal status: PASS, FAIL, BLOCKED or CONTINUE (with handoff path .harness/tasks/M63zzzzt-T1-handoff.md)
