TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "small isolated change to one pure function with stated inputs and outputs and a replay fixture as oracle".

Goal:
FR204 (1): the climbing-path check `correctClimbingPaths` in /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/redPaths.ts also follows simple top-level folder aliases. Today it only treats a `resolve(...)`/`join(...)` call as "built from the test's own folder" when the first argument is literally `import.meta.dir`, `import.meta.dirname` or `__dirname` (`DIR_ARGUMENT`, line 12; check ~line 96). A red test that writes `const root = import.meta.dir;` then `join(root, "../index.html")` slips through.

Required behaviour:
1. Before scanning, collect the names bound at the TOP LEVEL of the test source (use the comment/string-stripped `codeOnly(source)` text as the existing code does, so names in comments/strings do not count) by `const NAME = X`, `let NAME = X`, `var NAME = X` where X is exactly `import.meta.dir`, `import.meta.dirname` or `__dirname` (optional trailing `;`), and also `dirname(fileURLToPath(import.meta.url))` / `path.dirname(fileURLToPath(import.meta.url))` when it is that simple literal form. "Top level" = brace depth 0 (not inside a function, block or describe callback).
2. A name that is assigned again anywhere in the file (e.g. `root = ...`, `root += ...`, or a second declaration) is NOT an alias.
3. A call whose first argument is exactly such an alias name is treated exactly like one whose first argument is `import.meta.dir`: the surplus `..` is dropped when the named file is a task file or exists (same correction text/edits as today); otherwise today's plain reason is returned. In the reason's suggested form, keep using the call's own first argument text (e.g. `join(root, 'index.html')`), as today's code does with `source.slice(args[0]...)`.
4. An alias call that does not climb above the root is left alone (no correction, no reason). Everything else in the function and in redContent.ts is unchanged.

Acceptance Criteria (M63zzzzh-AC1, AC2 in .harness/milestones.md section "## M63zzzzh"; FR204 in .harness/requirements.md lines 3866-3900):
- AC1: New unit tests (new file server/src/jobs/redClimbingAlias.test.ts) cover: `const` alias of import.meta.dir climbing to a task file -> corrected; `let` alias; `var` alias; alias of `import.meta.dirname`; alias of `__dirname`; alias where the file is not a task file but `exists` returns true -> corrected; alias where file neither task file nor exists -> today's plain reason (assert it starts with "Red stage:" and mentions "points outside the project"); a reassigned name (`let root = import.meta.dir; root = "/tmp";`) -> left alone; an alias that does not climb (`join(root, "index.html")` at root) -> left alone; an alias declared inside a function body (not top level) -> left alone. Write them first and see them fail (red), then implement (green).
- AC2: A red replay case (in the same new test file, or a new file e.g. server/src/jobs/redClimbingAliasReplay.test.ts) loads the committed fixture server/fixtures/red-tests/tests/2026-11-11T08-06-04-160Z-dv17lz__7b19b353__t2-a1.json (read its `text` field; see how server/src/jobs/redReplay.ts / redReplay.test.ts load fixtures) and runs it through the red content step (the function in server/src/jobs/redContent.ts that calls correctClimbingPaths — find how existing tests such as src/jobs/redContent.test.ts / src/jobs/taskRedGreenClimbing.test.ts call it) with test file `index.test.ts` and task files `index.html`, `src/main.tsx`, `index.css`, `tsconfig.json` (exists may return false for everything). Assert: reason null, exactly six corrections (or six corrected paths — check what the fixture contains; the diagnosis says six `join(root, "../...")` paths), and the returned source contains no `..` inside any join/resolve path argument (simplest: `expect(source).not.toContain('"../')` and `not.toContain("'../")`). If the fixture actually has a different number of climbing paths than six, STOP and report the number rather than changing the assertion.
- Existing tests pass unmodified: do not edit any existing test file.

Relevant Files:
- server/src/jobs/redPaths.ts (change)
- server/src/jobs/redContent.ts (read only: where correctClimbingPaths is called)
- server/src/jobs/redClimbingPaths.test.ts, server/src/jobs/redPathsDetail.test.ts, server/src/jobs/taskRedGreenClimbing.test.ts (read for patterns)
- server/src/jobs/redReplay.ts, server/src/jobs/redReplay.test.ts, server/fixtures/red-tests/{labels.json,known-wrong.json}

Files Allowed To Change:
- server/src/jobs/redPaths.ts
- server/src/jobs/redClimbingAlias.test.ts (new)
- server/src/jobs/redClimbingAliasReplay.test.ts (new, optional)

Constraints:
- Do not edit any existing test file, labels.json, known-wrong.json, any fixture, any prompt or schema file.
- If the red replay (redReplay.test.ts) newly reports a wrong fixture after your change, STOP and report which fixture and why; do not edit labels or known-wrong.
- No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean, push). Never discard uncommitted work; others' uncommitted files are not yours.
- Never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (you need none). Never copy tokens anywhere.
- Run each test command once in the foreground with a timeout; never background; no sleep/poll loops; no full test suite.
- Another worker is editing server/src/jobs/planAccept.ts and adding planAccept test files at the same time; typecheck errors located only in those files are not yours — report them, do not fix them.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redClimbingAlias.test.ts src/jobs/redClimbingPaths.test.ts src/jobs/redPathsDetail.test.ts src/jobs/taskRedGreenClimbing.test.ts src/jobs/redContent.test.ts $(ls src/jobs/redClimbingAliasReplay.test.ts 2>/dev/null) && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts && bun test src/jobs/planReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts per command)
- Unresolved issues
