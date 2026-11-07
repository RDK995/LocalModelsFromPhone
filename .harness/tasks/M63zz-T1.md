TASK

Goal:
In `unmatchedNewSteps` (server/src/jobs/stepDefinitions.ts), a TypeScript expression that `patternUnmodelled` skips ONLY because of `/` (`slashOnlyUnmodelled`) is never again counted as matching every line. New rule for such an expression against a new feature line:
1. If its literal reading (`patternRegex(d.pattern)`) fits the line: keep today's behaviour exactly - mark the line `slashCopied`, no match (FR140 (1), unchanged).
2. Otherwise build Cucumber's alternation reading and test the line against it: split the expression on whitespace into tokens; in each token containing `/`, the `/` separates alternatives (Cucumber: `I have a cucumber/cuke` = `I have a (?:cucumber|cuke)`). Each alternative is matched as escaped literal text. Tokens without `/` are converted as today (`{string}`, `{int}`, `{float}`, `{word}`, other `{...}` exactly as `patternRegex` in server/src/jobs/scenarios.ts does; reuse it, e.g. via its source minus ^/$ anchors, or a small shared helper). Whitespace is kept literally. Anchor the whole regex ^...$.
3. If the alternation reading cannot be built (an empty alternative such as `a//b`, `/a`, `a/`; an alternative holding `{` or `}`; any thrown error), the expression does NOT match the line (and the line is not slashCopied by this expression unless step 1 applied).
4. It never returns "matched" unconditionally. Expressions holding `\`, `(` or `)`, regex literals, computed patterns, unbalanced braces and all Python definitions keep today's behaviour (still count as matching - unchanged).
Also update the JSDoc comment above `unmatchedNewSteps` and the inline M63zr comment to describe the new rule (add an M63zz / FR146 note).

Relevant Requirements:
FR146 (1) and (3) in .harness/requirements.md (around lines 1798-1829); FR140 (1) amended. Diagnosis: .harness/evidence/e2e/2026-11-07T19-36-53-905Z-0yexq1/diagnosis.md ("Proposed fix").

Acceptance Criteria:
- M63zz-AC1: new unit test in server/src/jobs/stepDefinitions.test.ts, in a NEW `describe("unmatchedNewSteps slash alternation (M63zz, FR146)", ...)` block placed after the existing "unmatchedNewSteps literal slash (M63zr, FR140)" block: a TypeScript reply with two slash expressions (e.g. `Then("the a/b is shown")`, `When("I c/d it")`) plus three new feature lines where two are covered by the alternation reading (e.g. `the b is shown`, `I c it`) and one line no definition covers (e.g. `Then the page loads`) -> `unmatched` equals exactly that one line, `literalSlash` empty. Name it with "M63zz-AC1".
- M63zz-AC2 (unit part): new unit test: a reply with two slash-copied expressions, each copying the slash from its own feature line, e.g. lines `Then the file "src/routes/+page.svelte" exists` and `Then the file "src/lib/api.ts" is read`, definitions `Then("the file \"src/routes/+page.svelte\" exists", ...)` and `Then("the file \"src/lib/api.ts\" is read", ...)` -> both lines in `unmatched` AND both in `literalSlash`. Name it with "M63zz-AC2".
- M63zz-AC2 (feedback part): new test in server/src/http/jobsRedGate.test.ts inside the existing describe("step definitions and the red gate") block, modelled exactly on the existing "M63zr-AC3: a definition copying the slash ..." test (same `approved(...)`, `waitForFrozen`, `requests.slice(from)` pattern): a feature with two new lines each holding a quoted path with a slash, first reply copying both slashes, second reply using {string} for both (and whatever else is needed to pass the gate, as `slashFixed` does) -> the step_match_check event detail and the second request's last user message both contain "Unmatched feature steps", both feature lines, and LITERAL_SLASH_HINT; attempt 2 passes. Name it with "M63zz-AC2".
- Unit tests for step 3: an expression like `a//b thing` (empty alternative) and `the {string}/x` (alternative holding a brace) do not match a line they would otherwise wildcard (line reported unmatched). Name with "M63zz".
- M63zz-AC4: the ONLY changed existing assertion line: server/src/jobs/stepDefinitions.test.ts ~line 228 in test "falls back to silence for a regex literal, optional text, alternation or a computed pattern": `expect(run(step, "typescript", [ts("a/b")])).toEqual([]);` becomes `expect(run(step, "typescript", [ts("a/b")])).toEqual(["Then something odd"]);`. Do NOT change that test's name or any other existing line. The existing M63zr-AC2 test (`I have a cucumber/cuke` matching `I have a cuke`) and every other existing test must pass unchanged.

Relevant Files:
- server/src/jobs/stepDefinitions.ts (unmatchedNewSteps ~415-458, slashOnlyUnmodelled ~461, LITERAL_SLASH_HINT ~466)
- server/src/jobs/scenarios.ts (patternRegex ~87, patternUnmodelled ~110) - read only unless a small exported helper is genuinely cleaner there
- server/src/jobs/stepDefinitions.test.ts (~209-290)
- server/src/http/jobsRedGate.test.ts (fixtures ~60-200, M63zr-AC3 tests ~288-311)
- server/src/jobs/jobs.ts ~1932-1960 (how the step-matching feedback is built; read only)

Files Allowed To Change:
- server/src/jobs/stepDefinitions.ts
- server/src/jobs/scenarios.ts (only to export a small helper, no behaviour change to existing functions)
- server/src/jobs/stepDefinitions.test.ts (additions + the ONE allowed line)
- server/src/http/jobsRedGate.test.ts (additions only)

Constraints:
- Follow existing repository patterns; Red -> Green -> Refactor (write the new tests first, see them fail, then implement).
- Do not change unrelated behaviour. Do not introduce dependencies.
- Do not weaken tests. No existing expect line may change except the one named above. If another existing assertion would need to change, STOP and return BLOCKED naming it.
- Do not touch .harness/evidence, do not commit, never git stash/reset/restore/checkout/clean. Do not start or restart any server; never touch 127.0.0.1:7789.
- Do not run the full test suite. Run tests in the foreground only.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/stepDefinitions.test.ts src/http/jobsRedGate.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts)
- Unresolved issues
