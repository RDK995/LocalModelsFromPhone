TASK (M63zzzzzzh T2, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: job ladder stop decision plus option list building, route-tested)

Goal:
A task-question answer that means "stop" always stops the job. The question's stored options never contain a model-written stop-meaning option, and "Stop the job" (STOP_OPTION) is always last.

Relevant Requirements:
.harness/requirements.md FR245 (lines 5132-5177, part (2) and (3)), AC244 (7105-7110). Diagnosis: .harness/evidence/e2e/2026-11-16T21-14-38-295Z-6mfefd/diagnosis.md.

Design (as agreed at planning):
- A pure exported helper meansStop(option: string): boolean (new small module server/src/jobs/meansStop.ts, imported by jobs.ts). Fixed rule, case-insensitive: the trimmed option starts with one of stop / cancel / abort / quit / halt / abandon / give up / end, followed ONLY by an optional "the"/"this" + one of job/task/it/work/attempt (or just "it"), then an optional closing word/phrase (for now / here / now / entirely), then optional final punctuation (. or !). Must match: "Cancel the task for now", "Give up", "Abort the job", "Stop the job", "Stop". Must NOT match: "Stop using the test file", "End the loop guard early by rewriting", "Restart with simpler test expectations", "Skip the test file and only modify App.tsx".
- server/src/jobs/jobs.ts askTaskQuestion (~line 3909): for a VALID model reply (the existing 2-4 options validity check and the reply schema are unchanged), the stored options = model options with every meansStop match removed, keep at most the first three, then STOP_OPTION appended. If after removal no model option remains, behave sensibly (e.g. use FALLBACK_TASK_OPTIONS) — state what you chose. FALLBACK_TASK_OPTIONS unchanged. Note an existing test expects model options ["Rewrite greet from scratch", "Stop the job"] (jobsLadder.test.ts:157): a model reply that already includes "Stop the job" must come out the same.
- In the ladder (~line 3333) where `asked.option === STOP_OPTION` makes the job stuck (stuckWithView): becomes `asked.option === STOP_OPTION || meansStop(asked.option)`. Other chosen options keep today's path (ladder.chosen -> worker sees "The owner chose: ...").

Acceptance Criteria (M63zzzzzzh-AC2):
- New unit test server/src/jobs/meansStop.test.ts: all match / no-match examples above.
- New route test server/src/http/jobsStopAnswer.test.ts in the style of server/src/http/jobsLadder.test.ts (reuse its fakes/helpers pattern): (a) the model's task-question reply ["Restart with simpler test expectations", "Skip the test file and only modify App.tsx", "Manually review the current code first", "Cancel the task for now"] is stored (visible through the job's question view / route) as the first three plus "Stop the job" last; (b) answering "Stop the job" makes the job stuck at once with no further worker request (count worker calls); (c) a question saved before this change whose chosen option is "Cancel the task for now" (seed the stored question with that option directly, then answer it) also makes the job stuck with no further worker request; (d) choosing another option (e.g. "Manually review the current code first") still reaches the next attempt as "The owner chose: Manually review the current code first".
- Red first.
- All existing tests in the Tests line pass with no expect line changed.

Relevant Files:
- server/src/jobs/jobs.ts (STOP_OPTION ~174, ladder ~3333, askTaskQuestion ~3909, FALLBACK_TASK_OPTIONS)
- server/src/http/jobsLadder.test.ts (patterns; lines ~157, ~226, ~253 assertions that must keep passing)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/meansStop.ts (new)
- server/src/jobs/meansStop.test.ts (new)
- server/src/http/jobsStopAnswer.test.ts (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzh-rules.txt and follow every line.
- Do not touch server/check-menu/ or server/src/jobs/checkMenu.ts (another task is changing them concurrently).

Tests:
cd server && bun test src/jobs/meansStop.test.ts src/http/jobsStopAnswer.test.ts src/http/jobsLadder.test.ts src/http/jobsThinkingOff.test.ts src/http/jobsModelReplies.test.ts src/http/featureStop.test.ts src/http/featurePause.test.ts && bun run typecheck

Return:
- Summary, Files changed, Tests run, Test result (pass/fail counts), Red evidence, Unresolved issues
