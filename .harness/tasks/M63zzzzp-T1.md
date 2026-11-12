TASK M63zzzzp-T1 — red-test import of the task's own code file corrected first (FR212 (1)) and the named send-back (FR212 (2)) in the pure red content check

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — new pure correction step and reason in a shared checker guarded by replay gates.

Read first: .harness/tasks/_M63zzzzp-rules.txt (session hard rules; obey all). Then read FR212 in .harness/requirements.md
(grep -n 'FR212' .harness/requirements.md; read that item in full, ~40 lines) and AC211.

Before changing anything, run `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts`
once and save the replay score lines (the red replay's "red tests: ..." line and the plan replay's "accepted N of M ..." line) as the
BEFORE scores in your log.

Goal:
In server/src/jobs/redContent.ts `redContentCheck`, after FR200's `correctFileEndings` and before FR211 (2)'s `correctMissingImports`,
add the FR212 (1) task-file import correction; and replace the reason used when `testUsesTaskFiles` fails with FR212 (2)'s named reason
when it applies. Put the new logic in a new module server/src/jobs/redTaskFileImport.ts (pure; no fs), e.g.
`correctTaskFileImports({ testFile, source, taskFiles, exists, packageName? }) -> { source, corrections: ImportCorrection[], corrected: string[] }`
and `taskFileImportReason({ testFile, source, taskFiles, exists }) -> string | null` (null when (2) does not apply). Names are your choice.

FR212 (1) rules (exact):
- Consider each import/export/require/import() specifier string literal in the test (not test titles; the same literals
  flaggedImportSpecifiers in redTestShape.ts walks). You may add an exported helper to redTestShape.ts that exposes the specifier
  literals or the "is this resolved" test, but must not change the behaviour of any existing export there.
- A specifier is "unresolved" when it resolves to no existing file (exists(path), or for an extensionless one path+IMPORT_EXTENSIONS
  or path/index+ext, as importCandidate does) and to no task file (matchesCandidate with specifier=true semantics). Resolved specifiers
  are never rewritten.
- Candidates = taskCodeFiles(testFile, taskFiles) restricted to importable endings (IMPORTABLE_ENDINGS in redTestShape.ts:
  .ts .tsx .js .jsx .mjs .cjs .svelte .vue .json).
- (a) relative specifier (starts with ./ or ../): its last path segment with any ending removed equals a candidate's base name with
  its ending removed -> if exactly ONE candidate matches, rewrite. Examples: test src/index.test.ts, task src/index.ts: "../index" ->
  "./index"; "./lib/countWords" -> "./countWords" for task src/countWords.ts.
- (b) bare specifier equal to packageName, or "@"+packageName, or exactly "." or "..": only when there is exactly one candidate and
  its base name without ending is "index" -> rewrite. Without packageName only "." and ".." can match under (b) (plus (a)).
  ("." and ".." are relative-looking; treat them under (b), not (a).)
- Zero or several matches: no rewrite.
- The rewritten specifier is the relative path from the test's folder to the candidate, starting with "./" or "../", with no ending
  when the original had no importable ending (same rule as rewrittenSpecifier in redMissingImport.ts — reuse it by exporting it if
  you like, without changing its behaviour).
- Every occurrence of the specifier in the source is replaced (as correctMissingImports does). Record { before, after } per rewritten
  specifier.
- The corrected source then goes to correctMissingImports; a rewritten specifier now resolves to a task file so it must not be
  flagged/offered to correctMissingImports (verify with a test).
- result.importsCorrected = task-file corrections followed by correctMissingImports' corrections (absent when both empty).
- New optional redContentCheck input `packageName?: string` (the project's package.json name). Callers that do not pass it are
  unchanged apart from rule (a) and the "."/".." part of (b). Do NOT change checkRedStage in this task (T2 does that).

FR212 (2) rule (exact): when testUsesTaskFiles(testFile, source, taskFiles) is false (at the existing line), AND the test has a
specifier that is relative ("./", "../", ".", "..") or bare-but-not-a-package — interpret "bare non-package" as: a bare specifier that
is not a node/bun built-in and not a dependency; to keep this certain, apply (2) ONLY to relative specifiers ("./", "../", ".", "..")
and to bare specifiers equal to packageName / "@"+packageName — that resolves to no existing file and no task file, AND there is
exactly one importable task code file, the reason is:
  `Red stage: <testFile> imports "<specifier>", which is not <task file>; import it as "<right specifier>".` + " " + usesNoTaskFileReason(testFile, taskCodeFiles(testFile, taskFiles))
where <right specifier> is the relative specifier from the test's folder to that file (no ending when the original had none), and the
first such unresolved specifier in source order is named. Otherwise the reason is usesNoTaskFileReason(...) unchanged.
usesNoTaskFileReason itself must not change.

Acceptance Criteria (M63zzzzp-AC1..AC4), each with a test in the NEW file server/src/jobs/redTaskFileImport.test.ts:
- AC1: task files ["src/index.ts","package.json"], test "src/index.test.ts": specifiers "kit-typescript" and "@kit-typescript"
  (packageName "kit-typescript") and "../index" are each rewritten to "./index" through redContentCheck, one importsCorrected entry each.
- AC2: the fixture server/fixtures/red-tests/tests/2026-11-12T01-58-38-164Z-twm6jh__aaba10c9__t1-a3.json's `text` (read the file in the
  test) with existingFiles = Map { "src/countWords.ts" => "export function countWords(s: string): number { return 0; }\n" } is rewritten
  to "./index" (not "./countWords"), importsCorrected is exactly [{before:"../index",after:"./index"}], and reason is null.
- AC3: no rewrite (and importsCorrected absent) when two task code files share the base name (e.g. src/index.ts and src/lib/index.ts),
  when the specifier names an existing file (exists returns true for it), and for "kit-typescript" without packageName. The FR211
  tests in src/jobs/redMissingImport.test.ts still pass unchanged.
- AC4: a test with an unresolved relative import matching no task code file (e.g. "./util" with task file src/greet.ts, test
  src/greet.test.ts) is turned down with exactly the new reason (assert the full string, built from usesNoTaskFileReason for the suffix),
  and a direct call to usesNoTaskFileReason returns the unchanged text (assert a literal string).

Relevant Files:
- server/src/jobs/redContent.ts, server/src/jobs/redMissingImport.ts, server/src/jobs/redTestShape.ts
- server/src/jobs/redMissingImport.test.ts (pattern for new tests), server/src/jobs/redReplay.ts (how the replay calls redContentCheck)
- server/fixtures/red-tests/tests/2026-11-12T01-58-38-164Z-twm6jh__aaba10c9__t1-a3.json

Files Allowed To Change:
- server/src/jobs/redTaskFileImport.ts (new)
- server/src/jobs/redTaskFileImport.test.ts (new)
- server/src/jobs/redContent.ts
- server/src/jobs/redTestShape.ts (only adding exports; no behaviour change)
- server/src/jobs/redMissingImport.ts (only exporting an existing helper; no behaviour change)

Constraints:
- Follow existing repository patterns (header doc comment naming FR212, pure functions, posix paths, pathKey).
- Do not change unrelated behaviour; prompts, schemas, FR211 (3), out-of-task checks unchanged. No dependencies. Do not weaken tests.
- Red first: write the new test file first and run it to see it fail before implementing; say so in your log.
- If any EXISTING test fails after your change, do not edit it: return BLOCKED (or FAIL) with file:line, expected and received verbatim.
- Do not edit labels.json or known-wrong.json (T3 does labels). If the red replay now reports a fixture result that differs from its
  label or known-wrong list, do not paper over it: report the id and both values verbatim.

Tests:
- cd server && bun test src/jobs/redTaskFileImport.test.ts src/jobs/redMissingImport.test.ts src/jobs/redTestShape.test.ts src/jobs/redTestShapeBareName.test.ts src/jobs/redOutOfTaskCertain.test.ts src/jobs/redClimbingPaths.test.ts src/jobs/redContentBareName.test.ts src/jobs/redContent.test.ts
- cd server && bun test src/jobs/redEndings.test.ts src/jobs/redTestShapeDotSlash.test.ts src/jobs/redTestShapeRootSlash.test.ts src/jobs/redRootRender.test.ts src/jobs/taskRedGreen.test.ts
- cd server && bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedBareName.test.ts src/http/jobsUntestableSendBack.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsScenarioReview.test.ts src/http/jobsRedMissingImport.test.ts
- cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts
- cd server && bun run typecheck

Return:
- the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact,
  Completed Work, Remaining Work, Unresolved Issues). Write test output to .harness/evidence/M63zzzzp-T1-worker.log, including the
  BEFORE and AFTER replay score lines verbatim, pass/fail counts per command, and whether twm6jh t1-a3 is now accepted by the replay.
