TASK M63zzzzzu-T1   (tier: Mid, model sonnet, reason ORDINARY_IMPLEMENTATION - list-rewrite logic (builds_on re-pointing through dropped jobs, renumbering) in two validators plus a runFeaturePlan integration test with a faked model)

Read first: .harness/tasks/_M63zzzzzu-rules.txt (session rules, test groups).

Goal:
FR237 (1), (2) and the plan half of (4): a job whose title or request asks, in words, for the harness's own work (cucumber/gherkin scenarios, feature files, step definitions) is DROPPED from the feature plan in code, not refused; what built on it is re-pointed; the list is renumbered; runFeaturePlan records the drop under turned_down and goes on at once. Built red -> green -> refactor.

Relevant Requirements:
FR237 (1), (2), (4) and AC236 in .harness/requirements.md (grep -n 'FR237' / 'AC236'). Milestone M63zzzzzu AC1 in .harness/milestones.md (grep -n '^## M63zzzzzu'); its Outcome paragraph has the full design and is authoritative.

Exact behaviour:
1. Detector. Export from server/src/jobs/featurePlan.ts a single function, e.g. `harnessOwnWorkReason(job: { title: string; request: string }, language?: string): string | undefined`. It matches title OR request, case-insensitively, against any of:
   /\b(cucumber|gherkin)\b/i, /\bfeature files?\b/i, /\bstep definitions?\b/i, /\.feature\b/i
   Returns undefined when nothing matches. The reason names the language's own checks folder taken from the same folder lists FR215 uses (TS_HARNESS_FOLDERS / PY_HARNESS_FOLDERS in server/src/jobs/checkMenu.ts ~490; the checks folder is the "features/" entry - export the lists from checkMenu.ts if they are not exported, without changing their values). Language defaulting must match what harnessFolderRefusal does today for an undefined language.
   Reason text per dropped job (used in the dropped list and turned_down entries), exactly:
     job <N> ("<title>") was dropped: the harness writes the feature checks and their step definitions itself, in <folder>
   where <N> is the job's number as first written (1-based in the reply) and <folder> e.g. `features/`.
2. Order. FR215's harnessFolderRefusal (featurePlan.ts ~120) runs FIRST and is unchanged: a job naming a harness-folder path (e.g. features/x.feature) is still refused with today's reason. Only when it passes are jobs looked at by words. FR216's testsOnlyRefusal runs on the SHORTENED list (after the drop).
3. validateFeaturePlan (featurePlan.ts ~172): remove matching jobs; every builds_on that named a removed job names that job's own builds_on instead (followed transitively through removed jobs, duplicates removed, ascending), then renumber to the kept jobs' new numbers. The ok reply gains an OPTIONAL field `dropped: Array<{ job: number; title: string; reason: string }>` present ONLY when something was dropped (replies with nothing dropped must be deep-equal to today's). If every job matches, return the refusal (ok:false) with a detail naming the reason(s) (so the plan call is asked again as today). Too-big replies unchanged.
4. validateFeatureReplan (featurePlan.ts ~330, fromIndex): only NEW jobs (numbers >= first new job, per the function's existing numbering convention) are looked at; kept jobs (numbers below) are never dropped and keep their numbers. Same re-pointing/renumbering among new jobs; same optional `dropped`. If every new job matches, refuse with the reason.
5. runFeaturePlan (featurePlan.ts ~752; plan branch ~1010-1023, re-plan branch ~986-1003): for each ok answer that has `dropped`, call recordTurnedDown(store, id, { step: "plan" | "re_plan", attempt, answer: content, thinking: thought.text(), reason }) ONCE per answer, reason = the dropped reasons joined with "; ". Then go on with the shortened list at once (no extra plan call). Update the FeaturePlanReply / replan return types as needed. Do not change any other caller behaviour.
6. Fixture: create server/fixtures/feature-plans/2026-11-15T11-47-58-707Z-ij4d9t__0ee0b5f8__job-list.json as `{ "too_big": false, "title": <job_list.title>, "jobs": <job_list.jobs> }` copied verbatim from .harness/evidence/e2e/2026-11-15T11-47-58-707Z-ij4d9t/feature.json (`job_list`), same shape and 2-space formatting as the existing 2026-11-12T11-29-24-017Z-g48dmq__a3e897fe__job-list.json. Check how gateCorpus / planReplay tests load server/fixtures/feature-plans/ - if a test globs that folder and would now treat this file as a must-be-rejected case, report it and propose; do NOT change any existing test's assertions (BLOCKED instead).
7. New test server/src/jobs/featurePlanHarnessOwnWork.test.ts (model on server/src/jobs/featurePlanHarnessFolders.test.ts and featurePlanTestsOnly.test.ts; read only). Cases:
   (a) validateFeaturePlan on the fixture (language "typescript"): ok, jobs = jobs 1 and 2 with builds_on [] and [1]; dropped = [{job:3,title:"Define E2E test scenario",reason:...},{job:4,title:"Implement E2E test steps",reason:...}] with the exact reason text; reason mentions features/.
   (b) a job "Add unit tests" style job whose request asks for "src/App.test.ts" (and no detector words) is kept (it may still meet FR216's tests-only rule only if it is the only job - build the plan so it is not the only job, so the case shows the detector does not drop it).
   (c) re-pointing through a chain: jobs A, B(drop, builds_on [A]), C(drop, builds_on [B]), D(builds_on [C, A]) -> D builds_on [1] after renumber; no duplicates.
   (d) a plan whose every job matches -> ok:false, detail contains the reason.
   (e) validateFeatureReplan: kept jobs below fromIndex keep their numbers even if their titles contain the words (if kept jobs are part of the value) / only matching new jobs are dropped; renumbering of new jobs correct; dropped list present; every-new-job-matches -> refused.
   (f) FR215 path case: a job requesting "Create features/x.feature" still gets ok:false with today's FR215 detail (compare to harnessFolderRefusal's output / the same expectation featurePlanHarnessFolders.test.ts uses).
   (g) Python language: reason names the Python menu's checks folder.
   (h) runFeaturePlan with this run's plan reply (the fixture as the plan model answer) through the existing faked-model test harness used by the http feature plan tests (see server/src/http/featurePlan.test.ts / featureTurnedDown.test.ts for how a feature is planned with a fake chat): exactly one turned_down entry with step "plan" whose reason contains `job 3 ("Define E2E test scenario") was dropped`, no second plan call, and the checks call is asked for 2 jobs (inspect the checks prompt or the schema/jobsAsked the fake receives). Put (h) in this file if it can be driven from src/jobs; otherwise put it in a new src/http/featurePlanHarnessOwnWork.test.ts and list it in your return.
   Show (a), (c), (d), (h) failing before the change (red evidence: save the red run's output to .harness/evidence/M63zzzzzu-T1-red.log).

Relevant Files:
- server/src/jobs/featurePlan.ts (harnessFolderRefusal ~120, isTestsOnlyJob/testsOnlyRefusal ~136-163, validateFeaturePlan ~172, validateFeatureReplan ~330, runFeaturePlan ~752, plan/re-plan branches ~986-1023)
- server/src/jobs/checkMenu.ts (TS_HARNESS_FOLDERS, PY_HARNESS_FOLDERS ~490; harnessFolderPaths ~497) - export only, no value changes
- server/src/jobs/featureStore.ts (FeaturePlanJob, recordTurnedDown; read; a type addition there only if needed)
- tests to read as patterns: src/jobs/featurePlanHarnessFolders.test.ts, src/jobs/featurePlanTestsOnly.test.ts, src/http/featurePlan.test.ts, src/http/featureTurnedDown.test.ts

Files Allowed To Change:
- server/src/jobs/featurePlan.ts
- server/src/jobs/checkMenu.ts (export of the two folder lists only)
- server/src/jobs/featureStore.ts (type addition only, if needed)
- server/src/jobs/featurePlanHarnessOwnWork.test.ts (new)
- server/src/http/featurePlanHarnessOwnWork.test.ts (new, only if case (h) needs it)
- server/fixtures/feature-plans/2026-11-15T11-47-58-707Z-ij4d9t__0ee0b5f8__job-list.json (new)
- .harness/evidence/M63zzzzzu-T1-red.log, .harness/evidence/M63zzzzzu-T1-worker.log (evidence)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Existing test files are not edited. All session rules apply.
- No prompt, schema or existing refusal/reason text changed. FR215's refusal and reason unchanged; FR216 unchanged except that it sees the shortened list.
- Do not touch runFeatureChecksFixUp (another task, T2, changes it after you).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/featurePlanHarnessOwnWork.test.ts src/jobs/featurePlanHarnessFolders.test.ts src/jobs/featurePlanTestsOnly.test.ts src/jobs/featurePlan.test.ts src/jobs/featureReplan.test.ts src/jobs/featureChecksFixUp.test.ts src/jobs/gateCorpus.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/featurePlan.test.ts src/http/featureReplan.test.ts src/http/featureChecksFixUp.test.ts src/http/featureChecksFixUpPause.test.ts src/http/featureChecksFixUpProgress.test.ts src/http/featureTurnedDown.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/featurePlanChecks.test.ts src/http/featureChecksRoom.test.ts src/http/featureJobListSaved.test.ts src/http/featureReplanChecks.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck
(add src/http/featurePlanHarnessOwnWork.test.ts to the second group if you created it)

Return:
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines: N pass / N fail / files)
- Test result
- Red evidence
- Setup-only edits to existing tests (should be none)
- Interpretations made
- Unresolved issues
