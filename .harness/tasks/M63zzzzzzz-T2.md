TASK  M63zzzzzzz-T2  (tier: Cheap / haiku, reason_code BOUNDED_LOW_RISK — two small pure wording functions with stated inputs and outputs and an existing test oracle)

Standing constraints: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzz-rules.txt first; every line applies.

Goal:
Task-question options asking for more context/information are dropped as uncarriable, and "abandon / give up ... report as failed" options mean stop.

Relevant Requirements:
FR262 (3) and the options part of (5) in .harness/requirements.md (lines 5777-5816); AC261 (line 7849).

Acceptance Criteria (M63zzzzzzz-AC3, options-and-stop half):
- server/src/jobs/taskQuestionOptions.ts: add an exported `isMoreContextOption(option: string): boolean` true for options asking for more context or more information (about the errors, the failure, the task), e.g. "Ask for more context about the errors", "Request more information about the failure", "Ask for more details about the task", "Get more context"; carriableTaskOptions also filters these out. Existing behaviour (limit and split options) unchanged. Options like "Retry with a simpler implementation" and "Stop the job" are kept.
- server/src/jobs/meansStop.ts: meansStop also returns true for "Abandon and report as failed", "Give up and report it as failed", "Report as failed", "Mark as failed" (case-insensitive, optional final punctuation, trimmed; "abandon"/"give up" optionally followed by "the job"/"this task" etc. as today, then "and report (it) as failed"). Every value in server/src/jobs/meansStop.test.ts's "does not match" list must still return false, and every value in its "matches" list still true.
- NEW test file server/src/jobs/taskQuestionOptionsMoreContext.test.ts: (1) this run's four options ["Retry with a simpler implementation", "Ask for more context about the errors", "Abandon and report as failed", "Stop the job"] through carriableTaskOptions(options, false) reduce to exactly ["Retry with a simpler implementation", "Abandon and report as failed", "Stop the job"] — i.e. the ask-for-more-context one is dropped — and of the kept ones, meansStop is true for "Abandon and report as failed" and "Stop the job" and false for "Retry with a simpler implementation" (so the effective non-stop choices are "Retry with a simpler implementation" and "Stop the job"); (2) meansStop true for each of the four new phrasings; (3) a few more-context/information variants dropped. Write it first and see it fail (RED), then implement.

Relevant Files:
- server/src/jobs/taskQuestionOptions.ts
- server/src/jobs/meansStop.ts
- server/src/jobs/meansStop.test.ts, server/src/http/jobsTaskQuestionOptions.test.ts (read only; do NOT edit)

Files Allowed To Change:
- server/src/jobs/taskQuestionOptions.ts
- server/src/jobs/meansStop.ts
- server/src/jobs/taskQuestionOptionsMoreContext.test.ts (new)

Constraints:
- Follow existing patterns (file-top FR comments). No new dependencies. Do not weaken tests.
- Other workers are concurrently editing server/check-menu/typescript/ken-menu.steps.ts and server/src/jobs/jobs.ts and adding other new test files; do not touch those.

Tests:
cd server && bun test ./src/jobs/taskQuestionOptionsMoreContext.test.ts ./src/jobs/meansStop.test.ts ./src/http/jobsTaskQuestionOptions.test.ts
cd server && bun run typecheck
cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts

Return:
- Summary
- Files changed
- Tests run (each command, exit status, counts), including the RED run
- Test result
- Unresolved issues
