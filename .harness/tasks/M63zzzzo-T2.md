TASK M63zzzzo-T2 — missing imported module corrected when certain, otherwise sent back at red (FR211 (2), (3)) in redContentCheck

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — new pure correction step plus a certain-verdict rule in the red content check; ordinary implementation with a clear test oracle.

Read first: .harness/tasks/_M63zzzzo-rules.txt (session hard rules; obey all).

Context: T1 (commit f0c55bc0) already made import specifiers match only importable task files (redTestShape.ts matchesCandidate's
`specifier` flag), so `./word_count` from features/word_count.test.ts is now flagged by outOfTaskPaths as "features/word_count"
when the task files are features/word_count.feature and package.json. This task is pure functions only: it does NOT touch
taskRedGreen.ts or jobs.ts (a later task supplies the new input from the worktree and reports the event).

Goal (read FR211 (2) and (3) verbatim; they are the spec):
1. New optional input on redContentCheck (server/src/jobs/redContent.ts): `existingFiles?: ReadonlyMap<string, string>` —
   project-root-relative path (pathKey form) -> file text, for the project's existing committed code files. Callers that do not
   pass it (the red replay, existing tests) get no correction.
2. New optional result field `importsCorrected?: { before: string; after: string }[]` on RedContentResult (absent when none),
   `before`/`after` being the specifier strings exactly as written in the source before and after the rewrite.
3. FR211 (2): for each relative import specifier (`./` or `../`) that importCandidate flags, when the names the test takes from it
   can be read (named imports `import { a, b } from` (with `as` renames: the imported name, not the local one), a default import,
   or a destructured `const { a } = await import(...)` / `require(...)`), and exactly one file in existingFiles (IMPORT_EXTENSIONS
   ending .ts .tsx .js .jsx .mjs .cjs, not a test file (isTestFile), not the test itself) exports every one of those names
   (`export function|const|let|var|class|async function <name>`, `export { ... <name> ... }`, `export default` for a default import),
   rewrite the specifier to the relative path from the test's folder to that file: with no ending when the original had none, else
   with that file's ending (always starting `./` or `../`). The rewritten source becomes result.source and every later check in
   redContentCheck sees it. Run this AFTER the FR189 climbing and FR200 ending corrections and before testUsesTaskFiles (so a
   corrected test is judged as corrected). A dynamic import whose names are read by key (`mod["countWords"]`) has unreadable names:
   no correction.
4. FR211 (3): under `outOfTask: "certain_only"`, a flagged path that came from a relative import specifier and was not corrected
   is certain (turns the test down) unless it resolves to one of this task's importable files. Reason text (exact):
   `Red stage: <test file> imports <specifier>, which does not exist and which this task may not create.`
   then, when the imported names are known and existing files export them: ` <names> are exported by <files>; import from there.`
   (names joined ", ", files joined ", " as project-root-relative paths), then ` Test only this task's files: <files>.` (the task
   files minus the test file, joined ", ", as outOfTaskReason does). Several such specifiers: name them all in one reason
   (your choice of a clear joined form; keep the three-part shape). A flagged NON-specifier literal keeps FR197 (2)'s warning
   (outOfTaskWarnings); climbing, other-task and later-job paths keep FR197 (1)'s reasons (outOfTaskVerdict unchanged for them).
   Without certain_only the current turn-down is unchanged.
   You may add exports/helpers to redTestShape.ts (e.g. telling which flagged paths came from which specifiers) and put the new
   logic in a new module server/src/jobs/redMissingImport.ts.

Acceptance Criteria (M63zzzzo-AC1, AC2, and the warning part of AC3), as new tests in server/src/jobs/redMissingImport.test.ts
(append; T1's tests stay) using the verbatim fixture texts from
server/fixtures/red-tests/tests/2026-11-11T23-41-14-309Z-7ucvha__eefe21e4__t1-a1.json and ..._t0-a2.json (field "text";
test_file features/word_count.test.ts; task files ["features/word_count.feature","package.json"]):
- AC1: t1-a1 through redContentCheck with outOfTask "certain_only", exists for features/word_count.feature only (or ()=>false) is
  turned down with a reason starting `Red stage: features/word_count.test.ts imports ./word_count, which does not exist and which
  this task may not create.` — both without existingFiles and with existingFiles = { "src/word-counter.ts": "export function
  countWords(text: string): number { ... }" } (names read by key: no correction, importsCorrected absent).
- AC2: t0-a2 with existingFiles where only src/word-counter.ts exports countWords: result.source has
  `import { countWords } from "../src/word-counter.ts";`, importsCorrected equals [{ before: "../src/word_count.ts", after:
  "../src/word-counter.ts" }], reason null. With two existing files exporting countWords (e.g. also src/count.ts): turned down,
  reason names both files. Without existingFiles: turned down (reason names ../src/word_count.ts).
- Extensionless case: `import { countWords } from "../src/word_count"` corrects to "../src/word-counter" (no ending).
- AC3 warning part: a non-specifier missing literal (e.g. readFileSync("data/missing.txt")) in an otherwise valid test is still only
  in outOfTaskWarnings with reason null under certain_only.
- A relative specifier that resolves to one of this task's importable files is never turned down by the new rule.

Relevant Files:
- server/src/jobs/redContent.ts (redContentCheck)
- server/src/jobs/redTestShape.ts (stringLiterals, importCandidate, outOfTaskPaths, outOfTaskVerdict, outOfTaskReason, IMPORT_EXTENSIONS)
- server/src/jobs/redEndings.ts and server/src/jobs/redPaths.ts (style for a correction step returning { source, corrections, reason })
- server/src/jobs/taskGuards.ts (isTestFile), server/src/jobs/projectPath.ts
- patterns: server/src/jobs/redOutOfTaskCertain.test.ts, server/src/jobs/redEndings.test.ts (if present)

Files Allowed To Change:
- server/src/jobs/redContent.ts
- server/src/jobs/redTestShape.ts
- server/src/jobs/redMissingImport.ts (new)
- server/src/jobs/redMissingImport.test.ts

Constraints:
- Follow existing patterns (FR-referencing doc comments, bun:test, pure functions, never mutate inputs).
- Prompts, schemas, FR189/FR200 corrections and their order (they run first), FR185's checker-fault drop, outOfTaskDecision
  (non-certain_only path): unchanged. Do not touch labels.json (a later task does). No dependencies.
- Do not weaken tests; no existing test file's expect lines change. If an existing test fails, stop and return BLOCKED naming file:line.
- Red -> Green -> Refactor: write the new tests first and see them fail.

Tests:
- cd server && bun test src/jobs/redMissingImport.test.ts src/jobs/redTestShape.test.ts src/jobs/redOutOfTaskCertain.test.ts src/jobs/redClimbingPaths.test.ts src/jobs/redClimbingAliasReplay.test.ts
- cd server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts
- cd server && bun run typecheck

Return:
- the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact,
  Completed Work, Remaining Work, Unresolved Issues). Write test output to .harness/evidence/M63zzzzo-T2-worker.log. Include the
  red replay's and the plan replay's score lines verbatim. Note: the red replay may now turn down fixtures it used to accept; report
  the score line and whether any test in redReplay.test.ts failed (if it fails only because eefe21e4 t0-a2 (labelled good by auto
  label) is now turned down, say so exactly — labels.json is relabelled in the next task; do not edit it).
