TASK M63zzzzzzc-T2 — find an off-limits block at the first check run and record it as a job event (wiring + route tests)

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — observation-only wiring of the T1 pure module into existing check-run sites plus a job event; control flow and the attempt lifecycle are NOT changed in this task (that is T3); route tests are the oracle.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzc-rules.txt and follow it exactly.

Goal:
After every check run of a task (red test run, red-stage type check, green check runs within an attempt, the final checks), the server calls T1's `blockDecision` (server/src/jobs/offLimits.ts, already committed; read it) on that run's output with the task's off-limits context. When it says blocked, the server pushes ONE job event `{ kind: "off_limits_block", detail }` at that first such run, where detail is one plain line naming the task number, the check (e.g. "red", "typecheck", "green", "final"), and the off-limits file(s). Nothing else changes: the task carries on exactly as today (same retries, same send-backs, same attempt counts, same other events). T3 will later act on the decision, so make the hook return/keep the decision where T3 can use it (e.g. a private method `offLimitsBlock(job, ctx, taskIndex, check, output, opts?)` returning the BlockDecision | null and emitting the event).

Decisions (taken by the orchestrator; implement them, do not re-decide):
1. Context (FR243 (1)): build OffLimitsContext from what jobs.ts already holds — lockedRedTest: the task's red test once its red stage passed (ctx.redTests, jobs.ts ~:606) or task.test_file when red is being checked; lockedChecks: the job's protected/locked tests and locked step checks (job.protected_tests and whatever jobs.ts already treats as locked, grep `protected_tests`, `locked`); jobFiles: `jobFiles(job)` (jobs.ts :262); serverFiles: the files the server wrote itself — FR241 serverFiles passed to checkRed (jobs.ts :5125), the happy-dom preload (test/happydom.ts or whatever path jobs.ts writes; grep `happydom`/`preload`), set-up and kit files the server writes. projectRoot: the worktree path.
2. Sites (pointers from reconnaissance; verify): red stage output and red-stage type check in server/src/jobs/taskRedGreen.ts checkRedStage (:125; runs pushed at :213-214 and :244-245) reached from jobs.ts checkRed (:5125, call :5133) and consumed in workTask (:3781, :4118/:4131); green checks in workTask at jobs.ts :4160 and :4234 (checkTaskWithDomNet :5223); final checks at jobs.ts :2970 (runJob :2928). Prefer calling the hook from jobs.ts on the run outputs already returned (red.output / the runs array, check.output, final.output) rather than threading new parameters through taskRedGreen.ts; change taskRedGreen.ts only if an output is otherwise unavailable. Use the RAW run output if the model-facing output is trimmed (failureOutputForModel) in a way that drops file paths.
3. attemptEnd: pass attemptEnd: true only for the check run that ENDS a green attempt with the task still failing (owner 2026-11-16 "Use it more widely": an assertion mismatch in the locked red test at the end of a green attempt counts as blocked); every other run attemptEnd false.
4. First run, no repeats: emit at most one off_limits_block event per task per distinct (check, files) pair; the event must appear at the first such run (not after a repeat).
5. Event only from the server: the worker has no tool or reply field that creates this event (do not add any).
6. No prompt text, no reply schema, no model call changes.

Relevant Requirements:
FR243 (1), (2), (5) block events; AC242. Milestone criterion M63zzzzzzc-AC2 (verbatim):
"First run: route tests (job HTTP routes, stub model) for a locked test that fails only the type check, a tsconfig-only type error and a server-written file each show a block job event at the first such check run, naming the check and the off-limits file, not after a repeat (AC242, FR243 (2))."

Acceptance Criteria (new file server/src/http/jobsOffLimitsBlock.test.ts, job HTTP routes with a stub model, following the pattern of server/src/http/jobsRedGreenLockedTypecheck.test.ts and server/src/http/jobsDomTestPreload.test.ts):
- case A: a locked red test that passes red (fails on behaviour) but fails only the type check (tsc error located in the test file) → the job's events include an off_limits_block naming the check and that test file, and it is present after the FIRST such check run (assert its position relative to the first matching check_failed / check record, or that it appears before any second attempt's events).
- case B: a type error located only in tsconfig.json (e.g. an invalid compilerOptions value written into the project's tsconfig.json before the job) → off_limits_block naming tsconfig.json at the first such run.
- case C: an error located in a server-written file (the happy-dom preload or another file the server writes) → off_limits_block naming that file at the first such run.
- negative: an ordinary failing green attempt whose failure points at a task file (e.g. src/x.ts type error) → no off_limits_block event.
- Each case also asserts the job otherwise behaves as before for that scenario (e.g. same final status as the analogous existing test), so it is clear control flow did not change.
- Red first: write the route tests, run them, see the event assertions fail, then implement. Record red-run counts.

Relevant Files:
- server/src/jobs/offLimits.ts (T1 module; read, change only if a real output format is not recognised — then add a unit test for it in server/src/jobs/offLimits.test.ts without changing existing expect lines)
- server/src/jobs/jobs.ts (hook + context + event)
- server/src/jobs/taskRedGreen.ts (only if needed, see decision 2)
- server/src/http/jobsRedGreenLockedTypecheck.test.ts, jobsDomTestPreload.test.ts, jobsTsconfigDom.test.ts (read for patterns; do not edit)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/taskRedGreen.ts
- server/src/jobs/offLimits.ts
- server/src/jobs/offLimits.test.ts (add tests only)
- server/src/http/jobsOffLimitsBlock.test.ts (new)
- server/src/jobs/types.ts or wherever the job event kind union lives (only to add "off_limits_block" if events are typed)

Constraints:
- Existing behaviour unchanged; existing tests' expect lines unchanged (see rules file).
- Follow existing patterns; short comments citing FR243; no dependency.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsOffLimitsBlock.test.ts src/jobs/offLimits.test.ts src/http/jobsRedGreenLockedTypecheck.test.ts src/http/jobsDomTestPreload.test.ts src/http/jobsRedGreen.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (hook name/signature, sites hooked, how attemptEnd is decided, event detail format, red-run counts)
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
