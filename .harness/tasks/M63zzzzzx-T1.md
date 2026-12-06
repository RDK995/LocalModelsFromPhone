TASK M63zzzzzx-T1  (tier: Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: extract an existing lib-only branch into its own exported function in one 52-line file, plus unit tests with stated inputs/outputs)

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzx-rules.txt (session rules; follow exactly).

Goal:
FR240 (1): in server/src/jobs/reactTsconfig.ts export a new function `setTsconfigDom(worktree: string): ReactTsconfigResult` that adds "DOM"
to the worktree's root tsconfig.json `compilerOptions.lib` when lib is an array of strings none of which equals "dom" case-insensitively,
and changes nothing else. Same plain-JSON handling and same results as setTsconfigForReact:
  - missing file -> { kind: "not_set", reason: "tsconfig.json is missing" }
  - does not parse as plain JSON (e.g. has // comments) -> not_set "tsconfig.json does not parse as plain JSON"
  - not an object -> not_set "tsconfig.json is not a JSON object"; compilerOptions present but not an object -> not_set (same reason text as today)
  - lib absent, lib not an array, lib has a non-string entry, or lib already has dom in any case -> { kind: "unchanged" } and the file is not written
  - otherwise push "DOM", write JSON.stringify(parsed, null, detectIndent(text)) keeping the trailing newline rule, return
    { kind: "set", set: ['compilerOptions.lib +"DOM"'] }
Share the code: factor the read/parse/validate and the lib step into private helpers used by both functions, so setTsconfigForReact's
behaviour and results stay exactly the same (its existing tests in src/jobs/reactTsconfig.test.ts must pass unchanged). Update the file's
top doc comment to mention FR240 and the new export.

Red -> Green -> Refactor: write the new test file first, see it fail (missing export), then implement.

Relevant Requirements:
FR240 (1) and (3); AC239. Milestone criterion M63zzzzzx-AC1.

Acceptance Criteria (new test file server/src/jobs/tsconfigDom.test.ts, temp dirs like reactTsconfig.test.ts):
- {"compilerOptions":{"lib":["ES2022"]}} with 2-space indent -> set, set list ['compilerOptions.lib +"DOM"'], file lib becomes ["ES2022","DOM"],
  indentation (2 spaces; also a tab-indented case) and trailing newline kept, no "jsx" key added.
- lib ["ES2022","dom"] and ["ES2022","Dom"] -> unchanged, file bytes identical.
- lib absent (compilerOptions with only target) -> unchanged, bytes identical; no compilerOptions at all -> unchanged.
- lib ["ES2022", 5] -> unchanged, bytes identical.
- tsconfig with a // comment -> not_set with reason containing "plain JSON", bytes identical; missing file -> not_set "tsconfig.json is missing";
  a JSON array file -> not_set.
- setTsconfigForReact on {"compilerOptions":{"lib":["ES2022"]}} still returns set with both jsx and lib entries (one test).
- Existing src/jobs/reactTsconfig.test.ts passes unchanged.

Relevant Files:
- server/src/jobs/reactTsconfig.ts
- server/src/jobs/reactTsconfig.test.ts (pattern; do not edit)

Files Allowed To Change:
- server/src/jobs/reactTsconfig.ts
- server/src/jobs/tsconfigDom.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Do not wire the function into jobs.ts (later tasks do that).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/tsconfigDom.test.ts src/jobs/reactTsconfig.test.ts
then TC: bun run typecheck

Return:
- Summary
- Files changed
- Tests run (command, pass/fail counts)
- Test result (PASS/FAIL/BLOCKED)
- Unresolved issues
