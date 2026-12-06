TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION - prompt and feedback text across two production files, with parsing of lint/typecheck output for line numbers.

Goal:
Implement FR149 parts (1)-(3) in the server jobs module (C16), built Red -> Green -> Refactor, with new tests in server/src/jobs/stepDefinitions.test.ts.

(1) Request rule. In server/src/jobs/stepDefinitions.ts, export a constant (suggested name QUOTED_VALUE_HINT, beside LITERAL_SLASH_HINT ~line 504) holding exactly this text:
  Each double-quoted value in a feature step, such as "@vitejs/plugin-react" or "/src/main.tsx", must be written as {string} in the expression, with one string parameter per {string}. Never copy the quotes or the quoted text into the expression, and never remove them.
and a per-language one-line example:
  TypeScript: for `Then index.html references "/src/main.tsx"`: `Then("index.html references {string}", (src: string) => ...)`
  Python (behave form, as the existing PYTHON_EXAMPLE uses `@then('the farewell is "{expected}"')`): for `Then index.html references "/src/main.tsx"`: `@then('index.html references "{src}"')` with `def step_impl(context, src: str)`.
In stepDefinitionsRequest (~line 648), when ANY approved step (job.approved_scenarios?.plain_text.steps, its .text) holds a double-quoted value (a match of /"[^"]*"/), add the rule plus the language's example as one entry of `parts` (the first user message), e.g. right after the approved-steps part. Do not put it in the retry text and do not make it depend on `previous`/`previousReply`, so the first user message is byte-identical on every attempt (server/src/http/jobsRedGate.test.ts ~line 268 asserts stepRequests[1].messages[1].content === stepRequests[0].messages[1].content and must stay unchanged and passing). When no approved step holds a double-quoted value, the request is byte-for-byte what it is today.

(2) Lint/typecheck feedback. In server/src/jobs/jobs.ts ~line 1906, the `!tidy.ok` branch sets
  previous = `The step definitions failed the project's ${tidy.check} after the automatic fixes.\n${tidy.output}`;
Add an exported pure helper in stepDefinitions.ts (suggested: quotedValueCheckHint(output, files: {path,text}[], approvedStepTexts: string[], language): string | null) that returns the QUOTED_VALUE_HINT (plus the language example) when the output names a line (file + line number) of one of the written step files, and that line is a step-definition call line (TypeScript: `Given(`/`When(`/`Then(`/`defineStep(`; Python: `@given`/`@when`/`@then`/`@step`) whose sentence contains a double-quoted value that appears (quotes included) in an approved step's text. Read server/src/jobs/stepFileChecks.ts to see what tidy.output holds; handle at least the forms `path:line:col`, `path(line,col)` (tsc) and eslint "stylish" (a file-path header line followed by indented `line:col` lines). Match the named path against written file paths by suffix/endsWith (output may be absolute or relative). In jobs.ts, when the helper returns a hint, previous becomes
  `The step definitions failed the project's ${tidy.check} after the automatic fixes.\n${hint}\n${tidy.output}`
(hint before the raw output); otherwise previous is exactly as today. Nothing else in the branch changes (lastFailure, stepsTried, events unchanged).

(3) Dropped quotes in step matching. In unmatchedNewSteps (~line 418), additionally collect, for each unmatched new line, whether some written definition (same keyword rules as the existing match, modelled patterns via patternRegex) matches the step text once its double quotes are removed (text.replace(/"/g, "")). Return it as a new field `droppedQuotes: string[]` (the reported lines), keeping `unmatched`, `compared`, `literalSlash` exactly as today (including the wildcardAll early return, which gets droppedQuotes: []). Export a constant DROPPED_QUOTES_HINT = "Your expression dropped the quotes; write {string} for each quoted value." In jobs.ts ~line 1955, after the LITERAL_SLASH_HINT line, add `(match.droppedQuotes.length > 0 ? `${DROPPED_QUOTES_HINT}\n` : "")`. A line unmatched for any other reason adds nothing; the message is otherwise unchanged.

Relevant Requirements:
FR149 (1)-(4) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 1899-1936; AC147 lines 3084-3093. Read them.

Acceptance Criteria (each needs a new test whose name starts with the id):
- M63zzc-AC1: a test calling stepDefinitionsRequest shows the first user message holds the rule text and the one-line example when an approved step holds double-quoted text, for TypeScript and for Python (Python: the behave example), and does not hold the rule when no approved step does. Follow the existing stepDefinitionsRequest tests in stepDefinitions.test.ts for building job/worktree fixtures.
- M63zzc-AC2: tests of the helper (and of the feedback string it produces, as jobs.ts builds it — consider exporting a tiny pure function that builds the whole `previous` string, used by jobs.ts, so the test covers the real string) show: a lint/typecheck output naming the line of a `Then("index.html references "/src/main.tsx"", ...)`-style call whose sentence holds a quoted value from an approved step yields the hint, placed before the raw output; output naming another line, or a call whose quoted value is not from an approved step, yields no hint; TypeScript and Python each covered at least once.
- M63zzc-AC3: tests of unmatchedNewSteps show an unmatched line (e.g. approved new step `Then index.html references "/src/main.tsx"`) with a written expression `index.html references /src/main.tsx` or similar quote-less text that matches once the line's quotes are removed is listed in droppedQuotes; a line unmatched for another reason (expression with different words) is not; and the step-matching feedback string as jobs.ts builds it holds "Your expression dropped the quotes; write {string} for each quoted value." only in the first case (again, a small exported builder used by jobs.ts is the cleanest way to test the real string). Note: a TypeScript expression holding `/` is handled by the slash logic (slashOnlyUnmodelled); pick an AC3 TypeScript example without a slash (e.g. `"@vitejs/plugin-react"` has a slash too — use something like approved step `Then the title is "Hello World"` with expression `the title is Hello World`), and also include one Python case.
- M63zzc-AC4: no existing test's assertion changed or removed; `git diff 6de1e25f -- server/src/**/*.test.ts` shows only added lines. bun run typecheck passes.

Relevant Files:
- server/src/jobs/stepDefinitions.ts (LITERAL_SLASH_HINT ~504, unmatchedNewSteps ~418, stepDefinitionsRequest ~648, PYTHON_EXAMPLE ~520)
- server/src/jobs/jobs.ts (~1900-1960; import line 28)
- server/src/jobs/stepFileChecks.ts (what tidy output looks like; read only)
- server/src/jobs/stepDefinitions.test.ts (existing tests at ~240-320 for unmatchedNewSteps; add new describe blocks)
- server/src/jobs/scenarios.ts quoteSpecialWords (~216; read only: why steps carry quoted values)

Files Allowed To Change:
- server/src/jobs/stepDefinitions.ts
- server/src/jobs/jobs.ts
- server/src/jobs/stepDefinitions.test.ts (additions only)

Constraints:
- Follow existing repository patterns (comment new code with `M63zzc (FR149 (n))` like the M63zr/M63zz comments).
- Do not change unrelated behaviour: every check (lint, typecheck, step matching, parameter, trap, review, red gate), the attempt count, LITERAL_SLASH_HINT text and when it fires, the scenario stage's quoting are unchanged.
- Do not weaken tests. Existing tests' assertions must stay exactly as they are; if a change would need an existing expect line changed, stop and return BLOCKED explaining which.
- Do not introduce dependencies.
- Focused tests and typecheck only. Never run the full suite. Never run anything in the background; no polling or sleep loops.
- Never commit, never push. Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean. Do not touch .harness/ (another worker edits .harness/milestones.md concurrently) or any untracked file you did not create (e.g. server/scripts/e2e-runner-package.test.ts, reports/).
- Never restart the owner's server com.harness.server, no launchctl; do not contact 127.0.0.1:7789 or 127.0.0.1:7799. Never copy tokens anywhere.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/stepDefinitions.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
