# M63zr review, cycle 1

Verdict: PASS
Diff reviewed: `git diff 8eb3a5f82d4589e691615738f732daac77141f8d HEAD` (HEAD d3c6d29c), branch m63zr-slash-step-check.
Scope: SUBSTANTIVE (one production change in unmatchedNewSteps plus one message line in jobs.ts, with unit and job-loop tests; routine records in .harness).

## Validation (re-run by the reviewer at d3c6d29c)

- `cd server && bun test src/jobs/stepDefinitions.test.ts src/jobs/scenarios.test.ts src/http/jobsRedGate.test.ts`: 124 pass, 0 fail, 483 expect() calls, exit 0.
- `cd server && bun test src/http/jobsStepFileChecks.test.ts src/http/jobsStepTraps.test.ts src/http/jobsRedGatePython.test.ts`: 37 pass, 0 fail, 269 expect() calls, exit 0.
- Focused total 161 pass, 0 fail over 6 files (matches the worker's claim).
- `cd server && bun run typecheck`: exit 0, no output.
- `git diff -U0 8eb3a5f8 HEAD -- '*.test.ts' | grep '^-' | grep -v '^---' | wc -l`: 0.
- Edge cases probed directly against unmatchedNewSteps with `bun -e` (no files written); results in the log.
- Full log: .harness/evidence/M63zr-review.log. The whole suite was not run (owner's standing rule). 127.0.0.1:7789 was not contacted.

## Code checks

- Slash-only gate: `slashOnlyUnmodelled` (server/src/jobs/stepDefinitions.ts:461-464) is true only for TypeScript, a pattern holding `/`, and a pattern that patternUnmodelled would accept with every `/` replaced by a space. So `\`, `(`, `)`, odd braces and patterns patternRegex cannot build all keep today's behaviour (probe G, tests at stepDefinitions.test.ts:270-277). patternUnmodelled itself (scenarios.ts:110) is unchanged, so other callers are not affected.
- Patterns are unescaped by extractStepDefinitions (scenarios.ts:40, :51-56) before the check, so the TS source `\"src/main.tsx\"` reaches the check as `"src/main.tsx"` with no backslash and goes down the new path. A pattern that still holds `\` after unescaping (source `\\/`) stays unmodelled.
- "Another definition matches": the `defs.some` loop (stepDefinitions.ts:441-451) returns true for any modelled match or any other unmodelled definition. `slashCopied` only matters when nothing matched (`if (matched) continue` comes before the push). Covered by the test at stepDefinitions.test.ts:255-262 and probe E.
- Real "or": a slash-only pattern whose literal reading does not fit the line returns true, as today (test :264-268, probe C).
- Python: `slashOnlyUnmodelled` requires typescript, and Python's patternUnmodelled does not look at `/` (test :278-282).
- Regex-literal and computed definitions still set wildcardAll before the loop (stepDefinitions.ts:425-431; probe F; existing M51za test :223-229 unchanged and passing).
- Message: jobs.ts:1955 adds `LITERAL_SLASH_HINT` only when `match.literalSlash.length > 0`. The text (stepDefinitions.ts:466-467) matches FR140 (2) word for word, ending in `\/`. The red gate path, `lastFailure`, `stepsTried`, the attempt budget and the FR131 send-back are untouched (the diff to jobs.ts is the import and that one line).

## Acceptance criteria

Acceptance Criterion: M63zr-AC1. Unit tests show the new TypeScript step `When I read the files index.html, vite.config.ts, and "src/main.tsx"` with the written definition copying `"src/main.tsx"` comes back unmatched; the same step with a `{string}` definition comes back matched.
Implementation Evidence: server/src/jobs/stepDefinitions.ts:441-457 (literal reading of a slash-only expression, `literalSlash` list), :461-464 (slashOnlyUnmodelled).
Test Evidence: stepDefinitions.test.ts:245-262 ("comes back unmatched, flagged as a literal slash", "{string} definition comes back matched", "another definition that does match the line still wins"). Re-run here: pass.
Result: PASS

Acceptance Criterion: M63zr-AC2. A real "or" expression whose literal reading fits no new line (`I have a cucumber/cuke` against `I have a cuke`) still counts as matched, and an expression holding `(` or `\` is treated as today.
Implementation Evidence: stepDefinitions.ts:446-450 (falls through to `return true` when the literal reading does not fit or the pattern is not slash-only).
Test Evidence: stepDefinitions.test.ts:264-282 (cucumber/cuke matched with literalSlash empty; `(` and `\/` matched; Python unchanged); existing M51za `ts("a/b")` test :227 unchanged and passing. Re-run here: pass.
Result: PASS

Acceptance Criterion: M63zr-AC3. A test through the job's step-definition loop with a stubbed model shows the step-matching message for the literal-slash case carries FR140 (2)'s sentence, and a message for an unmatched step without a slash does not.
Implementation Evidence: server/src/jobs/jobs.ts:1955 (conditional hint line in the "Unmatched feature steps" message).
Test Evidence: server/src/http/jobsRedGate.test.ts:288-300 (event detail and second step-definition request both contain LITERAL_SLASH_HINT and the unmatched line; attempt 2 passes) and :302-311 (leavesUndefined case: "Unmatched feature steps" present, hint absent). Re-run here: pass.
Result: PASS

Acceptance Criterion: M63zr-AC4. No existing test's assertions changed; server typecheck and the milestone's focused tests pass with counts recorded.
Implementation Evidence: test-file diff is additions only (jobsRedGate.test.ts +49, stepDefinitions.test.ts +51, 0 deletions).
Test Evidence: removed-line count 0; typecheck exit 0; focused 161 pass, 0 fail (counts above and in .harness/evidence/M63zr-review.log; worker's .harness/evidence/M63zr/implementation.md records the same 161).
Result: PASS

## Findings

No BLOCKER or IMPORTANT findings.

### O1
Severity:
OPTIONAL

Problem:
An expression with an anonymous `{}` on each side of the slash can be flagged even though Cucumber would match the line. For `I see {} a/b {}` against `I see x a/b y a z`, the literal reading fits, so the line is reported unmatched with the hint. Cucumber reads the expression as `^I see (.*) (?:a|b) (.*)$`, which matches that line (`x a/b y`, ` a `, `z`). This follows FR140 (1) as written ("if that literal reading fits ... that definition does not match"), so it is not a defect against the spec. It only shows that the spec's reason ("neither side of the or can hold a slash") does not hold when a parameter can swallow the slash.

Evidence:
server/src/jobs/stepDefinitions.ts:446-449; probe A in .harness/evidence/M63zr-review.log.

Suggested correction:
None needed now. If it is ever seen in a run, limit the literal reading to expressions with no `{}`/unknown parameter, or check that the slash in the line falls inside the literal text, not inside a parameter's span.

### O2
Severity:
OPTIONAL

Problem:
The FR140 (2) sentence says "write the slash as \/". Inside a TypeScript string literal, `"src\/main.tsx"` is just `src/main.tsx` at run time, so a model that follows the hint literally gets the same report and the same hint on its next attempt. It needs `\\/` in the source. The check itself is right: it reports that case, as Cucumber would also fail to match it. Only the wording of the advice could cost an attempt. The wording is fixed by FR140 (2), so the code is correct as specified.

Evidence:
server/src/jobs/stepDefinitions.ts:466-467; scenarios.ts:40 (unescapeLiteral); probe B in .harness/evidence/M63zr-review.log.

Suggested correction:
If a later round shows this happening, amend FR140 (2) to say "write the slash as \\/ inside a TypeScript string", or lead with the {string} advice only.
