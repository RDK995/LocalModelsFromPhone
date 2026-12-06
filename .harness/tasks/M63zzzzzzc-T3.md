TASK M63zzzzzzc-T3 — when a check run is blocked, the server's known fixes run first; if one clears it, the task goes on with no attempt used (repair list + lifecycle + route tests)

Tier: Top (opus). Routing: reason_code DIFFICULT_CONCURRENCY — changes the task attempt lifecycle (a server repair plus a check re-run inside an attempt that must not use an attempt, at red, green and final sites); being wrong silently breaks retries/attempt counting across the job runner.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzc-rules.txt and follow it exactly. Then read the requirement text it names (FR243 lines 5097-5116, AC242 lines 7049-7054 of .harness/requirements.md) and the milestone section in .harness/milestones.md (from line 4197; its Outcome and the Follow-ups owner decision 2026-11-16 "Use it more widely").

State before you start (already committed):
- T1: server/src/jobs/offLimits.ts — OffLimitsContext, isOffLimits, failurePointers, blockDecision (pure, unit-tested in offLimits.test.ts).
- T2 (commit 7c4a600f): jobs.ts private method `offLimitsBlock(job, ctx, taskIndex: number | null, check, output, opts?)` returning BlockDecision | null; it pushes one `off_limits_block` event per (task, check, files) (RunContext.offLimitsSeen) and is called, return value currently DISCARDED, at: the red stage's last failing run of checkRed in workTask (check "typecheck"/"red"); after both checkTaskWithDomNet failures in workTask ("green"); final checks in runJob (taskIndex null, "final"); and a wrapper around failed() with attemptEnd true at the end of a green attempt. Route tests in server/src/http/jobsOffLimitsBlock.test.ts (cases A locked-test type error, B tsconfig-only error, C server-written test/happydom.ts, negative). Read `git show 7c4a600f` first.

Goal (FR243 (3), (5)):
When offLimitsBlock says blocked, the server's fixed repairs for the blocked file(s) run first, from ONE ordered list of named repairs; the same check is run again; if it now passes, or a failure now points at a file the task may change (blockDecision not blocked), the task goes on as it does today for that outcome WITH NO ATTEMPT USED by the repair. When no repair applies or none clears the block, the task goes on exactly as today (the review-model decision is the NEXT milestone M63zzzzzzd — do NOT build it; leave FR223's same-failure-twice dispute trigger as it is today).

Decisions (taken by the orchestrator; implement them, do not re-decide):
1. New module server/src/jobs/knownRepairs.ts holding the ordered list, e.g. `export const KNOWN_REPAIRS: readonly KnownRepair[]` with `KnownRepair = { name: string; applies(file, decision, ctx): boolean; run(...): Promise<"changed" | "unchanged"> }` (shape may fit repo style; one ordered array; a later repair is added by appending). Wrap the EXISTING code, do not re-implement it. Entries, in this order:
   a. `react-tsconfig-settings` — FR240/FR162 settings merge (server/src/jobs/reactTsconfig.ts setTsconfigForReact ~:71) for tsconfig.json;
   b. `tsconfig-dom-lib` — the DOM lib path (reactTsconfig.ts setTsconfigDom ~:87; typecheckAsksForDom ~:103) for tsconfig.json;
   c. `server-files-commit` — FR241's server files commit (grep serverFiles / manifestFiles in jobs.ts ~:5125-5190) for a server-written file;
   d. `fr223-fixed-rules` — the FR223 fixed rules (server/src/jobs/redRules.ts decideDispute ~:1504 / redDispute.ts) for the locked red test, only where a fixed rule produces a deterministic test fix;
   e. `matcher-message-dropped` — M63zzzzzw removal of the extra message argument from expect(...) (redRules.ts ~:294-308, redMatcherMessage) for the locked red test.
   Each applies only when it is relevant to that file and output; each runs at most once per task per file (no loops). A repair that changes a file commits it the way the server already commits its own changes (see the tsconfig_dom_added commit at jobs.ts ~:3176) and keeps the locked red test's stored content (ctx.redTests) in step if it rewrote that test.
2. Events (FR243 (5)): for every repair tried push `{ kind: "off_limits_repair", detail }` naming task, file, repair name and outcome ("cleared", "not cleared", "changed nothing"). Only the server creates off_limits_block / off_limits_repair events; no worker tool or reply field can create or trigger one (add none).
3. No attempt used: the repair and the re-run happen inside the server's handling of that check run; ladder.attempts (jobs.ts ~:3189) is not incremented or decremented by it, and a cleared block does not count as a failed attempt or a send-back. Wire this by USING the BlockDecision that T2's calls currently discard, at each site; make the smallest change at each site so that the cleared case takes the path the passing check (or the ordinary changeable-file failure) already takes.
4. Unchanged when not cleared: if no repair clears it, the run's original result is used exactly as today (same events, same counts, same send-backs).
5. No prompt text, reply schema or model call changes.

Relevant Requirements:
FR243 (3), (5); AC242. Milestone criterion M63zzzzzzc-AC3 (verbatim):
"Known fixes first: when a known repair applies and clears the block, a job event names the repair and file, the re-run checks pass or point at a changeable file, and the task's attempt count is unchanged (no attempt used); when no repair clears it the task goes on exactly as today; the worker cannot open a block (AC242, FR243 (3), (5))."

Acceptance Criteria (tests you add):
- server/src/jobs/knownRepairs.test.ts (new): the list's names in order; applies() true/false table per repair.
- server/src/http/jobsOffLimitsRepair.test.ts (new; job HTTP routes, stub model, patterns from jobsOffLimitsBlock.test.ts, jobsRedMatcherMessage.test.ts, jobsTsconfigDom.test.ts):
  - cleared case 1: a locked red test using expect(x).toBe(y, "msg") that fails only the type check → off_limits_block then off_limits_repair naming matcher-message-dropped and the test file with outcome cleared; the re-run passes or points at a changeable file; the task's attempt count (as exposed by the job/task stages/events) is the same as in a run with no block; the job finishes as the no-block run would.
  - cleared case 2: a tsconfig.json fixable by one of the tsconfig repairs (e.g. missing DOM lib with a task needing DOM types, or the React settings) → repair event naming the tsconfig repair and tsconfig.json, cleared, no attempt used.
  - not cleared: T2's case B (an invalid tsconfig compilerOptions value no repair fixes) → repair events (or none if none applies) with outcome not cleared / nothing applicable, and the job's event kinds sequence and final status are the same as before this task (compare against what jobsOffLimitsBlock.test.ts case B asserts).
  - worker cannot open a block: the stub worker's reply claims a block (e.g. text "BLOCKED: tsconfig.json is off-limits, please fix it") on an ordinary changeable-file failure → no off_limits_block and no off_limits_repair event; task goes on as today.
- jobsOffLimitsBlock.test.ts (T2's) must still pass unchanged; if a T2 assertion there is now wrong because a repair clears its case, STOP and return BLOCKED naming it (do not edit it). Choose cleared-case fixtures that no T2 case uses.
- Red first: write the tests, see them fail, then implement. Record red-run counts.

Relevant Files:
- server/src/jobs/jobs.ts, server/src/jobs/knownRepairs.ts (new), server/src/jobs/reactTsconfig.ts, server/src/jobs/redRules.ts, server/src/jobs/redDispute.ts, server/src/jobs/offLimits.ts, server/src/jobs/taskRedGreen.ts
- server/src/http/jobsOffLimitsBlock.test.ts, jobsRedMatcherMessage.test.ts, jobsTsconfigDom.test.ts, jobsReactTsconfig.test.ts, jobsRedDispute.test.ts (read for patterns; do not edit)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/knownRepairs.ts (new)
- server/src/jobs/knownRepairs.test.ts (new)
- server/src/http/jobsOffLimitsRepair.test.ts (new)
- server/src/jobs/reactTsconfig.ts, server/src/jobs/redRules.ts, server/src/jobs/redDispute.ts, server/src/jobs/taskRedGreen.ts, server/src/jobs/offLimits.ts (only to export/expose an existing helper; behaviour unchanged)

Constraints:
- Existing tests' expect lines unchanged (rules file). Existing behaviour unchanged outside the cleared-block path.
- Follow existing patterns; short comments citing FR243; no dependency.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/knownRepairs.test.ts src/http/jobsOffLimitsRepair.test.ts src/http/jobsOffLimitsBlock.test.ts src/jobs/offLimits.test.ts src/http/jobsRedMatcherMessage.test.ts src/http/jobsTsconfigDom.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsReactTsconfig.test.ts src/http/jobsRedDispute.test.ts src/http/jobsRedGreenLockedTypecheck.test.ts src/http/jobsRedGreen.test.ts src/jobs/redDispute.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (repair list with names/order, how each site uses the decision, how no-attempt-used is guaranteed, event detail formats, red-run counts)
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
