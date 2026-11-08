# Diagnosis: run 2026-11-08T04-42-14-864Z-yflmjz (e2e-front-end-screen)

The owner's real server stayed idle for the whole run (report.md, runner.log), so this is a real failure and not a busy-server stall.

## Where it went wrong

Job 1 (21735ef0, "Add Vite, React, and Tailwind dependencies and config") never got past writing its step definitions. It went through two rounds, and each round used all four attempts:

- **Round 1 (04:58–05:06):** each attempt passed the file checks, then the step-definition review failed it four times for the same reason. `Then the file imports from {string}` built its pattern as
  ``new RegExp(`import\s+.*?\s+from\s+['"]${...}['"]`)``. Inside a template literal `\s` is just `s`, so the pattern looked for the letter "s" where it should have matched whitespace. It could never match a real import. The reviewer named the exact problem (`s+` instead of `\s+`) every time, but the model sent back the same pattern three more times. After four failures the checks were sent back as untestable (`checks_sent_back_untestable`), the scenarios were rewritten (proposal 2), and the job started again.
- **Round 2 (05:09–05:12):** four attempts, and each one failed for a different reason:
  1. Known-trap (6): both files read `this.featuresDir`, which nothing sets.
  2. Lint: a parse error in `package_json.ts` (a template literal opened with `` ` `` but closed with `"`), plus fixable `useLiteralKeys` issues.
  3. Typecheck: `let projectDir: string | undefined` passed to `path.join` (TS2345, three places).
  4. Typecheck: the model also rewrote `vite_config.ts`, which had passed the typecheck on attempt 3. It changed working `process.cwd()` calls to `project.cwd`, an undeclared name (TS2304 at lines 13 and 18).
  The job became stuck ("step definitions failed their checks 4 times; the last failure was the typecheck") and the feature paused.

## Why

The direct cause is the model's answers (qwen3-coder-next), not a fault in the app code. But all four kinds of mistake are mechanical, and the server's code checks either miss them or don't correct them:

1. **Lost regex backslash (all of round 1).** The model writes regex escapes such as `\s`, `\d`, `\w` and `\b` with a single backslash inside a string or template literal passed to `new RegExp(...)`. The language silently drops the backslash. No check in `server/src/jobs/stepTraps.ts` and no correction in `server/src/jobs/importCorrections.ts` looks for this. Only the model reviewer caught it, and that took about 50 seconds per attempt. The writing model then could not act on the review's feedback, so the whole round was used up.
2. **Never-set world value with a new name (round 2, attempt 1).** `correctStepFileWorldValues` in `importCorrections.ts` only rewrites `this.projectRoot` and `this.parameters?.paths?.[0]` to `process.cwd()`. `this.featuresDir` is the same failure under another name. Trap (6) caught it but did not correct it, so it cost an attempt.
3. **Each retry rewrites every file (round 2, attempt 4).** A retry sends all files back to the model, and its answer replaces them all. A file that passed the previous attempt's lint and typecheck, and was not named in the errors, can come back broken. That happened here with `vite_config.ts`. The model never settles on a clean set of files, because each fix breaks something it had already got right.
4. The lint parse error and the `string | undefined` typecheck error (round 2, attempts 2 and 3) were ordinary model mistakes. The checks reported them correctly.

## Proposed fix

All code fixes. No prompt changes are needed.

1. **Auto-correct lost regex escapes in step files** (new correction next to `correctStepFileImports` and `correctStepFileWorldValues`, run in the same place in `jobs.ts`). In a TypeScript step file, find `new RegExp(` whose first argument is a string or template literal. Inside it, rewrite each single-backslash regex escape that the language drops (`\s \S \d \D \w \W \b \B \. \/ \(` `\)` `\[` `\]` `\+` `\*` `\?`) to a doubled backslash. Skip escapes that already have meaning in a string (`\n \t \r \\ \' \" \`` `\$`, unicode and hex escapes). Record a correction event like the import corrections. If an automatic rewrite seems too risky, add it as a new known trap with an exact message ("write `\\s` inside a string passed to new RegExp, or use a /regex/ literal") so the problem is caught before the model review and without its cost. The auto-correct is preferred.
2. **Widen the never-set world-value correction.** In `correctStepFileWorldValues`, treat any `this.<name>` read that nothing among the step files sets, where the name looks like a folder (ends in `Dir`, `Root`, `Path`, `Cwd`, `Folder` or `Directory`, case-insensitive, e.g. `featuresDir`, `projectDir`, `rootPath`), the same as `this.projectRoot`: replace it with `process.cwd()`. Trap (6) stays as the fallback for other names.
3. **Keep files that already passed when retrying after lint or typecheck.** When a retry follows a `step_file_checks` failure, compare the new answer to the previous attempt file by file. If the previous version of a file passed the failing check (its path does not appear in the check's error output) and the new version adds errors in that file, keep the previous version. Only the files named in the errors take the model's rewrite. This removes the "fix one file, break another" pattern behind attempt 4.

Tests for each go next to the existing ones: `importCorrections.test.ts`, and the step-file retry tests for fix 3.
