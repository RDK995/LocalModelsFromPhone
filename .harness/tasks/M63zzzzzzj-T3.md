TASK (M63zzzzzzj T3, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: one new branch at the ladder's question point reusing T2's repair, route-tested)

Goal:
When a task keeps failing only because an EARLIER job's locked (protected) test has an exact container text check that now also holds text the current job's approved scenarios require (the container-text-widened pattern), and the known repair did not clear it, the ladder does NOT ask the model for a free-form task question. The server asks one fixed question of its own with two options: widen the earlier job's text check (apply the container-text-widened rewrite, commit it, keep the protected hash in step, run the check again) or stop the job.

Relevant Requirements:
.harness/requirements.md FR247 (3) and (4) (lines 5253-5263), AC246 (lines 7210-7216). Milestone .harness/milestones.md "## M63zzzzzzj", ### Outcome "Fix (FR247 (3))", criterion M63zzzzzzj-AC3. Owner decision 2026-11-17 (milestone ### Escalation, "Owner decision"): the widen option uses the same scope as the repair - every exact container textContent check widenContainerText would change in each test (it/test block) holding a failing line.

Already built:
- T1 (00084756): server/src/jobs/redRules.ts widenContainerText(source) -> { source, changes }, testStartLines(source).
- T2 (400b8631): server/src/jobs/knownRepairs.ts KNOWN_REPAIRS entry "container-text-widened" (applies() conditions (i)-(iv), run() rewrite), RepairContext optional fields for protected tests and scenario texts; server/src/jobs/jobs.ts knownRepairsFirst passes them and keeps the protected hash + stored red tests in step for a repaired protected file. Read those diffs: `git show 400b8631 -- server/src/jobs/knownRepairs.ts server/src/jobs/jobs.ts`. REUSE them: do not write a second matcher or a second rewrite; decide "the pattern holds" by the container-text-widened entry's applies() with the same context knownRepairsFirst builds, and do the widen by the same run() + commit + hash bookkeeping (factor a small shared helper out of knownRepairsFirst if needed, behaviour unchanged).

Design:
- server/src/jobs/jobs.ts, the ladder's question point (~3375: `if (!ladder.asked) { ladder.asked = true; const asked = await this.askTaskQuestion(...)`). Before calling askTaskQuestion: if the last failure (result.output) on a file in job.protected_tests matches the container-text-widened pattern (applies() true), ask the fixed question instead: same pending TaskQuestion / job.state "waiting_for_you" / waiting_for "task_question" / "task_question" event / questionWaiters path as askTaskQuestion (factor the shared tail so both use it), with NO model call (no model_calls entry with step "task_question"). Fixed question text and options are new constants (plain words), e.g. question `Task N ("<goal>") fails only because an earlier job's locked check expects the exact text "<expected>", and the item now also shows "<extra>". How should I go on?`, options [WIDEN_EARLIER_CHECK_OPTION = "Widen the earlier job's text check so it allows the new text", STOP_OPTION]. Existing STOP_OPTION / FALLBACK_TASK_OPTIONS / meansStop unchanged.
- Answer widen: apply the rewrite (scope as above), commit it, update the protected hash and stored red tests the way T2's path does, record an event (e.g. kind "container_text_widened_by_owner" or reuse T2's repair event shape), then `continue` the ladder so the check runs again. Answer stop: the existing stop path (stuckWithView), unchanged.
- When the repair cleared the block earlier, nothing here runs (no question at all) - already true since the task passed; keep it so.
- Work out when "the repair cannot clear it" happens in the real code (e.g. the repair was already tried once for this job/task - repairsTried - or the failure reaches the ladder without passing through the off-limits block) and build the route test on such a real path; say in your return which path you used and why.
- No change to any prompt, reply schema, existing menu phrase, the attempt cap, the ladder order before the question, the stand-in, or the off-limits review model's prompt.

Acceptance Criteria (M63zzzzzzj-AC3):
- Route test in a NEW file server/src/http/jobsContainerTextQuestion.test.ts (model it on server/src/http/jobsOffLimitsContainerText.test.ts from T2 and an existing task-question route test, e.g. grep -l task_question server/src/http/*.test.ts; copy helpers, do not edit those files). Use job 2's real locked src/ListScreen.test.tsx from server/fixtures/red-tests/tests/2026-11-17T02-51-15-527Z-b7jxqq__bdd8d3df__t0-a1.json and this run's verbatim failure output (received "Buy milkDelete" / "FirstDelete"), as T2's route test does. Cases:
  (a) pattern holds, repair could not clear it -> when the ladder reaches its question point, the job waits on a task_question whose options are exactly [widen option, STOP_OPTION], its question is the fixed text, and NO model call with step "task_question" was made (the model mock never receives the task-question system prompt).
  (b) answering widen (POST the task-question answer route with that choice index) -> lines 26, 42 and 43 are widened to toContain in the committed file, the protected hash equals the file's sha256, the check runs again and the job goes on (e.g. reaches ready_for_sign_off).
  (c) answering stop -> the job stops the existing way.
  (d) control: a failure that does not match the pattern still gets the model-written question as today (one task_question model call).
- Red first: save the failing output of the new tests (behavioural: model question asked / options differ) to .harness/evidence/M63zzzzzzj-T3-red.log.
- Every existing test in the Tests line passes with no expect line changed.

Relevant Files:
- server/src/jobs/jobs.ts (ladder ~3330-3390, askTaskQuestion ~3955-4020, answerTaskQuestion ~1660, knownRepairsFirst, offLimitsBlock)
- server/src/jobs/knownRepairs.ts (container-text-widened entry)
- server/src/http/jobsOffLimitsContainerText.test.ts (T2 route test, pattern), task-question route tests (pattern)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/knownRepairs.ts (only to export/share what the question path needs; container-text-widened behaviour unchanged)
- server/src/http/jobsContainerTextQuestion.test.ts (new)
- .harness/evidence/M63zzzzzzj-T3-red.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzj-rules.txt and follow every line.
- If another production file must change, or an existing expect line must change, stop and return BLOCKED naming it and why.
- No `timeout` binary on this mac; use the tool's timeout for foreground runs.

Tests:
cd server && bun test src/http/jobsContainerTextQuestion.test.ts src/http/jobsOffLimitsContainerText.test.ts src/jobs/knownRepairsContainerText.test.ts src/http/jobsOffLimitsRepair.test.ts src/http/jobsLadder.test.ts src/http/jobsLockedSameFailure.test.ts src/http/jobsOffLimitsDecision.test.ts && bun run typecheck

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, Tests run, Test result (pass/fail counts), Red evidence, Unresolved issues
