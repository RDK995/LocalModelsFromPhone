TASK M63zzzu-T1 — bare-name match in testUsesTaskFiles and the "Read ..." turn-down text (FR191 (1), (2))

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "small isolated change to two pure functions in one file with stated inputs and outputs and new unit tests as oracle".

Goal:
In server/src/jobs/redTestShape.ts:
(1) testUsesTaskFiles (line ~96): today each string literal is resolved with resolveSpecifier(testFile, literal), which treats a literal without ./ or ../ as root-relative, so 'index.html' in src/index.test.ts never matches task file src/index.html. Add: a string literal with no '/' that is NOT a describe/it/test title (stringLiterals already returns `isTitle`) is ALSO resolved next to the test file, resolveSpecifier(testFile, "./" + literal), and counts when matchesCandidate(near, candidate) for any candidate. Keep the existing root-relative match exactly as is (titles still count there as today - do not change existing behaviour). Do not mutate inputs.
(2) usesNoTaskFileReason (line ~255): when `files` is non-empty and EVERY file has a non-importable extension (.html, .htm, .css, .scss, .sass, .less, .json, .md, .txt, .svg; case-insensitive on the extension is fine), the text ends with "Read <files joined by ', '> in the test file." instead of "Import the code under test in the test file." - i.e. `Red stage: ${testFile} does not use ${files.join(", ")}, so it cannot fail because that code is missing. Read ${files.join(", ")} in the test file.` Any other list (including an empty list, or a list with any .ts/.tsx/.js/.svelte/etc. file) keeps today's text word for word.
Do NOT change literalCandidate, importCandidate, outOfTaskPaths, or any other check, prompt, or file.

Relevant Requirements:
FR191 (1), (2) in .harness/requirements.md (search "[FR191]"); AC190 (a), (c).

Acceptance Criteria (tests in a NEW file server/src/jobs/redTestShapeBareName.test.ts, bun:test, following the style of server/src/jobs/redTestShape.test.ts):
- testUsesTaskFiles("src/index.test.ts", source, ["src/index.html"]) is true when source reads the page with `readFileSync(path.join(__dirname, 'index.html'), 'utf8')`, and true for `path.resolve(__dirname, "index.html")`.
- With task file src/index.html, a source whose only file literal is bare 'other.html' is false.
- A source where 'index.html' appears only as a describe/it/test title (e.g. `test('index.html', () => { expect(1).toBe(1) })` and `describe("index.html", ...)`) is false for task file src/index.html.
- The root-relative match still works: test file tests/a.test.ts with literal 'src/x.ts' and task file src/x.ts is true; and './index.html' relative still true.
- Inputs not mutated: the files array (frozen or deep-compared copy) is unchanged after the call.
- usesNoTaskFileReason("src/index.test.ts", ["src/index.html"]) === "Red stage: src/index.test.ts does not use src/index.html, so it cannot fail because that code is missing. Read src/index.html in the test file."; same shape for ["src/a.css", "src/b.json"]; usesNoTaskFileReason for ["src/routes/+page.svelte", "src/x.ts"] and for ["src/index.html", "src/x.ts"] equals the old text exactly ("... Import the code under test in the test file.").
- All existing tests in the Tests list still pass, with no change to any existing test file.

Relevant Files:
- server/src/jobs/redTestShape.ts (resolveSpecifier ~42, matchesCandidate ~51, stringLiterals ~80, testUsesTaskFiles ~96, usesNoTaskFileReason ~255)
- server/src/jobs/redTestShape.test.ts (style reference; do not edit)
- server/src/jobs/redContent.ts (caller at ~44; do not edit)

Files Allowed To Change:
- server/src/jobs/redTestShape.ts
- server/src/jobs/redTestShapeBareName.test.ts (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzu-bare-name-task-file); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected; test server 127.0.0.1:7799 is fine); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message.
- Other tasks of this milestone may be running at the same time in this working tree on other files (T0: .harness/milestones.md and .harness/archive/; T1: server/src/jobs/redTestShape.ts, server/src/jobs/redTestShapeBareName.test.ts; T2: server/src/jobs/redContentBareName.test.ts, server/src/http/jobsRedBareName.test.ts). Touch only your own Files Allowed To Change.
- Tests: only the focused tests named under Tests, each bun test command in the foreground from server/ (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests (new files) is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.
- Do not edit .harness/state.json.
- Downloads of a needed package from the normal npm registry are allowed.

Tests:
cd server && bun test src/jobs/redTestShapeBareName.test.ts src/jobs/redTestShape.test.ts src/jobs/redContent.test.ts src/jobs/taskRedGreen.test.ts src/jobs/redClimbingPaths.test.ts src/jobs/redPathsDetail.test.ts
cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (pass/fail counts and exit status per command)
- Unresolved issues
