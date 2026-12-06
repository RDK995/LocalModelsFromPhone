TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION - a new source-text correction that must parse string/template literal escapes correctly; ordinary implementation with a unit-test oracle.

Goal:
FR158 part 1. In /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/importCorrections.ts add a correction run inside `correctStepFileImports` (TypeScript files only - it already skips non-.ts paths; jobs.ts calls it only for TypeScript, so no jobs.ts change is needed and records flow into the existing step_definitions_import_corrections events). Add `"regex_escape_doubled"` to `ImportCorrectionKind`.

Rule: for each `new RegExp(` in code (not inside a string or comment - use the existing `maskCode` to find code positions) whose first argument, after optional whitespace, is a string literal ('...' or "...") or a template literal (`...`), look at that literal only. Each single-backslash escape in it whose escaped character is one of `s S d D w W b B . / ( ) [ ] { } + * ? | ^ -` becomes a doubled backslash (`\s` -> `\\s`). Note `\b` in a string is a backspace in JS, still to be doubled (the user meant a word boundary). Leave as written: `\n \t \r \0 \\ \' \" \` \$`, a backslash-newline line continuation, `\u...` and `\x..` escapes, any other escape not in the list, and an already-doubled escape (`\\s` stays `\\s`: scan left to right, a `\\` pair is consumed as one unit). In a template literal leave `${...}` substitutions' contents untouched (do not double inside them). A `/regex/` literal, `new RegExp(someVariable)`, `new RegExp(a + "x")` where the first token is not a literal followed by `,` or `)`, and all text outside the first argument are unchanged. Practical scope: if the literal is followed (after whitespace) by something other than `,` or `)` (e.g. `+` concatenation), still correct only that literal (doubling a lost escape is always right). A file with nothing to correct is the same object. One correction record per corrected file and literal: `{ file, kind: "regex_escape_doubled", detail: "new RegExp(<literal, first 60 chars as written before the change>) lost <n> regex escape(s); now doubled" }` (detail wording may differ, but must say what changed).

Example: new RegExp(`import\s+.*?\s+from`) -> new RegExp(`import\\s+.*?\\s+from`); new RegExp("\d+\.\w\b") -> new RegExp("\\d+\\.\\w\\b") (one record each).

Build red, green, refactor: write the new tests first, see them fail, then change the code.

Relevant Requirements:
FR158 (1) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (read lines 2195-2236).

Acceptance Criteria (M63zzl-AC1):
- A TypeScript step file with new RegExp(`import\s+.*?\s+from`) and a quoted-string new RegExp("\d+\.\w\b") comes out with each such escape doubled and one regex_escape_doubled record per literal (two records for that file).
- \n, \$, an already-doubled escape, a /regex/ literal, a non-literal first argument and a file with no new RegExp( are left byte for byte; a file with nothing to correct is the same object (toBe).
- A Python file with the same text is left alone.
- `new RegExp(` inside a string or comment is not touched.
- Existing tests in server/src/jobs/importCorrections.test.ts and server/src/jobs/importCorrectionsFolderValues.test.ts pass unchanged (the existing import-correction tests compare correction lists; make sure files with no new RegExp( produce no new records).

Relevant Files:
- server/src/jobs/importCorrections.ts (lines 1-110: maskCode, literalEnd, correctStepFileImports)
- server/src/jobs/importCorrections.test.ts (read only, for style)

Files Allowed To Change:
- server/src/jobs/importCorrections.ts
- server/src/jobs/importCorrectionsRegexEscapes.test.ts (new)

Constraints:
- Do not edit any existing test file. New tests go in the new file, describe name starting "M63zzl-AC1".
- Beware writing test fixtures: the step file text must contain a single backslash, so in the test source use String.raw or doubled backslashes deliberately; assert on exact output strings.
- Another worker edits server/src/jobs/jobs.ts and server/src/http/jobsKeptPreviousStepFile.test.ts concurrently; do not touch them. If typecheck fails ONLY in files you did not change, report it rather than fixing it.
- Do not commit. Obey every rule in /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzl-HARD-RULES.txt.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/importCorrectionsRegexEscapes.test.ts src/jobs/importCorrections.test.ts src/jobs/importCorrectionsFolderValues.test.ts src/jobs/stepTraps.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Red evidence (which new tests failed before the code change)
- Unresolved issues

Previous Attempt (cumulative):
- Attempt 3 (Mid, sonnet): implemented fixRegexEscapes in importCorrections.ts and server/src/jobs/importCorrectionsRegexEscapes.test.ts (both still uncommitted in the working tree; build on them, do not start over). Tests 56/0, typecheck 0. Verifier FAIL because: (1) no test for "a file with no new RegExp( is left byte for byte / same object" (every fixture contained new RegExp(); add one, also asserting zero regex_escape_doubled records); (2) the ${...} substitution scan does not skip string/template literals inside the substitution: input new RegExp(`${ "}\d" }`) wrongly doubles the \d inside the substitution - fix the brace scan to skip nested string literals (and nested templates) and add a test; (3) the record-detail assertion is weak (toContain "2"/"4") - assert the record's file and kind and that detail names the literal. Optional, not required: new RegExp(/*c*/"\d") is not corrected (comment before the literal); handle it if trivial, else leave.
Escalated: tier (Mid -> Top, attempt 4).
