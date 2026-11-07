TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK - small isolated function change with stated inputs/outputs and unit tests.

Goal:
In server/src/jobs/loopGuards.ts, `detectLoop` compares turn results with run timings removed:
- Add a small exported helper, e.g. `withoutTimings(text: string): string`, that removes run-timing figures: bracketed millisecond/second figures such as `[0.41ms]`, `[25.00ms]`, `[1.20s]`, `[3ms]` (pattern like `/\[\d+(?:\.\d+)?m?s\]/g`), and `0m 0.010s`-style figures (pattern like `/\b\d+m\s*\d+(?:\.\d+)?s\b/g`). Replace each with a fixed placeholder (e.g. "" or "[time]").
- Use it in `samePair` (result comparison only; action comparison unchanged) and in the same_error check (`t.result === err[0].result` compares timing-stripped results). The alternation guard uses samePair and so also becomes timing-blind; that is fine.
- The stored `result` text is NOT modified (feedback sent to the model is unchanged). Thresholds (LOOP_REPEAT, LOOP_SAME_ERROR, LOOP_ALTERNATION, LOOP_NO_ACTION) unchanged.
Add a short comment naming M63zza / FR147 (2).

Relevant Requirements:
FR147 (2) in .harness/requirements.md lines ~1837-1860; AC145 (b) lines ~2995-3005.

Acceptance Criteria:
- M63zza-AC3: new unit tests in server/src/jobs/loopGuards.test.ts (name each with "M63zza-AC3"):
  (a) 4 turns with the same action whose results differ only in timing figures (use results containing `[0.41ms]`, `[25.00ms]`, `0m 0.010s` and e.g. `[1.20s]`, otherwise identical) -> detectLoop returns guard "repeat";
  (b) 3 error turns (error: true) whose results differ only in timings (with differing actions so repeat does not fire first) -> guard "same_error";
  (c) results that differ in more than timings (e.g. a different failing test name or count) -> detectLoop returns null for the same shapes as (a) and (b).
- No existing expect line in loopGuards.test.ts changes.

Relevant Files:
- server/src/jobs/loopGuards.ts (59 lines)
- server/src/jobs/loopGuards.test.ts (39 lines)

Files Allowed To Change:
- server/src/jobs/loopGuards.ts
- server/src/jobs/loopGuards.test.ts (additions only)

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/loopGuards.test.ts && bun run typecheck

Constraints:
- Follow existing repository patterns; Red -> Green -> Refactor.
- Do not change unrelated behaviour. Do not introduce dependencies.
- Do not weaken tests. If an existing assertion would need to change, STOP and return BLOCKED.
- Another worker is concurrently editing server/src/jobs/jobs.ts and server/src/http/jobsRedGreen.test.ts; do not edit those. (typecheck may transiently reflect their in-progress edits; if typecheck fails only in those files, report that exactly.)
- Do not touch .harness/, do not commit, never git stash/reset/restore/checkout/clean. Do not start or restart any server; never touch 127.0.0.1:7789.
- Do not run the full test suite. Run tests in the foreground only.
