TASK M63zzzo-T1 — a test title or a bare file name next to the test is not an out-of-task path

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "one small pure function (literalCandidate) with stated inputs and outputs, settled by unit tests".

Goal:
In server/src/jobs/redTestShape.ts, outOfTaskPaths no longer flags (a) a string literal that is the first argument of a describe(/it(/test( call, nor (b) a literal with no "/" whose base name equals a task file's base name, or that resolves next to the test file to a task file or an existing file. Everything else it flags today is still flagged.

Relevant Requirements:
.harness/requirements.md FR185 (2) and (4), AC184 (a) (grep -n 'FR185\|AC184' .harness/requirements.md and read those lines). Background: e2e run 2026-11-09T21-48-31-247Z-c0sinu — red test src/routes/+page.test.ts for task file src/routes/+page.svelte contained `import Page from './+page.svelte'` and `describe('+page.svelte', () => { ... })`; literalCandidate read the title '+page.svelte' as the root path +page.svelte (missing, not a task file) and the red stage was wrongly turned down.

Acceptance Criteria:
- outOfTaskPaths: a string literal that is the first argument of describe/it/test (also allow the .only/.skip/.todo/.each forms, e.g. describe.only( , test.skip( ) naming a file is never a candidate.
- A literal with no "/" is not flagged when its base name equals the base name of one of the task files, or when resolveSpecifier(testFile, './' + literal) gives a task file or a path for which exists(path) is true.
- Run c0sinu's shape: testFile 'src/routes/+page.test.ts', source with `import Page from './+page.svelte'` and `describe('+page.svelte', () => { test('renders', () => { expect(Page).toBeDefined(); }); })` (add a render-like line if you like), taskFiles ['src/routes/+page.svelte', 'src/routes/+page.test.ts'], exists always false -> [].
- In the same file, a read of the missing non-task 'src/lib/other.ts' (e.g. readFileSync('src/lib/other.ts')) is still flagged -> ['src/lib/other.ts'].
- A bare missing non-task 'vite.config.ts' read by a root-level test (testFile 'app.test.ts', taskFiles ['app.ts','app.test.ts'], exists false) is still flagged -> ['vite.config.ts'].
- Inputs (the taskFiles array) are not mutated (check with a frozen or copied array).
- Unchanged: importCandidate and FR182's specifier rules, the slash-literal rules (a literal containing "/" is judged exactly as today), outOfTaskReason, and every other export of the file.

Relevant Files:
- server/src/jobs/redTestShape.ts (literalCandidate ~line 105, outOfTaskPaths ~line 120, stringLiterals ~line 60, resolveSpecifier ~line 42)
- server/src/jobs/redTestShape.test.ts (existing FR182 tests show the style; add a new describe block for FR185 (2))

Files Allowed To Change:
- server/src/jobs/redTestShape.ts
- server/src/jobs/redTestShape.test.ts (add tests only)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- To know whether a literal is a describe/it/test first argument you will need its position in the source (stringLiterals currently drops it); extend the internal helper as needed, keeping outOfTaskPaths's signature and return shape.
- Another task of this milestone may be running at the same time in .harness/ only. Do not touch .harness/.
- Hard rules (unattended run): never push; never commit, merge into or switch to main/master (do not commit at all and do not switch branches; the orchestrator commits); never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, server/fixtures/plan-replies/replies/*, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message. Package downloads from the normal registry are allowed if needed (none expected).
- Tests: only the focused tests named under Tests, each bun test group in the foreground (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redTestShape.test.ts src/jobs/taskRedGreen.test.ts src/http/jobsRedTestShape.test.ts && bun test src/jobs/planReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts per command, typecheck exit)
- Unresolved issues
