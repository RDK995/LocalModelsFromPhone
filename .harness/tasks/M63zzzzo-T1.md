TASK M63zzzzo-T1 — import specifiers match only importable task files (FR211 (1))

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — a matching-rule change in a shared checker with replay gates; ordinary implementation.

Read first: .harness/tasks/_M63zzzzo-rules.txt (session hard rules; obey all).

Goal:
In server/src/jobs/redTestShape.ts, an import specifier (a string literal with `isSpecifier` true from `stringLiterals`: static
import/export ... from, dynamic import(), require()) matches a task file by stripping that task file's ending ONLY when the task
file's ending is importable: .ts .tsx .js .jsx .mjs .cjs (IMPORT_EXTENSIONS) plus .svelte .vue .json. A specifier never matches,
by stripping, a task file with any other ending (.feature, .md, .txt, .css, .html, ...). Exact matches are unchanged
(`./styles.css` for task file `styles.css` still matches). Applies in `importCandidate` (out-of-task paths) and in
`testUsesTaskFiles` (for literals that are specifiers). Non-specifier literals (paths read in strings) keep today's matching,
including the FR191 bare-name rule in testUsesTaskFiles.

Relevant Requirements:
- .harness/requirements.md FR211 lines 4138-4191 (item (1), and test (5)(c)); AC210 lines 5909-5918. Read them verbatim.

Acceptance Criteria (this task's share of M63zzzzo-AC3), in a NEW test file server/src/jobs/redMissingImport.test.ts:
- outOfTaskPaths / testUsesTaskFiles still match: `./word_count` (specifier) against task file features/word_count.ts with the test
  at features/word_count.test.ts; `./+page.svelte` against src/routes/+page.svelte (test in src/routes/); `./App` against src/App.tsx
  (test in src/).
- testUsesTaskFiles("features/word_count.test.ts", source, ["features/word_count.feature", "package.json"]) is false when the
  source's only specifier is `./word_count` (e.g. `const m = await import("./word_count");` plus an expect on m), and true when
  the source also reads "./word_count.feature" or "features/word_count.feature" in a non-specifier string.
- outOfTaskPaths("features/word_count.test.ts", <source importing "./word_count">, ["features/word_count.feature","package.json"],
  exists=()=>false) now includes "features/word_count" (today it is empty).
- An exact specifier match `./styles.css` against task file styles.css is still not flagged.

Relevant Files:
- server/src/jobs/redTestShape.ts (matchesCandidate ~51, stringLiterals ~80, testUsesTaskFiles ~96, importCandidate ~111)
- existing tests for patterns: server/src/jobs/redTestShape.test.ts, server/src/jobs/redOutOfTaskCertain.test.ts

Files Allowed To Change:
- server/src/jobs/redTestShape.ts
- server/src/jobs/redMissingImport.test.ts (new)

Constraints:
- Follow existing repository patterns (FR-referencing doc comments, bun:test). Keep matchesCandidate's behaviour for non-specifier
  literals; add a specifier-aware variant or parameter.
- Do not change unrelated behaviour. Prompts, schemas unchanged. Do not introduce dependencies.
- Do not weaken tests; no existing test file's expect lines change. If an existing test fails because of this change, stop and
  return BLOCKED naming file:line.
- Red -> Green -> Refactor: write the new tests first and see them fail.

Tests:
- cd server && bun test src/jobs/redMissingImport.test.ts src/jobs/redTestShape.test.ts src/jobs/redOutOfTaskCertain.test.ts src/jobs/redClimbingPaths.test.ts src/jobs/redClimbingAliasReplay.test.ts
- cd server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts
- cd server && bun run typecheck

Return:
- the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact,
  Completed Work, Remaining Work, Unresolved Issues). Write test output to .harness/evidence/M63zzzzo-T1-worker.log. Include the
  red replay's score line ("red tests: good accepted ...") and the plan replay's ("accepted N of M ...") verbatim.
