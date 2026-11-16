TASK (M63zzzzzzg T2, Cheap / haiku, reason_code BOUNDED_LOW_RISK: instruction text + one optional context field + tests)

Goal:
The diagnose session's instructions name the replay's refusal list when the loop failure was a refused known-good replay, and the plan-fix (loop fix) session's instructions say that a saved known-good reply that is out of date because a step's format or order changed (not a wrong refusal) is rewritten, and named in its note.

Relevant Requirements:
.harness/requirements.md FR244 (lines 5117-5131), part (3).

Exact change in server/scripts/e2e-driver-sessions.ts:
1. SessionContext gains `replay?: { refusals: Array<{ gate: string; step: string; reason: string }>; reason: string }; // diagnose, plan-fix: the loop failure was a refused known-good replay (FR244 (3)), not a live run`.
2. diagnosePrompt: when ctx.replay is set, add (before the "Busy real server" line) a block that says: this failure is a known-good replay (FR244), not a live run, so no live run was spent; the run folder holds replay.json, replay.md and model-requests.jsonl / model-messages.jsonl from the replay instead of report.md; then one line per refusal, exactly `- gate <gate> | step <step> | reason <reason with newlines replaced by " / ">`; then the replay's reason line; then: decide whether each refusal is a wrong refusal by the server's own rules (a fix in the server code) or an out-of-date saved reply because a step's format or order changed (the fix rewrites that reply under .harness/e2e/known-good/<feature>/). When ctx.replay is set and has zero refusals, still say it is a replay failure and give the reason line.
   Also: when ctx.replay is set, the inputs line names the replay files instead of report.md etc. (keep the "read no other file" sentence).
3. planFixPrompt: ALWAYS (not only for replays) add one rule line after the "A diagnosis whose diagnosis.json fix_kind..." line: "Known-good replies (FR244): when the diagnosis says a saved reply under `.harness/e2e/known-good/<feature>/` is out of date because a step's format or order changed (not a wrong refusal), the fix rewrites that reply, and the note in step 4 says which reply was rewritten and why." Step 5's commit list also names "any rewritten files under .harness/e2e/known-good/". When ctx.replay is set, the first line says "refused known-good replay <runId>" instead of "failed run <runId>" and adds that no live run was spent.
4. Nothing else in the prompts changes. expectedOutputs unchanged (diagnosis.md and diagnosis.json are still written into the run folder, which for a replay is its replay folder).

Acceptance Criteria (part of M63zzzzzzg-AC2, AC3):
- New tests appended to server/scripts/e2e-driver-sessions.test.ts (new `describe` block; existing tests and expect lines untouched) show: the diagnose prompt with ctx.replay lists each refusal as "gate .. | step .. | reason .." and says no live run was spent; without ctx.replay the diagnose prompt does not mention known-good replay refusals; the plan-fix prompt (with and without ctx.replay) contains the out-of-date-reply rewrite rule naming format or order changed, not a wrong refusal, and that the note names the rewritten reply.
- All existing tests in e2e-driver-sessions.test.ts pass with no expect line changed.

Relevant Files:
- server/scripts/e2e-driver-sessions.ts (lines 39-262)
- server/scripts/e2e-driver-sessions.test.ts

Files Allowed To Change:
- server/scripts/e2e-driver-sessions.ts
- server/scripts/e2e-driver-sessions.test.ts

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzg-rules.txt and follow every line.
- Before editing, check that no existing expect in e2e-driver-sessions.test.ts asserts the whole prompt text verbatim or a line count that your change would break; if one does, STOP and return BLOCKED naming it.

Tests:
cd server && bun test scripts/e2e-driver-sessions.test.ts && bun run typecheck

Return:
- Summary, Files changed, Tests run, Test result (pass/fail counts), Unresolved issues
