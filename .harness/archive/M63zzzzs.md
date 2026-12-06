## M63zzzzs — The feature plan is turned down when a job's request names a file in the harness's own folders (features/, node_modules/, .git/; for Python features/, .venv/, .git/), so a job that could never be checked is re-planned before checks are asked for, and the call-the-function check may take an empty input

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzs.md — RECORDED; component C16; 5 of 41 files attributed (all 5 committed files; 36 uncommitted or untracked unmapped), 0 edges; claim mismatches NONE

### Acceptance Criteria

- [x] **M63zzzzs-AC1**: Run 2026-11-12T11-29-24-017Z-g48dmq's job list (from the run folder's feature.json job_list, committed as a fixture) through validateFeaturePlan is turned down with a reason naming job 2, "features/word-count.feature", "features/" and a place outside it; with jobs 2 and 3 removed the same plan is accepted unchanged (AC214, FR215 (1)).
- [x] **M63zzzzs-AC2**: Requests naming features/steps/x.steps.ts, ./features/a.feature, `features/` in backticks, node_modules/x/index.js or .git/config are turned down for a TypeScript feature; for a Python feature .venv/lib/x.py and features/a.feature are turned down and node_modules/x is not; a request that only says "features" (no "/") or names src/features/list.ts is accepted; validateFeatureReplan turns down a new job naming features/ the same way (AC214, FR215 (1)).
- [x] **M63zzzzs-AC3**: The folder lists the plan check uses are the same exported values checkBlank's "path" and "pypath" cases use (one definition in checkMenu.ts, imported by featurePlan.ts); checkBlank's existing path tests pass unchanged (AC214, FR215 (1)).
- [x] **M63zzzzs-AC4**: runFeaturePlan with a scripted model whose first plan reply has a job naming features/word-count.feature and second reply has none accepts the second plan on try 2, records the first refusal with the new reason, and asks for checks only on the accepted plan (AC214, FR215 (1)).
- [x] **M63zzzzs-AC5**: The TypeScript menu step 'When I call the function "wordCount" in "src/wordCount.ts" with ""' and 'with "   "' fit the menu (checkMenuProposal accepts them) and, run against a small project, call the function with that exact input and record its result; the `text` blank still refuses an empty value elsewhere; or, if this would change an existing expect line, (2) is dropped and the reason recorded in follow_ups (AC214, FR215 (2), (4)).
- [x] **M63zzzzs-AC6**: git diff of existing test files from Baseline changes no expect line; prompts and schemas unchanged apart from (2)'s menu wording if any; the plan replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json (before/after score line in Evidence); server typecheck and the focused test groups pass with counts recorded (AC214, FR215 (3), (4)).

### Baseline

30778512186afcebbd00797fa8fbbfd01487512b on m63zzzzs-plan-harness-folders

### Evidence

- T1 — TS/PY harness folder lists exported from checkMenu.ts, harnessFolderPaths helper, validateFeaturePlan/validateFeatureReplan turn-down with language; tests src/jobs/featurePlanHarnessFolders.test.ts; g48dmq job-list fixture: Mid (ORDINARY_IMPLEMENTATION); Mid sonnet attempt 3 PASS (verifier: group 1 114/0, http 27/0, replays 20/0 with score lines identical to baseline, typecheck 0; no tracked test file changed); commit 0289c235; .harness/evidence/M63zzzzs-T1-verifier.log
- T2 — TypeScript call-the-function menu entry third blank text -> value; tests src/jobs/checkMenuCallEmpty.test.ts: Mid (ORDINARY_IMPLEMENTATION); Mid sonnet attempt 3 INTERRUPTED (cut off by the runtime after the one-line checkMenu.ts change, no test written; not a failed rung); Mid sonnet attempt 3 (fresh invocation, built on the interrupted change) PASS (verifier: group 1 111/0, http 27/0, replays 20/0 score lines unchanged, typecheck 0; no tracked test file changed); commit a587925c; .harness/evidence/M63zzzzs-T2-verifier.log
- M63zzzzs-AC1: T1 (0289c235): src/jobs/featurePlanHarnessFolders.test.ts 'AC1: the diagnosed run's job list' — 'is turned down naming job 2, the path, the folder and a place outside it' and 'is accepted unchanged with jobs 2 and 3 removed' on committed fixture server/fixtures/feature-plans/2026-11-12T11-29-24-017Z-g48dmq__a3e897fe__job-list.json (verifier: fixture title/jobs equal to the run's feature.json job_list); passing — .harness/evidence/M63zzzzs-T1-verifier.log
- M63zzzzs-AC2: T1 (0289c235): src/jobs/featurePlanHarnessFolders.test.ts 'AC2: which requests are turned down' — TypeScript turns down features/steps/x.steps.ts, ./features/a.feature, `features/`, node_modules/x/index.js, .git/config; 'Python turns down .venv and features, not node_modules'; 'TypeScript does not turn down .venv'; 'accepts 'features' without a slash and src/features/list.ts'; 'validateFeatureReplan turns down a new job naming features/'; passing — .harness/evidence/M63zzzzs-T1-verifier.log
- M63zzzzs-AC3: T1 (0289c235): TS_HARNESS_FOLDERS / PY_HARNESS_FOLDERS exported once from server/src/jobs/checkMenu.ts, used by checkBlank path/pypath and imported by featurePlan.ts; test 'AC3: the plan check uses the same lists as checkBlank'; checkBlank messages unchanged and existing checkMenuBlanks/checkMenu tests pass (group 114/0) — .harness/evidence/M63zzzzs-T1-verifier.log
- M63zzzzs-AC4: T1 (0289c235): src/jobs/featurePlanHarnessFolders.test.ts 'AC4: runFeaturePlan re-plans through the plan retry' — 'accepts the second plan on try 2, records the refusal, and asks for checks once'; passing — .harness/evidence/M63zzzzs-T1-verifier.log
- M63zzzzs-AC5: T2 (a587925c): server/src/jobs/checkMenu.ts:202 blanks third entry 'text' -> 'value'; step definition server/check-menu/typescript/ken-menu.steps.ts unchanged (passes text as written); new src/jobs/checkMenuCallEmpty.test.ts: checkMenuProposal accepts with "" and with "   "; the step runs via cucumber-js in a temp project with src/wordCount.ts, result "0" passes and "1" fails for both inputs; checkBlank('text','') and ('text','   ') still refused; red shown by worker (2 of 5 failed with 'text'), verifier group 111/0 — .harness/evidence/M63zzzzs-T2-verifier.log
- M63zzzzs-AC6: git diff of tracked *.test.ts from baseline empty (T1 verifier check (d); T2 verifier: git diff 0289c235 -- '*.test.ts' empty); no made-up model answers edited; menu block shown to the model prints only 'takes N values' (checkMenuBlock ~657-665), so no prompt/schema wording change. Replay BEFORE (T1 verifier on baseline 30778512 copy) and AFTER T1 and T2 identical: plan 'accepted 40 of 168, 123 context incomplete'; red 'red tests: good accepted 35 of 39, fake turned down 5 of 5, unlabelled accepted 43 of 70, 5 context incomplete'. T2 verifier: group 1 111/0, http 27/0, replays 20/0, typecheck exit 0; T1 verifier: 114/0, 27/0, 20/0, typecheck 0 — .harness/evidence/M63zzzzs-T1-verifier.log, .harness/evidence/M63zzzzs-T2-verifier.log

### Validation

- `cd server && bun test src/jobs/featurePlanHarnessFolders.test.ts src/jobs/checkMenuCallEmpty.test.ts`
- `cd server && bun test src/jobs/featurePlan.test.ts src/jobs/featurePlanMenu.test.ts src/jobs/featurePlanMovedSteps.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuBlanks.test.ts src/jobs/checkMenuJsonFunction.test.ts src/jobs/checkMenuProposal.test.ts src/jobs/checkMenuPython.test.ts`
- `cd server && bun test src/http/featureChecksFixUp.test.ts src/http/featureChecksFixUpPause.test.ts src/http/featureChecksMenu.test.ts src/http/featureChecksPutInMenu.test.ts src/http/featureJobs.test.ts`
- `cd server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1 (WHOLE_MILESTONE, 30778512..0d1a07d0): PASS — tier Mid, model sonnet (MID_ROUTED_TASK_IN_DIFF); AC1-AC6 PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran focused 21/0, jobs 104/0, http 27/0, replays 20/0, typecheck 0; existing test assertions unchanged — .harness/evidence/M63zzzzs-review.log

### Review Cycles

0

### Follow-ups

- Planned 2026-11-12 from fix loop round 10 (FR137 steps 3 and 4), run 2026-11-12T11-29-24-017Z-g48dmq, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 6 criteria; signals none; one outcome (a plan the checks step can never satisfy is refused at the plan step).
- Existing tests' assertions unchanged: checked at planning that no existing test feeds a job request naming features/, node_modules/, .git/ or .venv/ to validateFeaturePlan or the feature routes, and that no existing test asserts the call-the-function entry's blanks or refuses its empty input. Made-up model answers may be edited with assertions unchanged (owner's standing class-level OK), each listed in Evidence; any existing expect line changing is a stop for the owner.
- Interpretation (recorded): diagnosis steps 1 and 2 taken. The folder list follows the feature's language as featureMenuOf does. New tests go in a new file (e.g. src/jobs/featurePlanHarnessFolders.test.ts), added to the validation commands when written. No job ran in this run, so it has no red-test or plan-reply fixtures; its feature.json job_list is the fixture for AC1 (e.g. server/fixtures/feature-plans/2026-11-12T11-29-24-017Z-g48dmq__a3e897fe__job-list.json, committed by T1). Round log entry is Run 66 (labelled round 9 there); this fix is fix loop round 10 as the step names it.
- Secondary (diagnosis note, not in scope): the questions stage asked how many Cucumber scenarios to write, reading "with tests" as Cucumber files; with (1) the plan is refused and re-planned, so no question-stage change is planned.
