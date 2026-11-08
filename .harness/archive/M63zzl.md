## M63zzl — The server doubles regex escapes that a string passed to new RegExp would lose, corrects never-set folder-like world values such as this.featuresDir to process.cwd(), and a step-definition retry after a failed lint or typecheck keeps a file that already passed instead of letting the rewrite break it

Status: DONE

### Outcome

FR158 (AC156). Fix loop round 5's fix (FR137 step 4). Run 2026-11-08T04-42-14-864Z-yflmjz, diagnosis `.harness/evidence/e2e/2026-11-08T04-42-14-864Z-yflmjz/diagnosis.md`, its proposed fix parts 1-3 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). App code. Cause: job 21735ef0 ("Add Vite, React, and Tailwind dependencies and config") went stuck with "step definitions failed their checks 4 times; the last failure was the typecheck". Round 1: `Then the file imports from {string}` built new RegExp(`import\s+.*?\s+from ...`), where the template literal drops the backslash, so the pattern never matched; the step-definition review named it 4 times, the model repeated it, the untestable send-back was spent. Round 2: attempt 1 read the never-set this.featuresDir (trap (6), not corrected); attempts 2-3 were ordinary lint/typecheck slips; attempt 4 rewrote vite_config.ts, which had passed the typecheck on attempt 3, and broke it (TS2304 project.cwd). Signals: none (one subsystem, the server jobs module C16: server/src/jobs/importCorrections.ts (correctStepFileImports, correctStepFileWorldValues ~line 137, worldValuesSet, PROJECT_ROOT/PARAM_PATH); server/src/jobs/jobs.ts correction call site ~line 1901-1910 and the step_file_checks failure block ~line 1962-1980 (tidyAndCheckStepFiles, previous, lastFailure); server/src/jobs/stepTraps.ts trap (6) ~line 432 unchanged; tests beside server/src/jobs/importCorrections.test.ts and server/src/http/jobsStepFileChecks.test.ts (or a new jobs API test file); 2 production files; 3 worker tasks; one outcome: mechanical step-file slips no longer use up the step-definition attempts). Part 1: a TypeScript step file's new RegExp( whose first argument is a string or template literal gets each single-backslash regex escape the language would lose (\s \S \d \D \w \W \b \B \. \/ \( \) \[ \] \{ \} \+ \* \? \| \^ \-) doubled; string escapes with meaning (\n \t \r \0 \\ \' \" \` \$, line continuations, \u/\x), already-doubled escapes, /regex/ literals, non-literal arguments and other text are unchanged; same object when nothing changes; one record per file and literal (kind regex_escape_doubled), recorded with the import corrections. Part 2: correctStepFileWorldValues also rewrites an unset this.<name> ending in Dir, Root, Path, Cwd, Folder or Directory (case-insensitive) to process.cwd(), one record each; set names, other names and Python files unchanged; trap (6) the fallback. Part 3: when an attempt follows a step_file_checks failure and the same check fails again, each file that passed the previous check (path not in its output), was changed by this answer and is now named in the output is put back to its previous version, the checks run once more and the attempt is judged on that run; a step_file_kept_previous event names each file put back; files named in the previous errors, new files and unchanged files take the answer as today. Unchanged: attempt counts, the FR131 single send-back limit, the step-definition review, trap (6) and every other trap and check, reply formats, outline and import corrections, the runner. Recon (planning): importCorrections.test.ts world-value tests use only this.projectRoot / this.parameters; stepTraps.test.ts trap (6) tests call the trap directly with this.workDir, so the correction does not reach them; no jobs API test reads a folder-like never-set name; jobsStepFileChecks.test.ts retries fix the file named in the errors, so keeping clean files should not change their outcome; so no existing expect line should change; if building finds one, that is a FR137 stop. No existing expect line may change. Built red, green, refactor. Focused tests and server typecheck only (`cd server && bun run typecheck`; owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR158. Traces to: FR158, AC156, FR155, FR154, FR152, FR131, FR79, FR137.

### Architecture

C16

### As-Built

.harness/as-built/M63zzl.md — RECORDED; 5 of 9 files attributed, C16, 1 edge; no claim mismatch

### Acceptance Criteria

- [x] **M63zzl-AC1**: A TypeScript step file with new RegExp(`import\s+.*?\s+from`) and a quoted-string new RegExp("\d+\.\w\b") comes out with each such escape doubled and one regex_escape_doubled record per literal; \n, \$, an already-doubled escape, a /regex/ literal, a non-literal first argument and a file with no new RegExp( are left byte for byte (the same object); a Python file is left alone (AC156 (a), FR158 (1)).
- [x] **M63zzl-AC2**: correctStepFileWorldValues rewrites unset this.featuresDir, this.projectDir and this.rootPath to process.cwd() with one record each; a folder-like name set by a step, hook, world constructor or the project's existing step files is left alone, a non-folder never-set name is left alone and trap (6) still reports it; existing this.projectRoot / this.parameters behaviour is unchanged (AC156 (b), FR158 (2)).
- [x] **M63zzl-AC3**: Through the job API with a scripted model: attempt 1 fails the typecheck naming only file A; the attempt 2 answer fixes A but breaks file B (which passed); B is put back to its attempt 1 version, a step_file_kept_previous event names B, the checks run again and pass, and the job goes on to the next stage; a file named in the previous errors still takes the rewrite, and a retry whose answer breaks no clean file behaves as today (AC156 (c), FR158 (3)).
- [x] **M63zzl-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the milestone's focused tests (importCorrections.test.ts, stepTraps.test.ts, jobsStepFileChecks.test.ts, jobsStepDefinitionReview.test.ts, jobsRedGate.test.ts, jobsSameScenarioTs.test.ts and any new test file, in foreground groups) pass with counts recorded (AC156 (d), FR158 (4)).

### Baseline

9ab1ecd184eb899aff24ebd93422ed462ac32ede on m63zzl-regex-escapes-folder-values-kept-files

### Evidence

Tasks:
- T0 — Archive M63zzj detail (milestones.md over 400 lines): Cheap (haiku) attempt 1 PASS — verifier: cmp exit 0, diff only M63zzj detail + Detail pointer; 3516 -> 3463 lines; .harness/evidence/M63zzl-T0-verifier.log; BOUNDED_LOW_RISK; commit 88401d1c
- T1 — Never-set folder-like this.<name> (Dir/Root/Path/Cwd/Folder/Directory) becomes process.cwd() in correctStepFileWorldValues: Cheap (haiku) attempt 1 PASS — verifier: 51/0 over 3 files, tsc 0; new file red on HEAD importCorrections.ts 3 of 9 fail; .harness/evidence/M63zzl-T1-verifier.log; BOUNDED_LOW_RISK; commit 5edfec39
- T3 — Step-file retry failing the same check puts back clean files it broke (step_file_kept_previous) and re-runs the checks: Mid (sonnet) attempt 3 PASS — verifier: new 4/0, existing four files 46/0, tsc 0; main AC3 test fails on HEAD jobs.ts; flagged gap: a rejected attempt in between did not break the streak (corrected by T4); .harness/evidence/M63zzl-T3-verifier.log; ORDINARY_IMPLEMENTATION; commit 758fa721
- T4 — Correction to T3: kept-previous rule strictly back-to-back (attempt not reaching the checks clears it): Cheap (haiku) attempt 1 PASS — verifier: 12/0 over 2 files, tsc 0; new test fails on 758fa721 jobs.ts; .harness/evidence/M63zzl-T4-verifier.log; BOUNDED_LOW_RISK; commit e3cb3f34
- T2 — new RegExp( string/template literal first argument: lost single-backslash regex escapes doubled (regex_escape_doubled): Mid (sonnet) attempt 3 FAIL — verifier: 56/0 but no test for a file with no new RegExp(, ${...} substitution holding a string doubled wrongly, weak record assertion; red on 758fa721 confirmed 2 of 5; Top (opus) attempt 4 PASS — Escalated: tier. verifier: 60/0 over 4 files, tsc 0; all AC1 cases tested with exact assertions; red check for attempt 4 not run (sandbox denied scratch copy); attempt 3 verifier had confirmed the core AC1 test fails on 758fa721; .harness/evidence/M63zzl-T2-verifier.log; ORDINARY_IMPLEMENTATION; commit f27e1b58

Per criterion:
- M63zzl-AC1: server/src/jobs/importCorrectionsRegexEscapes.test.ts 'M63zzl-AC1' tests (template + quoted literal doubled, one record each with file/kind/detail; \n \$ doubled \u \x left; /regex/, variable, comment/string holding new RegExp( same object; no new RegExp( file same object no records; Python alone; substitution cases; comment before literal); core test fails on 758fa721; T2 f27e1b58; .harness/evidence/M63zzl-T2-verifier.log
- M63zzl-AC2: server/src/jobs/importCorrectionsFolderValues.test.ts 'M63zzl-AC2' tests (featuresDir/projectDir/rootPath rewritten one record each; set by step/hook/constructor/existing left; this.count left and findStepTraps trap (6) reports it; projectRoot single record; Python alone); 3 of 9 fail on baseline; T1 5edfec39; .harness/evidence/M63zzl-T1-verifier.log
- M63zzl-AC3: server/src/http/jobsKeptPreviousStepFile.test.ts 'AC3' tests: fixes A breaks B -> B put back, step_file_kept_previous names B, re-run passes, red gate runs, 2 step_definitions requests (fails on baseline); A still broken takes rewrite; no clean file broken as today; rejected attempt between breaks the streak (T4); T3 758fa721, T4 e3cb3f34; .harness/evidence/M63zzl-T3-verifier.log, .harness/evidence/M63zzl-T4-verifier.log
- M63zzl-AC4: git diff 9ab1ecd1 --stat -- server: only jobs.ts, importCorrections.ts and three new test files; no existing test file changed; typecheck 0 and focused counts in task verifiers (T1 51/0, T2 60/0, T3 4/0 + 46/0, T4 12/0); reviewer reruns milestone validation

### Validation

- cmp of archived M63zzj — PASS (task verifier T0) (.harness/evidence/M63zzl-T0-verifier.log)
- cd server && bun test src/jobs/importCorrectionsFolderValues.test.ts src/jobs/importCorrections.test.ts src/jobs/stepTraps.test.ts && bun run typecheck — PASS (task verifier T1): 51/0, tsc 0 (.harness/evidence/M63zzl-T1-verifier.log)
- cd server && bun test src/http/jobsKeptPreviousStepFile.test.ts && bun test src/http/jobsStepFileChecks.test.ts src/http/jobsStepDefinitionReview.test.ts src/http/jobsRedGate.test.ts src/http/jobsSameScenarioTs.test.ts && bun run typecheck — PASS (task verifier T3): 4/0, 46/0, tsc 0 (.harness/evidence/M63zzl-T3-verifier.log)
- cd server && bun test src/http/jobsKeptPreviousStepFile.test.ts src/http/jobsStepFileChecks.test.ts && bun run typecheck — PASS (task verifier T4): 12/0, tsc 0 (.harness/evidence/M63zzl-T4-verifier.log)
- cd server && bun test src/jobs/importCorrectionsRegexEscapes.test.ts src/jobs/importCorrections.test.ts src/jobs/importCorrectionsFolderValues.test.ts src/jobs/stepTraps.test.ts && bun run typecheck — PASS (task verifier T2 attempt 4): 60/0, tsc 0 (.harness/evidence/M63zzl-T2-verifier.log)
- Milestone validation for the reviewer (run once): cd server && bun test src/jobs/importCorrectionsRegexEscapes.test.ts src/jobs/importCorrectionsFolderValues.test.ts src/jobs/importCorrections.test.ts src/jobs/stepTraps.test.ts && bun test src/http/jobsKeptPreviousStepFile.test.ts src/http/jobsStepFileChecks.test.ts src/http/jobsStepDefinitionReview.test.ts && bun test src/http/jobsRedGate.test.ts src/http/jobsSameScenarioTs.test.ts && bun run typecheck; and git diff 9ab1ecd1 -- 'server/**/*.test.ts' (no changed or removed expect line) — PASS (reviewer cycle 1): 60/0, 26/0, 25/0, tsc 0; no existing test file changed (.harness/evidence/M63zzl-review.log). Focused tests only (owner 2026-10-18); no full suite.

### Review

- Cycle 1: PASS — tier Top (opus), reason TOP_ROUTED_TASK_IN_DIFF (T2 attempt 4 opus), diff 9ab1ecd1..c2d0000a; AC1-AC4 all PASS; findings 0 BLOCKER, 0 IMPORTANT, 3 OPTIONAL; focused tests 60/0, 26/0, 25/0, typecheck 0; existing test files unchanged (only 3 new test files); no report written (PASS); log .harness/evidence/M63zzl-review.log

### Review Cycles

0

### Follow-ups

- Planned 2026-11-08 from fix loop round 5 (FR137 step 4), run 2026-11-08T04-42-14-864Z-yflmjz, diagnosis fix_kind "code"; agreement FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- milestones.md is over 400 lines: archive older settled detail as T0 at the start of this milestone, as M63zzk T0 did.
- Next after DONE: the same test feature e2e-front-end-screen runs again per routine (5); not by this milestone.
- T1: a class getter/method named like a folder and read without a call (get featuresDir() + this.featuresDir) would be rewritten; this.rootPath() calls are left alone. Not covered by FR158 (2)'s 'set' list; trap (6) excludes class members.
- T2: substitutionEnd does not recognise /regex/ literals inside ${...}, and maskCode/literalEnd end a template nested in ${...} at its first inner backtick (pre-existing, shared); rare in step files.
- T2 attempt 4's red run was not independently repeated (verifier sandbox denied the scratch copy); attempt 3's verifier confirmed the core AC1 test fails on 758fa721.
- milestones.md is ~3463 lines after T0; a larger archiving pass is due (not this milestone's scope).
- Reviewer cycle 1 OPTIONAL: correctStepFileWorldValues scans maskCode output, which blanks template literals incl. ${...}, so `${this.featuresDir}/x` is not corrected while trap (6) still flags it (pre-existing masking, FR155); candidate follow-up milestone.
- Reviewer cycle 1 OPTIONAL: a world getter `get featuresDir()` read as this.featuresDir is rewritten to process.cwd() (probe confirmed; same as T1 follow-up); skip the member set trap (6) uses.
- Reviewer cycle 1 OPTIONAL: importCorrectionsRegexEscapes.test.ts 'leaves other escapes, doubled escapes and substitutions alone' compares strings, not same object; add expect(r.files[0]).toBe(files[0]).
- Reviewer note (requirement, not a finding): the triggering run used path.join(this.featuresDir, '..', 'package.json'); with featuresDir -> process.cwd() that points one folder above the project. FR158 (2) choice for the owner of FR158 to judge.
