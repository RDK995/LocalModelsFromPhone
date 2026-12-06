TASK (M63zzzzzzl T3, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: deterministic filter on model-written task-question options, route test oracle)

Goal:
askTaskQuestion (server/src/jobs/jobs.ts ~4052) never stores a model-written option the server cannot carry out: an option asking for a raised turn / attempt / time limit is dropped, and a split option is dropped once ctx's task_splits (the record of splits for this job) already holds this task. If nothing is left, FALLBACK_TASK_OPTIONS (jobs.ts:177) is stored. Everything else keeps today's path (stop-like options are already handled; keep that).

Relevant Requirements:
.harness/requirements.md FR249 (starts line 5307; read to the next "- [FR" entry), "(3)"; FR71 (the task question; grep -n '\[FR71\]' .harness/requirements.md); AC248 (line 7318). Milestone: .harness/milestones.md "## M63zzzzzzl" (### Outcome, "Fix (FR249 (3))" and the Follow-ups "Interpretation (recorded)").

Design:
- Fixed wording rule (a small exported pure function, e.g. `isUndoableLimitOption(option: string): boolean` in jobs.ts or a new small module): case-insensitive, an option is dropped when it asks to increase / raise / extend / allow more / bump / give more ... turn(s) / turn limit / attempt(s) / tries / retries / time / time limit / timeout (e.g. "Increase the turn limit to 20 and retry", "Allow more attempts", "Give it more time", "Raise the attempt limit"). Do NOT drop options like "Try once more", "Try again with a note", "Manually review and adjust the test" (server/src/http/jobsStopAnswer.test.ts (d) asserts a "Manually review..." option is kept and reaches the next attempt), or "Split the task".
- Split option ("split" as the option's verb, e.g. "Split this task into smaller tasks"): dropped only when the job's task_splits already holds this task (find how task_splits / splitParents are recorded in jobs.ts; grep task_splits).
- Empty after filtering -> FALLBACK_TASK_OPTIONS. Do not change any prompt, reply schema or menu phrase.

Acceptance Criteria (M63zzzzzzl-AC3):
- New route test file server/src/http/jobsTaskQuestionOptions.test.ts, modelled on server/src/http/jobsStopAnswer.test.ts (copy its helpers; do not edit it):
  (a) a model task-question reply with options ["Increase the turn limit to 20 and retry", "Try a different approach"] -> the stored task_question's options do not include the turn-limit one and do include "Try a different approach";
  (b) a reply of only such options (e.g. ["Increase the turn limit to 20 and retry", "Allow more attempts"]) -> stored options equal FALLBACK_TASK_OPTIONS;
  (c) a split option is dropped when the task has already been split, kept when it has not (if reaching an already-split task through the route is impractical, test the pure filter with an explicit "already split" flag and say so);
  (d) other model options keep today's path (stored as written).
  Also direct unit assertions on the wording rule for the examples above, both ways.
- Red first: run the new test before implementing; save the failing output to .harness/evidence/M63zzzzzzl-T3-red.log.
- Existing tests in the Tests line pass with no existing expect line changed.

Relevant Files:
- server/src/jobs/jobs.ts (askTaskQuestion ~4052, FALLBACK_TASK_OPTIONS :177, task_splits handling)
- server/src/http/jobsStopAnswer.test.ts, server/src/http/jobsTurnCapFinish.test.ts (patterns; must keep passing unchanged)

Files Allowed To Change:
- server/src/jobs/jobs.ts (askTaskQuestion and a new helper only)
- server/src/jobs/taskQuestionOptions.ts (new, optional, for the pure filter)
- server/src/http/jobsTaskQuestionOptions.test.ts (new)
- .harness/evidence/M63zzzzzzl-T3-red.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzl-rules.txt and follow every line.
- Another worker is editing server/src/jobs/redRules.ts and knownRepairs.ts concurrently; do not touch them.

Tests:
cd server && bun test src/http/jobsTaskQuestionOptions.test.ts src/http/jobsStopAnswer.test.ts src/http/jobsTurnCapFinish.test.ts && bun run typecheck

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, Tests run, Test result (pass/fail counts), Red evidence, Unresolved issues
