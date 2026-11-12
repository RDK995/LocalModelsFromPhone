# Diagnosis: run 2026-11-12T01-58-38-164Z-twm6jh (e2e-word-count)

The owner's real server stayed idle for the whole run (report.md), so this is not a busy-server stall.

## Where it went wrong

Job aaba10c9 (feature job 1 of 4: "add src/countWords.ts and a src/index.ts that re-exports it") got through
questions, scenarios and the job plan. Task 1 (countWords) passed red and green. Task 2 ("Create src/index.ts to
re-export countWords", test file `src/index.test.ts`) failed its red stage three times in a row with the same
server reason:

> Red stage: src/index.test.ts does not use src/index.ts, so it cannot fail because that code is missing.
> Import the code under test in the test file.

After the three failures the server tried to split the task twice (both split replies `invalid`: unapproved
scenario names, test-after-code), then asked a `task_question` ("how should the test import countWords?").
The e2e runner does not answer task questions, so the run stopped there with the job `waiting_for_you`.

## Why

The model's answer was the trigger, but the code turned a fixable answer into a dead end.

What the model wrote for `src/index.test.ts` across the three attempts (job file, model_calls):

- attempt 1: `import { countWords } from "kit-typescript"` (the package.json `name`, i.e. "the package root",
  which bun cannot resolve: `Cannot find package 'kit-typescript'`);
- attempt 2: `import { countWords } from "@kit-typescript"`;
- attempt 3: `import { countWords } from "../index"` - from `src/` this names `index` at the project root, not
  `src/index.ts` (`Cannot find module '../index'`).

Each time the model clearly meant the task's own new file `src/index.ts` (the request literally says
"re-exports countWords so callers can import it from the package root"). In `server/src/jobs/redContent.ts`
the red content check runs `correctMissingImports` (FR211 (2), `server/src/jobs/redMissingImport.ts`), but that
only rewrites a missing import to an **existing** committed file that exports the names. `src/index.ts` is a new
task file that does not exist yet, and `countWords` is exported by `src/countWords.ts`, which is not the file
under test, so no correction is made (and correcting to `src/countWords.ts` would be wrong anyway). The check
then falls to `testUsesTaskFiles` (`server/src/jobs/redTestShape.ts`), which fails and returns
`usesNoTaskFileReason`. That reason does not say which import was wrong or what the right specifier is, so the
model kept guessing ("@kit-typescript", "../index") and never wrote `./index`.

So: the model picked a wrong import path for a not-yet-written task file; the server had enough information to
fix it mechanically (one task code file, `src/index.ts`, whose base name matches the specifier, or the specifier
is the package's own name) but neither corrected it nor named the right path.

## Proposed fix

Code fix in the red content check (`server/src/jobs/redContent.ts` with a helper next to
`correctMissingImports` in `server/src/jobs/redMissingImport.ts`), run before `testUsesTaskFiles`:

1. **Auto-correct an import that misses the task's own new code file.** For each import specifier in the red
   test that does not resolve to an existing file or a task file, rewrite it to the relative path from the test
   file to a task code file (`taskCodeFiles`) when exactly one task code file matches:
   - (a) a relative specifier whose last segment, without ending, equals that task file's base name without
     ending (`../index` -> `./index` for `src/index.ts`; `./lib/countWords` -> `./countWords`), or
   - (b) a bare specifier equal to the project's package.json `name` (optionally with a leading `@`), or `.`/`..`,
     when the task has exactly one code file named `index.<ext>` (the "package root").
   Zero or several matches: no rewrite. Report the rewrite like the existing ones (event
   `red_test_paths_corrected` via `importsCorrectedDetail`, model feedback via `importsCorrectedFeedback`), so
   the red run then fails for the right reason (module missing) and passes the check.
2. **Name the import in the rejection when no rewrite is certain.** When `testUsesTaskFiles` fails and the test
   has an import that does not resolve, make `usesNoTaskFileReason` say so with the exact fix, e.g.
   `src/index.test.ts imports "../index", which is not src/index.ts; import it as "./index".` (the specifier is
   computed with the same `rewrittenSpecifier` logic), instead of the generic "Import the code under test".

Tests: unit tests for the new helper (the three specifiers from this run, `"kit-typescript"`,
`"@kit-typescript"`, `"../index"`, each rewritten to `./index` for task files `[src/index.ts, package.json]`;
no rewrite when two task code files share the base name; no rewrite for an existing file), plus a
`redContent` test that this run's `../index` test is accepted after the rewrite. Add this run's attempt-3
test to the red replay corpus.

This is a deterministic code fix (auto-correct plus an exact rejection message); no prompt change is needed.
