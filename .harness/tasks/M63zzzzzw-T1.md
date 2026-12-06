TASK M63zzzzzw-T1  (tier: Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: source transform of multi-line matcher calls wired through checkRedStage, redEditRepairs and the jobs.ts event/feedback path)

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzw-rules.txt (session rules; follow exactly).

Goal:
FR239 (2) "Message argument dropped". In the red content stage (redContentCheck, server/src/jobs/redRules.ts ~1163, next to the
import/path/ending corrections), every call of a one-argument bun:test matcher
  toBe, toEqual, toStrictEqual, toContain, toMatch, toHaveLength, toBeGreaterThan, toBeLessThan,
  toBeGreaterThanOrEqual, toBeLessThanOrEqual, toBeInstanceOf   (NOT toHaveProperty)
that has a second argument which is a plain string literal ('...', "..." or a template literal with no ${}) has that second argument
removed; the message is kept as a trailing `// <message>` comment at the end of the line holding the call's closing paren. Calls may span
several lines (the fixture's do). Any other extra argument (identifier, number, expression) is left as is (the typecheck gate handles it).
- New RED_RULES row `matcher-message-dropped` (module as the other content-stage corrections, decision "repair"), plus reason/detail and
  feedback helpers in the style of importsCorrectedDetail/importsCorrectedFeedback (plain words; name task, test file and changed lines).
- redContentCheck returns the changes (e.g. `messagesDropped: { before: string; after: string }[]` or line numbers — follow the
  existing correction shape) and the corrected source; checkRedStage (server/src/jobs/taskRedGreen.ts ~135-147) writes the corrected file
  like the other corrections and returns the change list on RedResult.
- jobs.ts checkRed (~5044; find where importsCorrected / endingsCorrected are recorded) records a `red_test_paths_corrected` event with
  the new rule's detail, and the red-held feedback names it (same way the other corrections are named).
- redEditRepairs (server/src/jobs/redEditCheck.ts ~35) reports the same repair so the per-edit typecheck line says the red check will make
  it; TS2554 "Expected 1 arguments, but got 2" lines on the corrected lines count as handled by filterRedTypecheck (read redEditCheck.ts
  and typecheckHandledLine in redRules.ts ~294 to see how handled lines work; keep filterRedTypecheck's existing rules unchanged, add only
  this repair's lines).

Red -> Green -> Refactor: write the new tests first, see them fail, then implement.

Relevant Requirements:
FR239 (2) and (4); AC238. Milestone criterion M63zzzzzw-AC1.

Acceptance Criteria (new test files only):
- server/src/jobs/redMatcherMessage.test.ts:
  (a) redContentCheck on the test source from fixture server/fixtures/red-tests/tests/2026-11-15T16-47-03-452Z-yf1yca__e5d423bb__t0-a2.json
      (read the fixture and src/jobs/redReplay.test.ts to see how fixtures are loaded and which inputs redContentCheck gets) drops the
      second string argument of all five toBe calls, keeps each message as a trailing `// ...` comment, and reports
      matcher-message-dropped with exactly those five changes; the content stage does not turn the test down.
  (b) `expect(o).toHaveProperty("k", "v")` and `expect(x).toBe(y, someVariable)` are left exactly as is.
  (c) multi-line call and single/double quote cases; a string containing a comma or a paren inside the message is handled.
  (d) redEditRepairs on the uncorrected fixture source reports the repair, and filterRedTypecheck counts a TS2554 line on one of those
      lines as handled.
  (e) RED_RULES contains `matcher-message-dropped` with decision "repair" (shape test in redRules.test.ts must still pass unchanged).
- server/src/http/jobsRedMatcherMessage.test.ts: through the route (copy the harness of an existing route test that checks a
  red_test_paths_corrected event, e.g. src/http/jobsRedEndings.test.ts or jobsRedMissingImport.test.ts), a red finish whose test has
  `toBe(x, "msg")` gets the file corrected on disk, a red_test_paths_corrected event naming the task, test file and line(s), and the
  red-held feedback naming the correction.
- U1, R1, GR, TC pass; the two new files pass. Existing tests' expect lines unchanged. redReplay must still accept every accepted fixture.

Relevant Files:
- server/src/jobs/redRules.ts (RED_RULES, redContentCheck ~1163, importsCorrectedDetail ~231, typecheckHandledLine ~294)
- server/src/jobs/redEditCheck.ts (redEditRepairs ~35, filterRedTypecheck ~69)
- server/src/jobs/taskRedGreen.ts (checkRedStage 100-207, RedResult ~42)
- server/src/jobs/jobs.ts (checkRed ~5044 and where red_test_paths_corrected events / red-held feedback are built)
- server/src/jobs/redReplay.test.ts, server/fixtures/red-tests/ (patterns)
- existing tests: src/jobs/redContent.test.ts, src/jobs/redEndings.test.ts, src/http/jobsRedEndings.test.ts (patterns; do not edit)

Files Allowed To Change:
- server/src/jobs/redRules.ts
- server/src/jobs/redEditCheck.ts
- server/src/jobs/taskRedGreen.ts
- server/src/jobs/jobs.ts
- server/src/jobs/redMatcherMessage.test.ts (new)
- server/src/http/jobsRedMatcherMessage.test.ts (new)

Constraints:
- Follow existing repository patterns (comment naming FR239 (2), pure functions, never mutate input).
- Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests. No prompt/schema change.
- Do not build the typecheck gate (T2) or the green send-back (T3) here.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redMatcherMessage.test.ts src/http/jobsRedMatcherMessage.test.ts
then U1, GR, TC (and R1 since jobs.ts changes).

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts)
- Test result
- Unresolved issues
