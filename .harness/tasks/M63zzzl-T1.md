TASK M63zzzl-T1 — pure helper outOfTaskPaths and its reason in redTestShape.ts

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "pure helper with stated inputs/outputs and unit tests; nothing calls it yet (T2 wires it)".

Goal:
Add to server/src/jobs/redTestShape.ts two exported pure functions, outOfTaskPaths and outOfTaskReason, with unit tests appended (new describe blocks) to server/src/jobs/redTestShape.test.ts. Do not touch taskRedGreen.ts, jobs.ts or taskPlanDerive.ts (other tasks). Built red, green, refactor: write the tests first, see them fail, then implement.

Relevant Requirements:
FR182 (1), (2) (reason text) and (4) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 2985-3017; AC181 (a) lines 4486-4496. Milestone M63zzzl-AC1 in .harness/milestones.md section "## M63zzzl".

Specification:
1. `outOfTaskPaths(testFile: string, source: string, taskFiles: readonly string[], exists: (path: string) => boolean): string[]`
   Paths are compared without a leading "./" (use the module's withoutDotSlash) and posix-normalised. `exists` takes a path relative to the project root.
   Candidates, in order of first appearance in `source`, without repeats:
   A. Import specifiers: `import ... from "<s>"`, side-effect `import "<s>"`, `export ... from "<s>"`, `require("<s>")`, `import("<s>")` (single, double or backtick quotes without `${`). Only specifiers starting with "./" or "../" are candidates, resolved from the test file's folder exactly as the existing resolveSpecifier does. Non-relative specifiers (react, fs, node:fs, bun:test, @scope/pkg, lodash/fp) are never candidates.
   B. Every other string literal (the module's STRING_LITERAL scan; skip literals already taken as import specifiers; skip backtick literals containing `${`) is a candidate only when ALL hold: it has no whitespace; it matches /^[A-Za-z0-9_.\-\/+\[\]]+$/ (so no '@', ':', '<', '(', quotes etc. — URLs, node:/bun: names, scoped packages, HTML snippets and calls are out); it does not start with "/"; and its last path segment ends in one of these extensions: .ts .tsx .js .jsx .mjs .cjs .json .html .htm .css .scss .sass .less .svelte .vue .md .txt .yml .yaml .toml .py .svg .png .jpg .jpeg .gif .ico .xml .csv .sh .lock. (A literal with "/" but no such extension, e.g. "text/html" or "lodash/fp", is treated as a bare package specifier and is not a candidate.) It is resolved from the project root: withoutDotSlash(posix.normalize(literal)).
   A resolved path that is "." or "" or starts with "../" is dropped.
   A candidate is NOT returned when any holds:
   - it equals one of taskFiles (without "./"), or (import specifiers only) equals a task file with that file's extension removed (as matchesCandidate does);
   - it equals the test file;
   - exists(path) is true;
   - (import specifiers only, no extension in the specifier's last segment) exists(path + e) or exists(path + "/index" + e) for some e in [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"];
   - (import specifiers ending in ".js") the same path with ".ts" or ".tsx" instead is a task file or exists.
   Pure: never mutates taskFiles; calls only `exists` for file system facts.
2. `outOfTaskReason(testFile: string, paths: readonly string[], taskFiles: readonly string[], owners?: ReadonlyMap<string, number>): string` returns exactly
   `Red stage: ${testFile} reads ${paths.join(", ")}, which this task may not create${o}. Test only this task's files: ${files.join(", ")}.`
   where files = taskFiles minus the test file (compared without "./"), input order; o = "" when owners is absent or none of the paths has an owner; otherwise ` (they belong to task ${nums.join(", task ")})` with nums the distinct owner numbers (1-based task numbers, as stored in the map) in the order of the paths that have one. Example: paths [vite.config.ts, src/main.tsx], owners {vite.config.ts→2, src/main.tsx→3} → "Red stage: package.test.ts reads vite.config.ts, src/main.tsx, which this task may not create (they belong to task 2, task 3). Test only this task's files: package.json, index.html."
3. Update the module's top doc comment to mention FR182 (1).
4. Unit tests (AC1), at least:
   - Fixture: the real red test from run tbjuyo, verbatim, in /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzzl-tbjuyo-package.test.ts.txt. Embed it in the test file as a string constant (copy it exactly; comment that it is run 2026-11-09T18-33-53-308Z-tbjuyo's package.test.ts, job ab1b6ec1 task 1). testFile "package.test.ts", taskFiles ["package.json", "index.html"], exists () => false → ["vite.config.ts", "src/main.tsx"].
   - The same fixture with the two `it("should have vite.config.ts", ...)` and `it("should have src/main.tsx", ...)` blocks removed → [].
   - The fixture with exists returning true for "vite.config.ts" → ["src/main.tsx"].
   - Not flagged: the task's own files; the test file itself; react, bun:test, node:fs, fs, "@vitejs/plugin-react", "https://example.com/a.js", "text/html", "<div id=\"root\"></div>", "ReactDOM.createRoot".
   - An extensionless relative import `import { greet } from "./greet"` from "src/greet.test.ts": not flagged when exists("src/greet.ts") is true, or when exists("src/greet/index.ts") is true; flagged as "src/greet" when nothing exists and "src/greet.ts" is not a task file; not flagged when "src/greet.ts" is a task file.
   - `import x from "../src/a.js"` from "tests/a.test.ts" with task file "src/a.ts" → not flagged.
   - A repeated path appears once; order is order of first appearance.
   - Inputs not mutated (taskFiles deep-equal to a copy after the call).
   - outOfTaskReason exact strings: with owners (example above), with one owner only, without owners, with an owners map naming none of the paths (no bracket), and with the test file inside taskFiles (left out of the list).
   - Every existing test in redTestShape.test.ts still passes unchanged.

Relevant Files:
- server/src/jobs/redTestShape.ts (STRING_LITERAL line 12, withoutDotSlash 17, resolveSpecifier 29, matchesCandidate 38, testUsesTaskFiles 48 — reuse its specifier scan where it fits)
- server/src/jobs/redTestShape.test.ts (existing style; append only)

Files Allowed To Change:
- server/src/jobs/redTestShape.ts
- server/src/jobs/redTestShape.test.ts (append new tests only; no existing line changed or removed)

Constraints:
- Follow existing repository patterns (TypeScript, bun:test, comments citing FR182).
- Do not change the behaviour of existing exports. Do not introduce dependencies.
- Do not weaken tests; no existing test line changed or removed.
- Hard rules: never push; never commit, merge into or switch to main/master (do not commit at all, and do not switch branches; the orchestrator commits); never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence) untouched; no shell polling loops (no while/until, no sleep-and-check); run tests once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message; packages may be downloaded from the normal registry if needed.
- Other tasks of this milestone may be running at the same time in the same tree and may have uncommitted changes in files not on your list. Do not touch them and do not undo them.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redTestShape.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
