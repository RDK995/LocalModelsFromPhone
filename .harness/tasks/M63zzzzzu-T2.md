TASK M63zzzzzu-T2   (tier: Cheap, model haiku, reason BOUNDED_LOW_RISK - one stated early-pause rule in one function with exact reason text and stated test cases)

Read first: .harness/tasks/_M63zzzzzu-rules.txt (session rules, test groups). T1/T1b are committed (816b9307) and changed other parts of featurePlan.ts; do not touch those parts.

Goal:
FR237 (3) and the fix-up half of (4): in runFeatureChecksFixUp (server/src/jobs/featurePlan.ts ~674), with the check menu ON, after a TURNED-DOWN try, when some job still missing had at least one check written for it in that try's answer and EVERY check written for that job has at least one menu step arg that checkBlank turns down with the harness-folder reason, the fix-up pauses at once instead of using all three tries. Built red -> green -> refactor.

Relevant Requirements:
FR237 (3), (4), AC236 in .harness/requirements.md (grep -n 'FR237' / 'AC236'). Milestone M63zzzzzu AC2 in .harness/milestones.md (grep -n '^## M63zzzzzu').

Exact behaviour:
1. Where: the not-ok branch of the attempt loop (the one that calls keepValidChecks, ~742-784), after the try's record (recordTurnedDown + the store.update of checks_proposals / checks_fixup / job_list) has been written as today, so the try is recorded exactly as now. Only when `menu` is defined (featureMenuOf returned a menu). Without a menu: unchanged.
2. Test per job j in the try's `missing` list (jobs asked and still without a kept check): take the scenarios in the parsed answer assigned to job j (use the same job assignment the answer format uses - read validateFeatureChecks / keepValidChecks to see how scenarios map to jobs). Job j triggers when it has >= 1 such scenario and every one of them has at least one step (given/when/then) whose phrase is a menu entry and one of whose args, checked with checkBlank(blankType, arg, commands) for that entry's blank, returns a reason starting with "is in a folder checks may not look at" (checkMenu.ts ~519 and ~565). Use the same commands object the menu validation uses. Only menu step args count: a scenario's new_step (library/new step definition) file path is NEVER looked at (tests in featureChecksRoom/featureTurnedDown/stepQuoting/provableCheckRule use new_step paths under features/steps/ and must behave as today). A scenario with no such arg means the job does not trigger.
3. When some job triggers (first in ascending order is named): call pause(reason, FIXUP_PAUSE) and return. Reason, exactly:
   The checks fix-up (feature checks for job <N>) stopped after try <attempt>: every check written for job <N> looks in the harness's own folders (<folder>), so this job cannot be checked.
   where <folder> is the language's checks folder with a trailing slash, from TS_HARNESS_FOLDERS / PY_HARNESS_FOLDERS (the "features" entry), i.e. `features/`.
4. Every other turn-down keeps today's three tries and today's final pause text. The ok branch (already-passes path) is unchanged.
5. New test server/src/http/featureChecksFixUpHarnessFolder.test.ts (model on server/src/http/featureChecksFixUpPause.test.ts and featureChecksFixUp.test.ts; read only; use the check menu ON setup the existing menu fix-up/feature tests use - grep for checkMenu in src/http/feature*.test.ts). Cases:
   (a) a feature in the fix-up with job 3 missing (e.g. run ij4d9t's shape: 3 jobs or more, job 3 "Define E2E test scenario"); the first fix-up try's answer writes only checks for job 3 using `the file {string} exists` and/or `the file {string} contains {string}` (use the real TypeScript menu phrases) on "features/screen.feature": exactly ONE chat call is made, the feature is paused with pause_step "checks_fixup", and the pause reason equals the exact text above with N=3, attempt 1, folder features/.
   (b) a try whose job-3 checks are turned down for another reason (e.g. a non-harness bad path or an unknown phrase) -> three chat calls and today's final pause text (assert with the same expectation style as featureChecksFixUpPause.test.ts; do not edit that file).
   (c) mixed: one job-3 check on features/screen.feature and another job-3 check that is turned down for a different reason (or is fine but the answer is turned down overall) -> does not pause early after try 1 (more than one chat call).
   (d) a check whose only features/ reference is a new_step file path under features/steps/ (if the menu-on answer format allows new_step; otherwise state why the case does not apply) -> no early pause.
   Show (a) failing before the change; save red output to .harness/evidence/M63zzzzzu-T2-red.log.

Relevant Files:
- server/src/jobs/featurePlan.ts (runFeatureChecksFixUp ~674, FIXUP_PAUSE ~666, validateFeatureChecks, keepValidChecks)
- server/src/jobs/checkMenu.ts (checkBlank ~511, MenuEntry blanks, TS_HARNESS_FOLDERS / PY_HARNESS_FOLDERS ~490; read only)
- server/src/http/featureChecksFixUpPause.test.ts, featureChecksFixUp.test.ts, featureChecksFixUpProgress.test.ts (patterns; read only)

Files Allowed To Change:
- server/src/jobs/featurePlan.ts
- server/src/http/featureChecksFixUpHarnessFolder.test.ts (new)
- .harness/evidence/M63zzzzzu-T2-red.log, .harness/evidence/M63zzzzzu-T2-worker.log (evidence)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Existing test files are not edited. All session rules apply.
- No prompt, schema, checkBlank or existing pause/reason text changed. If a helper is needed (e.g. "which args of this scenario checkBlank refuses"), add it in featurePlan.ts, or export an existing internal helper from checkMenu.ts only if one exists - otherwise do not edit checkMenu.ts.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/featurePlan.test.ts src/http/featureReplan.test.ts src/http/featureChecksFixUp.test.ts src/http/featureChecksFixUpPause.test.ts src/http/featureChecksFixUpProgress.test.ts src/http/featureTurnedDown.test.ts src/http/featureChecksFixUpHarnessFolder.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/featurePlanChecks.test.ts src/http/featureChecksRoom.test.ts src/http/featureJobListSaved.test.ts src/http/featureReplanChecks.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/featurePlanHarnessOwnWork.test.ts src/jobs/featurePlanHarnessFolders.test.ts src/jobs/featurePlanTestsOnly.test.ts src/jobs/featurePlan.test.ts src/jobs/featureReplan.test.ts src/jobs/featureChecksFixUp.test.ts src/jobs/gateCorpus.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines)
- Test result
- Red evidence
- Setup-only edits to existing tests (should be none)
- Interpretations made
- Unresolved issues
