TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — extends the existing FR84 allow path in the step-definition stage (jobs.ts loop, stepFileChecks.ts, review request) following existing patterns; specified and settled by API tests; no structural risk.

Goal:
After the owner allows a library-step replacement (FR84, built in M51zk), the replacement is KEPT: the server writes the request's new code into the library step file in place of the old definition, and that replacement is checked as new code by FR79 (lint and typecheck) and FR78(B) (the step-definition review). Any change to a library step file other than an allowed replacement fails the attempt as a frozen-file change in the step-definition stage.

Relevant Requirements:
- .harness/requirements.md FR84 (lines 759-774), AC54 (lines 1071-1078), FR79 (723-728), FR78 (698-722), FR69 (638-645), FR67 (606-620).

Acceptance Criteria (milestone M51zl; every one must have a named test):
- M51zl-AC1: Through the server API with a scripted fake Ollama, after the owner allows a replacement, the replacement is kept in the job's step files in place of the library definition (not stripped) and goes through FR79's lint and typecheck and FR78(B)'s step-definition review as new code.
- M51zl-AC3 (step-definition-stage half only; the per-task guard half is another task): A change to a library step file without an allowed request still fails as a frozen-file change, in the step-definition stage.
- M51zl-AC5: Focused server tests and `cd server && bun run typecheck` pass, with no test removed or weakened. NEVER run the full `bun test` suite (owner instruction; it takes ~16 min and exceeds the shell cap); never run tests in the background.

Design (decided; follow it):
1. Apply on allow. In the step-definition loop (server/src/jobs/jobs.ts ~1120-1185, the inner `for (;;)` after `waitForLibraryStepAnswer`), when the decision is "allow": in the worktree file `asked.request.where`, replace the exact text `old_code` with `new_code` (first occurrence; `old_code` is the trimmed definition text validateLibraryStepRequest read from that same file, so it is present). If it is somehow not found, do not write; treat the request as refused by code with a plain reason (so the job never silently diverges). Push an event `library_step_replaced` (detail: `<step> in <where>`), and keep a per-job-run list of the applied replacements: `{ where, pattern, step, new_code, expected: <the file's full content right after the write> }`. Since jobs can be resumed after a restart only as interrupted (M51zk recover), an in-memory list for this stage run is enough; the job record already holds the allowed requests.
   - After applying, recompute `stepLibrary` and `stepLibraryKeyed` (currently `const` at ~1097-1099) from the worktree so the library map reflects the replacement.
   - The replacement survives every later attempt of the stage: `removeStepFilesExcept(worktree, preJob)` only removes new files; do not restore the library file between attempts.
   - Keep the existing allow message prefix `The owner allowed replacing the library step "<step>".` (M51zk tests read it) and add: ` Its replacement is now in <where> in place of the old definition; do not define that step again in your files. Reply with your step files.` (keep the existing trailing "Reply with your step files." only once).
   - A definition of the replaced step in the model's NEW files is still removed as a redefinition by the existing M51d logic (the library file now holds the replacement), so the job keeps exactly one definition: the replacement.
2. FR79 check of the replacement. `tidyAndCheckStepFiles` (server/src/jobs/stepFileChecks.ts:99) runs safe fixes and then lint/typecheck, failing only on output lines that mention one of `stepFiles`. Add an optional input field `checkOnlyFiles?: string[]`: these files are NOT passed to the fix commands and not counted in `fixed`, but a lint/typecheck failure whose output mentions one of them fails the check exactly like a step file (include them in the `trimmed(...)` filter). In jobs.ts pass `checkOnlyFiles: <the where paths of applied replacements>` (unique). So the library file holding the replacement is linted and typechecked, and never auto-rewritten.
3. FR78(B) review of the replacement. In `stepDefinitionReviewRequest` (jobs.ts ~2353) the pre-job library files are shown "not under review" from the base commit. When replacements were applied, add a part after "The new step definitions to review ..." such as: `The approved replacement of a library step, under review as new code (it replaces the library definition of "<pattern>" in <where>):\n<new_code>` — one per applied replacement. Thread the applied replacements to `reviewStepDefinitions` / `stepDefinitionReviewRequest` via an optional parameter. Do not change the review prompt otherwise.
4. Red-gate Then-assertion lint of the replacement (FR67's own rules): the red gate lints Then assertions only on `stepFiles`. Do NOT change the red gate in this task (another task changes it). Instead, in jobs.ts before calling the red gate, run the existing exported Then lint on each applied replacement's `new_code` (`lintThenAssertionsTs` in redGateTypescript.ts:11 / `lintThenAssertionsPy` in redGatePython.ts:96 — check their signatures; both take source text) and, if it reports a Then step without an assertion, fail the attempt as a red-gate failure with the same `no_assertion` wording the gate uses (`The Then step "<step>" in <where> has no assertion.`), through the same `previous`/`stepsTried`/`red_gate` event path as a gate failure.
5. Frozen-file check in the step-definition stage (AC3). At the start of the stage (where `preJob` is computed) snapshot the content of every pre-job step file (`preJob` set). Add a pure, exported, unit-tested function (in server/src/jobs/stepDefinitions.ts), e.g. `frozenStepFileChanges(worktree, snapshot: Map<path,string>, allowed: Map<path, expectedContent>): string[]` returning each pre-job step file whose current content differs from its expected content (expected = the applied replacement's `expected` content for an allowed `where`, else the snapshot), or that is missing. In the loop, after the step files are written and the FR79 check passed, and before the match check/review/red gate, call it; if non-empty, fail the attempt with `previous` = `Frozen-file change: <path> is a library step file and was changed. Library step files may not be changed; to replace a library step, ask with replace_library_step.` (one sentence per path), `lastFailure = { failing_check: "step_file_checks", name: "frozen-file check" }`, a stepsTried line, an event `step_files_frozen_change`, and — so the next attempt starts clean — restore each changed pre-job file to its expected content. Also: the existing rejection in `validateStepFiles` of a reply that names a pre-job file (stepDefinitions.ts ~92, `The file "<path>" already exists. Only new step-definition files may be written; do not rewrite existing ones.`) stays, with this sentence appended: ` It is a frozen library step file; to replace a library step, ask with replace_library_step.` — check existing tests asserting that message still pass (if one asserts the full exact string, extending its expected string is not weakening; say so in your return).
6. Nothing else in the gate, freeze (hashChecks), sign-off or the per-task guard changes in this task. hashChecks already hashes every features/steps file, so the library file with the replacement is frozen with the rest; do not change that.

Relevant Files:
- server/src/jobs/jobs.ts (step-definition loop ~1095-1310; reviewStepDefinitions ~2287; stepDefinitionReviewRequest ~2353)
- server/src/jobs/stepDefinitions.ts (validateStepFiles 61; removeLibraryRedefinitions 234; readStepLibraryFiles 271; readStepLibraryDefinitions 281)
- server/src/jobs/stepFileChecks.ts (tidyAndCheckStepFiles 99)
- server/src/jobs/libraryStepReplacement.ts (validateLibraryStepRequest; how old_code is cut)
- server/src/jobs/redGateTypescript.ts:11, server/src/jobs/redGatePython.ts:96 (Then lint functions; read only)
- server/src/http/jobsLibraryStepRequest.test.ts (M51zk API tests with a scripted model: extend or copy its setup)
- server/src/http/jobsStepDefinitionReview.test.ts, server/src/http/jobsStepFileChecks.test.ts (patterns for scripted review and FR79 tests)
- server/src/jobs/stepDefinitions.test.ts, server/src/jobs/stepFileChecks.test.ts (unit patterns)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/stepDefinitions.ts
- server/src/jobs/stepFileChecks.ts
- server/src/jobs/libraryStepReplacement.ts (only if a small helper belongs there)
- server/src/jobs/stepDefinitions.test.ts (additions only)
- server/src/jobs/stepFileChecks.test.ts (additions only)
- server/src/jobs/libraryStepReplacement.test.ts (additions only)
- server/src/http/jobsLibraryStepRequest.test.ts (additions; an existing assertion may be extended only where this task's required behaviour changes it — name each in your return)
- server/src/http/jobsLibraryStepReplacement.test.ts (new: the API tests for this task)
- server/src/jobs/jobStore.ts (only if an event kind union needs the new kinds)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour: with no allowed replacement, the stage must behave exactly as before (same files to fix/check, same review request, same messages apart from the appended sentence in item 5).
- Do not weaken, skip or remove any test. Do not introduce dependencies.
- Red -> Green -> Refactor: write the API tests first and see them fail for the right reason.
- Never run the full `bun test` suite; never background a test run; never git stash; do not commit (the orchestrator commits).
- Do not change the red gate, hashChecks, approveSignOff, taskGuards.ts.

Tests (focused; run from /Users/ryankenny/Projects/CodingHarnessv2/server):
bun test src/http/jobsLibraryStepReplacement.test.ts src/http/jobsLibraryStepRequest.test.ts src/jobs/libraryStepReplacement.test.ts src/jobs/stepDefinitions.test.ts src/jobs/stepFileChecks.test.ts
then: bun test src/http/jobsStepDefinitionReview.test.ts src/http/jobsStepDefinitionReviewPython.test.ts src/http/jobsStepFileChecks.test.ts src/http/jobsRedGate.test.ts
then: bun run typecheck
The new API test file must cover, with a scripted model, at least in the TypeScript kit:
(a) AC1 kept: after allow, the library file `where` in the job's worktree holds new_code and no longer holds old_code; a files reply that also redefines the step leaves exactly one definition (the replacement); event `library_step_replaced`.
(b) AC1 FR79: the lint/typecheck runs over the library file holding the replacement — e.g. a replacement whose code has a type error makes the attempt fail as `step_file_checks` with output naming `where`; and the library file is not passed to fix commands (unit test in stepFileChecks.test.ts for `checkOnlyFiles`).
(c) AC1 FR78(B): the step-definition review model request (captured from the scripted model) contains the replacement's new_code under the "under review as new code" part.
(d) AC1 Then lint: a replacement Then definition with no assertion fails the attempt with `has no assertion` naming `where`.
(e) AC3 stage: a files reply naming an existing library step file is rejected (message includes "frozen library step file"); and the unit test of `frozenStepFileChanges` shows a changed library file is reported, an allowed replacement's expected content is not, and a different change to the allowed file is.
(f) Without any replacement request, an ordinary job's stage is unchanged (the existing tests in the second command line pass unchanged).

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (exit status, pass/fail counts for each command)
- Unresolved issues (including any existing assertion you extended, and why)
