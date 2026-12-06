TASK M63zzzzx-T2 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: new gate inside the existing plan checks loop and fix-up, behind an optional dep; design fixed below)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzx-rules.txt first and follow it exactly.

Goal:
FR220 (2): with feature checks on, after code accepts a checks answer in the FIRST plan's checks call (not the re-plan) or its checks fix-up, and before the feature goes to `waiting_for_plan_approval`, the planned checks are run once on the project's current commit (the commit the feature branch will start from). The run is stored on the feature as `base_check_run` (after_job 0; the field already exists on Feature in server/src/jobs/featureStore.ts and shared/api.ts, added by T1; never added to `check_runs`). Any planned check whose result there is "pass" turns the answer down through the existing turn-down and retry path, reason naming the check: exactly `the check "<name>" already passes before any work, so it cannot show a job's work was done` (several passing checks: those phrases joined with "; "). A run that cannot be made gives no "pass" (runFeatureChecks never throws and marks every check "fail" on checkout/install failure; if the dep itself throws, treat it as no run: nothing turned down, no base stored). Feature checks off (dep absent): nothing runs, nothing changes.

Design (follow it):
1. New optional dep on FeatureQuestionDeps (server/src/jobs/featureQuestions.ts:151): `runBaseChecks?: (feature: Feature, plan: FeaturePlan) => Promise<FeatureCheckRun>` with a doc comment citing FR220 (2).
2. Wire it in server/src/http/featureRoutes.ts only when `options.featureChecks && projects` (same condition as `runChecks` ~120): read the project entry like runChecks does, and call runFeatureChecks({ folder, branch: <the ref the feature branch will be started from>, language, commands, plan, afterJob: 0 }). Find in the code how/where the feature branch is created at plan approval (its start point) and use that same ref (e.g. the project's current branch / HEAD); if runFeatureChecks requires a branch name and withBranchCheckout would disturb the project's working copy, find how it already handles that and reuse it — do not add a checkout that changes the project's checked-out branch. Pass the dep into the planning deps object(s) that runFeaturePlan and runFeatureChecksFixUp receive.
3. In server/src/jobs/featurePlan.ts add one helper, e.g. `async function baseGate(deps, feature, plan): Promise<{ run?: FeatureCheckRun; passing: string[] }>` (no dep → { passing: [] }; dep throws → { passing: [] }). Call it ONLY on the first-plan paths (rp undefined) right before each store.update that sets state "waiting_for_plan_approval" with a new `plan`:
   a. runFeaturePlan checks loop, the `reply.ok` path with saved.length === 0 (~826-829), and `finish()` when !rp (~801) (used for saved.length>0 accept and the all-saved-after-turn-down case);
   b. runFeaturePlan after the loop, the `missing.length === 0` path (~830-833);
   c. runFeatureChecksFixUp's two accept paths (~652 and ~668).
   Re-check `stillPlanning()` after the await; a late result is discarded like a late reply.
   If `passing` is empty: store `base_check_run: run` (when run exists) in the same update as the move to waiting_for_plan_approval.
   If `passing` is non-empty: do NOT move on. Mark this attempt's checks_proposals entry `accepted: false` with `detail: reason`; remove the passing checks (by scenario name) from the saved checks (`job_list.checks` in the checks loop; `kept` in the fix-up) so their jobs are asked again; call recordTurnedDown(store, id, { step: "checks" (or "fixup"), attempt, answer: content, thinking: thought.text(), reason }); set the loop's turn-down detail (checksDetail / detail) to reason so the next attempt's existing "The last answer was turned down: <reason>." line carries it; continue to the next attempt. After 3 attempts the existing paths run unchanged (checks loop → fix-up for the jobs still missing; fix-up → pause as today). For path (b) (after the loop): when passing is non-empty, drop those checks from `kept` and go to the existing checks_fixup branch with the recomputed `missing` (recordTurnedDown is not needed there since no new answer was given).
   No prompt text, instruction, schema or validator changes.
4. The re-plan checks call (rp defined) is unchanged.

Relevant Requirements:
- .harness/requirements.md FR220 at line 4499 (read (2), (3), (4)); AC219 lines 6326-6331.
- Milestone criterion M63zzzzx-AC2 in .harness/milestones.md section `## M63zzzzx`.

Acceptance Criteria (new HTTP test server/src/http/featurePlanEmptyCheck.test.ts, written FIRST and seen failing; model the setup on an existing featureChecks:true HTTP test such as server/src/http/featureChecksRewritten.test.ts or featureRecord.test.ts — real temp git project with a package.json, scripted model replies):
- With featureChecks on, the first plan's checks answer whose only check uses kit steps only (Given the project folder has a package.json / When I run the project command "<a command that succeeds on the project's commit>" / Then the command succeeded) is turned down: a recorded turn-down (step "checks") whose reason names the check and says it already passes before any work (assert the exact reason string).
- The next answer (a check with a new Then step, so not yet runnable on the base commit) is accepted: feature reaches waiting_for_plan_approval, `base_check_run` stored with after_job 0 and that check's result not "pass", and `check_runs` empty/absent.
- With featureChecks off, the same first answer is accepted with no base_check_run.
- Optional: an accepted fix-up path also stores base_check_run (only if cheap to set up).

Relevant Files:
- server/src/jobs/featurePlan.ts (runFeaturePlan ~692-840, runFeatureChecksFixUp ~602-680)
- server/src/jobs/featureQuestions.ts:151 (FeatureQuestionDeps)
- server/src/jobs/featureChecks.ts (runFeatureChecks; read, change only if strictly needed)
- server/src/http/featureRoutes.ts ~95-140 (deps wiring, runChecks)
- server/src/jobs/featureStore.ts (recordTurnedDown, Feature.base_check_run)
- existing tests with featureChecks: true: featureChecksRewritten, impossibleChecksRemovedRoutes, featureRecord, featureJobProvesChecks, featureCheckReviewSendBack, impossibleChecksRemoved (all under server/src/http/) — they must still pass with assertions unchanged.

Files Allowed To Change:
- server/src/jobs/featurePlan.ts
- server/src/jobs/featureQuestions.ts
- server/src/http/featureRoutes.ts
- server/src/jobs/featureChecks.ts (only if strictly needed; explain)
- server/src/http/featurePlanEmptyCheck.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. No prompt/schema/validator change. No existing test file edits at all; if an existing test breaks, stop and return BLOCKED with file:line and the received value.

Tests (from /Users/ryankenny/Projects/CodingHarnessv2/server, each call foreground with a timeout under 115s — the shell backgrounds longer calls, so split into one or two files per call if needed):
- bun test src/http/featurePlanEmptyCheck.test.ts
- bun test src/http/featureChecksRewritten.test.ts src/http/impossibleChecksRemovedRoutes.test.ts
- bun test src/http/featureRecord.test.ts src/http/featureJobProvesChecks.test.ts
- bun test src/http/featureCheckReviewSendBack.test.ts src/http/impossibleChecksRemoved.test.ts
- bun test src/jobs/alreadyDoneNeedsRed.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
- bun run typecheck

Return:
- Summary (including which ref the base run checks out and why)
- Files changed
- Tests run (with pass/fail counts per call)
- Test result (PASS/FAIL/BLOCKED)
- Unresolved issues
