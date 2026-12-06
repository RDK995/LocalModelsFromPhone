TASK M63zzzzq-T1 — red-stage edit-time repair (in memory) and the per-edit typecheck filter in runFileChecks (FR213 (1), (2), (3); AC212 (a), (b))

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — a new pure module plus one optional parameter on runFileChecks, with unit tests.

Read first: .harness/tasks/_M63zzzzq-rules.txt (session hard rules; obey all). FR213 in .harness/requirements.md (lines 4235-4272) and AC212 (lines 6009-6016).

Context:
- runFileChecks: server/src/jobs/workerActions.ts:215, `(worktree, commands, path, timeoutMs = CHECK_TIMEOUT_MS): Promise<string>`. It lints then typechecks;
  a failed check line is `The ${name} check of ${path} failed (${command}, exit ${code}). The edit stays applied; fix it.\n${failureOutputForModel(output, [path])}`.
  jobs.ts marks the turn an error with `/check of .* (failed \(|did not finish)/` on its output (jobs.ts:3531) — do not change jobs.ts in this task.
- redContentCheck (server/src/jobs/redContent.ts:37) is pure: it returns RedContentResult { source, importsAdded, pathsCorrected?, endingsCorrected?, importsCorrected?, ... }
  without writing. checkRedStage (server/src/jobs/taskRedGreen.ts:139) calls it with
  `{ testFile, source, taskFiles, fileOwners, outOfTask, laterJobFiles, existingFiles: await committedCodeFiles(worktree, testFile), packageName: packageNameOf(worktree), exists }`.
  committedCodeFiles (line 74) and packageNameOf (line 91) are private in taskRedGreen.ts.
- Default TypeScript typecheck_file is `bunx tsc --noEmit` (project-wide, not `{file}`); tsc lines look like
  `src/index.test.ts(1,28): error TS2307: Cannot find module './index' or its corresponding type declarations.` and
  `src/index.test.ts(3,1): error TS2593: Cannot find name 'it'. Do you need to install type definitions for a test runner? ...`.

Goal (interface T2 will use — keep these names):
1. New module server/src/jobs/redEditCheck.ts exporting:
   - `type RedEditHandled = { testFile: string; namesAdded: string[]; rewrites: { before: string; after: string }[]; taskCodeFileFor: (specifier: string) => string | null }`
     (taskCodeFileFor: for a relative specifier, resolved from the test file's folder with or without an importable ending (.ts .tsx .js .jsx .mts .cts, /index.*),
     the task code file (a task file that is not the test and not package.json/other non-code) that does NOT exist yet in the worktree; else null.)
   - `function redEditRepairs(input: { testFile; source; taskFiles; exists; existingFiles?; packageName?; fileOwners?; laterJobFiles?; outOfTask? }): RedEditHandled`
     — computes in memory via redContentCheck (same inputs) the bun:test names it would add (importsAdded) and every specifier/path rewrite it would make
     (pathsCorrected, endingsCorrected, importsCorrected — before/after as reported). Writes nothing.
   - `function filterRedTypecheck(output: string, red: RedEditHandled): { remaining: string[]; handledLine: string | null }` — of the output lines
     mentioning red.testFile, removes: (a) TS2304/TS2582/TS2593 "Cannot find name '<n>'" with <n> in namesAdded; (b) TS2307 "Cannot find module '<s>'" with <s> a rewrite `before`;
     (c) TS2307 where taskCodeFileFor(<s>) is non-null. `remaining` = the other lines mentioning the test file. `handledLine` = one sentence naming what was handled, one clause per kind,
     modelled on: `The typecheck check of src/index.test.ts found only what the red check handles: the server adds describe, it, expect to the bun:test import; "./index" is src/index.ts, the code the green stage writes, so keep the import.`
     (for a rewrite: `the server rewrites "@kit-typescript" to "./index"`). When remaining is non-empty, word it so it does not say "found only" (e.g. "The red check also handles: ...").
     null when nothing was handled.
   - Optionally an exported async helper `redEditInputs(worktree, testFile)` returning { existingFiles, packageName } by exporting/reusing committedCodeFiles and packageNameOf
     from taskRedGreen.ts (exporting them is allowed; their behaviour must not change).
2. runFileChecks gains an optional 5th parameter `red?: RedEditHandled`. With it undefined, output is byte-for-byte as today. With it given, only for the typecheck check
   (not lint) and only when the edited path equals red.testFile: if the check exits non-zero, apply filterRedTypecheck; if nothing remains for the test file and something was handled,
   the line is the handledLine (no "failed (", no "fix it") — the check counts as not failed; if lines remain, the failed line is as today but its output is only the remaining lines,
   followed by the handledLine. If nothing was handled, output as today.

Acceptance Criteria:
- M63zzzzq-AC1: redEditRepairs on the attempt-2 draft (`import { countWords } from "./index";` with bare describe/it/expect, testFile src/index.test.ts, taskFiles [src/index.ts, package.json],
  src/index.ts not existing) gives namesAdded describe, it, expect and no rewrite; with `import { countWords } from "@kit-typescript";` and packageName "kit-typescript" (and the same
  task files) it gives the rewrite to "./index" (check how FR212 (1) rewrites a package-root import — see server/src/jobs/redTaskFileImport.ts and its tests — and use an input it handles;
  if "@kit-typescript" is not rewritten but "kit-typescript" is, say so in your return with evidence and test both). The file on disk is not changed (test writes it in a temp dir and compares after).
  The real draft is in the committed fixtures: grep -rl aaba10c9 server/fixtures/red-tests (t1-a2*); use its text if it matches the description.
- M63zzzzq-AC2: runFileChecks with red input, using fake commands (e.g. typecheck_file `sh -c` / a small script printing given lines and exiting 2; lint_file a command that exits 0) whose only
  test-file lines are TS2307 './index' and TS2304/TS2593 'it'/'expect': result has no "failed (", no "fix it", matches no `/check of .* (failed \(|did not finish)/`, and contains the handled line naming
  the bun:test names and that "./index" is src/index.ts, the code the green stage writes. With an extra `src/index.test.ts(5,3): error TS2304: Cannot find name 'Deno'.` line: fails with
  "The edit stays applied; fix it." showing only the Deno line (not the handled ones) plus the handled line.
- M63zzzzq-AC3: runFileChecks without the red input gives byte-for-byte the same output as before for the same fake command results (assert against a literal built from today's format),
  and with red input for a different edited path also unchanged.

Relevant Files:
- server/src/jobs/workerActions.ts, server/src/jobs/redContent.ts, server/src/jobs/redCrash.ts (addMissingBunTestImports), server/src/jobs/redTaskFileImport.ts, server/src/jobs/taskRedGreen.ts

Files Allowed To Change:
- server/src/jobs/redEditCheck.ts (new)
- server/src/jobs/redEditCheck.test.ts (new)
- server/src/jobs/workerActions.ts (runFileChecks only)
- server/src/jobs/taskRedGreen.ts (only to export committedCodeFiles/packageNameOf or add redEditInputs; no behaviour change)
- .harness/evidence/M63zzzzq-T1-worker.log

Constraints:
- FIRST, before any code change, run `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts` and record the score lines verbatim
  in the log as "BEFORE" (this is the milestone's before-score).
- Red first: write redEditCheck.test.ts and see it fail before implementing; say so in the log.
- No existing test file edits; no prompt or schema change; no dependencies; follow existing code style (comments cite FR213).
- If any EXISTING test fails, do not edit it: return FAIL with file:line, expected and received verbatim.

Tests:
- cd server && bun test src/jobs/redEditCheck.test.ts src/jobs/workerActions.test.ts src/jobs/redContent.test.ts src/jobs/redTaskFileImport.test.ts src/jobs/redCrash.test.ts src/jobs/taskRedGreen.test.ts
- cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts
- cd server && bun run typecheck

Return:
- the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact, Completed Work, Remaining Work, Unresolved Issues).
  Write test output to .harness/evidence/M63zzzzq-T1-worker.log with pass/fail counts per command and the BEFORE and AFTER replay score lines verbatim. State the exact exported signatures.
