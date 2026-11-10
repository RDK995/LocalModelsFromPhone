TASK M63zzzs-T1 — climbing-path correction and turn-down in the red content check (FR189 (1), (2))

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new tokenizer-based source rewrite inside the red gate; ordinary implementation with a clear unit-test oracle".

Goal:
A red-stage test at the project root that reads `resolve(import.meta.dir, '..', 'vite.config.ts')` points one folder ABOVE the project (the job's worktree), so it can never pass. The red content check (`redContentCheck` in server/src/jobs/redContent.ts; helpers and the tokenizer used by the other red checks in server/src/jobs/redTestShape.ts) must correct such paths, or turn the test down with a plain reason, before it is locked.

Build:
1. A pure helper (new file server/src/jobs/redPaths.ts, or inside redTestShape.ts — your choice; reuse the SAME tokenizer the other red checks use so comments and plain strings are ignored) that finds calls `resolve(...)`, `join(...)`, `path.resolve(...)`, `path.join(...)`, `posix.resolve/join(...)`, `path.posix.resolve/join(...)` whose FIRST argument is `import.meta.dir`, `import.meta.dirname` or `__dirname` and whose OTHER arguments are ALL string literals ('..', "..", `..` without ${}). Calls with any non-literal argument are left alone.
2. For each such call, work out the target relative to the project root: posix.normalize(posix.join(posix.dirname(testFile), ...literals)). testFile is relative to the project root (e.g. `vite.config.test.ts`, `src/a.test.ts`). If the result does not start with '..' the path stays inside the project: leave it unchanged.
3. If it climbs above the root: the left-over path is the normalized result with its leading '../' segments stripped (e.g. `vite.config.ts`). If the left-over path is one of `taskFiles` (when given) or `exists(leftOver)` is true: rewrite the call so it resolves to dirname(testFile)/... -> leftOver, by removing exactly the extra climb (remove the surplus standalone '..' arguments; if the climb is inside a literal like '../vite.config.ts', trim its leading '../' segments). Keep the original quote style and the rest of the source byte-identical. Example: root `vite.config.test.ts` with `resolve(import.meta.dir, '..', 'vite.config.ts')` -> `resolve(import.meta.dir, 'vite.config.ts')`.
4. If it climbs above the root and the left-over path is neither a task file nor existing: turn the test down. `reason` is a plain sentence naming the test file, the path call AS WRITTEN, that it points outside the project (above the project's root folder), and the form to use (e.g. `resolve(import.meta.dir, '<left-over relative to the test's folder>')`). Start it with "Red stage:" like the other reasons in redContent.ts.
5. Wire into redContentCheck: run the correction on the source after the missing-import repair; `result.source` returns the rewritten source when anything was corrected (exactly like the import repair does), and a new OPTIONAL field on RedContentResult `pathsCorrected?: { before: string; after: string }[]` lists each correction (before = the original call text, after = the rewritten call text); ABSENT when nothing was corrected (same convention as outOfTaskCheckerFault). The turn-down sets `reason` as above. Subsequent checks in redContentCheck run on the corrected source. Do not mutate inputs (taskFiles arrays etc.).
This interface (`pathsCorrected` on RedContentResult, absent when none) is depended on by later tasks — keep the name and shape exactly.

Relevant Requirements:
.harness/requirements.md FR189 (line 3253 onward, parts (1), (2), (6)) and AC188 (lines 4831-4840, (a), (b), (e)).

Acceptance Criteria:
- Root-level test with `resolve(import.meta.dir, '..', 'vite.config.ts')` and `resolve(import.meta.dir, '..', 'index.html')` (both task files) comes back with both corrected to `resolve(import.meta.dir, 'vite.config.ts')` / `resolve(import.meta.dir, 'index.html')`, reason null, pathsCorrected lists both before/after. Same for join, path.resolve, path.join, import.meta.dirname, __dirname forms, and for a file not in taskFiles but `exists` true.
- The same test placed in `src/` (e.g. `src/vite.config.test.ts`, so '..' stays inside the project) is unchanged, no pathsCorrected.
- The same words inside a comment or a plain string are ignored (unchanged, no correction, no turn-down).
- A climbing path to a file that is neither a task file nor existing is turned down with the reason containing the test file name, the call as written, "outside the project" (or equivalent plain words; assert on what you write), and the suggested form.
- Inputs not mutated (test with frozen arrays / compare copies).
- All existing redContent/redTestShape/redCrash tests still pass with assertions unchanged.

Relevant Files:
- server/src/jobs/redContent.ts (RedContentResult lines 10-19, redContentCheck lines 21+, import repair lines 31-33)
- server/src/jobs/redTestShape.ts (tokenizer / helpers)
- server/src/jobs/redContent.test.ts, server/src/jobs/redTestShape.test.ts (patterns to follow)

Files Allowed To Change:
- server/src/jobs/redContent.ts
- server/src/jobs/redTestShape.ts
- server/src/jobs/redPaths.ts (new, optional)
- server/src/jobs/redClimbingPaths.test.ts (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzs-red-climbing-paths); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, fixtures, reports/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message.
- 
Tests:
`cd server && bun test src/jobs/redClimbingPaths.test.ts src/jobs/redContent.test.ts src/jobs/redTestShape.test.ts src/jobs/redCrash.test.ts`

Also, always: `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts` and `cd server && bun run typecheck`.

Return:
- Summary
- Files changed
- Tests run (exact commands, exit status, pass/fail counts)
- Test result
- Unresolved issues
