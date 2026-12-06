TASK M63zzzy-T1 — a red-stage "./" or "../" string literal is read from the test file's folder, plus an outOfTaskDecision backstop, plus the q4z53o red-test replay (FR195 (1)-(3); AC194 (a), (b), (c); M63zzzy-AC1, AC2, AC3)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "ordinary implementation: one function's resolution rule plus a backstop in one production file; oracle is new unit tests and two committed fixtures; the red replay and plan replay must keep their scores".

Context:
In run 2026-11-10T09-50-36-124Z-q4z53o, job 0005d750's first task (files src/App.css, src/App.tsx; test file src/App.test.ts) was turned down twice with "Red stage: src/App.test.ts reads App.css, which this task may not create. Test only this task's files: src/App.css, src/App.tsx." The test held `const cssPath = "./App.css";` and `vi.mock('./App.css', ...)`. These are string literals that are NOT import specifiers (SPECIFIER_PREFIX in server/src/jobs/redTestShape.ts covers only from/import/require(/import(), so `literalCandidate` (redTestShape.ts ~line 135) handles them: it does `withoutDotSlash(posix.normalize(literal))` — root-relative, giving `App.css`, not `src/App.css`. Its FR185 (2) next-to-the-test fallback runs only under `if (!literal.includes("/"))`, and "./App.css" contains "/". Then `splitOutOfTaskPaths` (FR185 (3)) compares exactly, so `App.css` was kept as out of task.

Goal:
(1) In literalCandidate: a literal starting with "./" or "../" is resolved with resolveSpecifier(testFile, literal) (as importCandidate does). It is NOT a candidate (return null) when that resolved path is: not in project (isInProject), the test file, a task file, or an existing file (exists) — and also not when its root-relative reading (withoutDotSlash(posix.normalize(literal))) is a task file or an existing file. When flagged, return the path resolved from the test file's folder (`./Other.css` in src/App.test.ts is `src/Other.css`). Literals without a leading ./ or ../ (e.g. `src/App.css`, `vite.config.ts`, `App.css`) are handled exactly as today (including the bare-name FR185 (2) branch). Keep the existing PLAIN_PATH / whitespace / leading "/" / FILE_EXTENSIONS guards first, unchanged.
(2) Backstop in outOfTaskDecision: in addition to what splitOutOfTaskPaths drops, also drop (into `dropped`, as a checker fault) any flagged path p for which resolveSpecifier(testFile, "./" + withoutDotSlash(p)) is one of the task files (compare without leading "./"). `reason` is null when nothing is left in kept; otherwise computed from the kept paths as today. splitOutOfTaskPaths keeps its existing behaviour and signature (you may add a new optional argument or a separate helper; existing callers unchanged). Do not change outOfTaskReason's text.
(3) Tests in a NEW file server/src/jobs/redTestShapeDotSlash.test.ts (bun:test, follow redTestShape.test.ts's style):
  (a) outOfTaskPaths("src/App.test.ts", source, ["src/App.css", "src/App.tsx"], exists = () => false) gives [] for each of: `const cssPath = "./App.css";`, `vi.mock('./App.css', () => ({}))`, `mock.module("./App.css", () => ({}))` (each in a small realistic test source that also imports from "./App" so other paths are not raised; keep expects focused on the out-of-task result);
  (b) `const p = "./Other.css";` with the same task files and nothing existing gives ["src/Other.css"];
  (c) literals without ./ or ../ are read as before: e.g. `"src/Other.css"` gives ["src/Other.css"], `"src/App.css"` gives [], and a bare `"Other.css"` gives ["Other.css"] (confirm each against the code BEFORE your change — they must pass both before and after);
  (d) "../" case: test file src/components/App.test.ts, literal "../App.css", task files ["src/App.css"] gives [];
  (e) outOfTaskDecision("src/App.test.ts", ["App.css"], ["src/App.css", "src/App.tsx"]) gives { reason: null, dropped: ["App.css"] }; with ["App.css", "src/Other.css"] it gives dropped ["App.css"] and a reason that names src/Other.css and not "reads App.css";
  (f) splitOutOfTaskPaths(["App.css"], ["src/App.css"]) still gives { kept: ["App.css"], dropped: [] } (existing behaviour unchanged);
  (g) replay: read the JSON fixtures server/fixtures/red-tests/tests/2026-11-10T09-50-36-124Z-q4z53o__0005d750__t0-a1.json and ...__t0-a2.json (fields include test_file and text; find the task files in the fixture — look at its fields, e.g. task_files/files/context; use loadRedFixtures/RedTestFixture types from server/src/jobs/redReplay.ts if convenient, and the fixture's own existing-files list for `exists` if it records one, else () => false). Assert outOfTaskPaths(fixture.test_file, fixture.text, <fixture task files>, exists) is [] for both. If the fixture does not record task files, use ["src/App.css", "src/App.tsx"] and say so in Summary.
  Each new test asserting new behaviour must fail before the production change (Red) — show the failing run, then the passing run.

Relevant Files:
- server/src/jobs/redTestShape.ts (literalCandidate, resolveSpecifier, importCandidate, outOfTaskPaths, splitOutOfTaskPaths, outOfTaskDecision)
- server/src/jobs/redTestShape.test.ts, server/src/jobs/redTestShapeBareName.test.ts (patterns; do not edit)
- server/src/jobs/taskRedGreen.ts (caller of outOfTaskPaths / outOfTaskDecision; read only, do not edit)
- server/src/jobs/redReplay.ts, server/src/jobs/redReplay.test.ts, server/fixtures/red-tests/known-wrong.json, labels.json
- server/fixtures/red-tests/tests/2026-11-10T09-50-36-124Z-q4z53o__0005d750__t0-a{1,2}.json

Files Allowed To Change:
- server/src/jobs/redTestShape.ts (literalCandidate and outOfTaskDecision, plus a small helper if needed)
- server/src/jobs/redTestShapeDotSlash.test.ts (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits); never touch main; never restart com.harness.server, never use launchctl; no requests to 127.0.0.1:7789; do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (.harness/**, reports/, research_notes/, server/scripts/e2e-runner-package.test.ts) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; keep each bun test command to about 8 files; never run the whole server suite; never copy tokens into any file, log or message.
- Existing tests' assertions must stay unchanged; do not edit any existing test file. If an existing test fails because of the change, return BLOCKED naming the test and assertion (do not edit it).
- Unchanged: importCandidate, test-title skipping, bare-name handling (FR185 (2), FR191), every prompt and schema, the other red-stage checks (including onlyFixedValueChecks "compares fixed values"), taskRedGreen.ts.
- If redReplay.test.ts or planReplay.test.ts fails after your change, do not edit fixtures, known-wrong.json, labels.json or accepted.json: return BLOCKED with the failing id(s).
- Build Red -> Green -> Refactor. Do not edit anything under .harness/ or server/fixtures/.

Tests:
cd server && bun test src/jobs/redTestShapeDotSlash.test.ts src/jobs/redTestShape.test.ts src/jobs/redTestShapeBareName.test.ts src/jobs/redContent.test.ts
cd server && bun test src/http/jobsOutOfTaskFault.test.ts src/http/jobsRedTestShape.test.ts
cd server && bun test src/jobs/redReplay.test.ts src/jobs/planReplay.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (pass/fail counts and exit status per command)
- Unresolved issues
