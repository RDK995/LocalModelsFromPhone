TASK M63zzq-T3 (tier Top, opus, CROSS_CUTTING: threads a new switch from the HTTP options through JobService into the proposal request and writeAndProveChecks, the job pipeline's central seam; tightly coupled with existing paths that must stay unchanged)

Read and obey /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzq-HARD-RULES.txt first.

Goal:
Wire the check menu (built in T1/T2, server/src/jobs/checkMenu.ts) into the job pipeline behind a new switch `checkMenu` (default off). With it on, a TypeScript job is a "menu job": its proposal request lists the menu, its reply is checked by checkMenuProposal, and writeAndProveChecks writes the feature file plus the fixed menu step file and goes straight to the red gate with no model-written step code, then freezes, commits and goes on to planning. With it off, or for a non-TypeScript project, nothing changes.

Relevant Requirements:
FR163 (3) and (4), AC161 (c), in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 2368-2433 (read in full). Architecture component C16 (.harness/architecture.md; grep -n '^#' to find C16).

Acceptance Criteria:
- M63zzq-AC3: Through the job API with a scripted model and `checkMenu` on, a TypeScript job's proposal request lists the menu, its picks are reviewed and approved, features/steps/ken-menu.steps.ts is written in the job's working copy, no `step_definitions` and no `step_definition_review` model call is made (job.model_calls), the red gate passes, the checks are frozen and committed ("ken-code: checks frozen") with the menu file among them, and the job goes on to planning.
- Part of M63zzq-AC2 that lives here: the phrase enum of the schema sent with a menu job's proposal request equals the menu phrases plus the project's library phrases minus clashes (offeredPhrases), asserted in a test; a reply's `not_checked` list is recorded as a `check_menu_gaps` event (with the texts) and changes nothing else; a menu reply with new_step or an off-menu phrase is refused with checkMenuProposal's reason and asked again within today's attempt count (FR66/FR71), as the existing proposal refusal path does.
- With checkMenu off, every existing test still passes unchanged (no existing expect line changes).

Design (decided):
1. server/src/http/jobRoutes.ts: `JobsOptions` (line ~18) gains `checkMenu?: boolean` with a doc comment (FR163 (3)), passed to JobService the same way `featureChecks` (line ~52, passed ~86) and `scenarioReview` are. Do NOT turn it on in main() (that is M63zzr / FR164).
2. server/src/jobs/jobs.ts: JobService / JobModelOptions (~line 518 has scenarioReview / stepDefinitionReview) gains `checkMenu?: boolean`. A job is a menu job when checkMenu is on AND menuFor(project.language) is defined (TypeScript only for now). Store the decision so later stages and T4 can read it (a small helper `isMenuJob(job)` or a field set at proposal time — your choice; name it in your return).
3. proposeScenarios (~line 3669): for a menu job, build offered = offeredPhrases(menuFor(lang)!, libraryPhrases); send menuProposalSchema([...offered.menu, ...offered.library]) as the schema; the request text lists every menu entry (keyword, phrase, meaning, example) as a numbered list under a clear heading such as "The check menu" and says steps may be only these phrases (or the listed project library phrases) with each {string} filled in, no new steps, no Scenario Outline / Examples, and an optional not_checked list (at most 5) for what no menu step can check. Replace or omit the parts of today's request that tell the model to write new_step steps — for a menu job only. Validate the reply with checkMenuProposal({menu, library: offered.library, commands: project commands, ...}); on refusal use the existing refusal/retry path and attempt count. On acceptance record a `check_menu_gaps` event when notChecked is non-empty. The scenario review (FR78 (A)) stays; for a menu job its request adds one sentence saying the checks can use only the menu steps listed, so it judges whether they check what the job builds, not how they are written. FR156 command settling, FR131, FR132 and owner approval unchanged.
4. writeAndProveChecks (~lines 1685-2237): for a menu job, write the rendered feature file (renderFeature, as today), write features/steps/ken-menu.steps.ts from menuStepFileContent(lang) when missing or different (MENU_STEP_FILE), and skip: the step_definitions model call (~1817), library-step replacement (FR84), tidyAndCheckStepFiles / step-file lint and typecheck (FR79, ~1971), outline repairs (FR152), import/world-value/escape corrections (FR154, FR158), step matching / parameter / trap checks, and reviewStepDefinitions (~2066). Then run runRedGate (~2084) with the menu file as the new step file when this job wrote it; on pass, hashChecks + commit "ken-code: checks frozen" as today (~2165-2190) with the menu file included, and go on to planning. On a red-gate failure in this task, keep today's handling unchanged (T4 replaces it with code decisions). Keep the menu branch a clearly separated early branch (e.g. a helper `writeAndProveMenuChecks`) rather than sprinkling conditions through the existing path, so the checkMenu-off path is byte-for-byte the same behaviour.
5. Tests: new file server/src/http/jobsCheckMenu.test.ts, modeled on the existing job-API tests with a scripted model and a real TypeScript-kit project (find the closest: jobsRedGate.test.ts, and how it builds JobService / routes, scripts model replies, and reads job.model_calls and events). Cover: AC3 end to end (request contains the menu heading and every menu phrase; schema enum equals menu + kept library and has no new_step; menu file written; no step_definitions / step_definition_review in model_calls; red gate passes; "ken-code: checks frozen" commit includes features/steps/ken-menu.steps.ts (git show --name-only in the working copy); job reaches planning). Plus: not_checked -> check_menu_gaps event; a new_step reply refused then a valid reply accepted within the attempt count; checkMenu off -> today's path (a step_definitions call is made) — a light check only.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/checkMenu.ts (read in full)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/jobs.ts (large: read in ranges around the named lines; find symbols by grep)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/http/jobRoutes.ts
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/scenarios.ts (renderFeature, readStepLibrary)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/http/jobsRedGate.test.ts (test pattern; API tests live in server/src/http/)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobRoutes.ts
- server/src/jobs/checkMenu.ts (additions only; keep existing exports' behaviour)
- server/src/http/jobsCheckMenu.test.ts (new)
- If a prompt text module holds the proposal request wording (e.g. a prompts file next to jobs.ts), that file too — additions for the menu job only; name it in your return.

Constraints:
- checkMenu off must leave every existing behaviour and model request text unchanged. No new dependencies. Do not edit existing test files. Do not commit. Do not touch .harness/. Do not turn checkMenu on in main().
- Red -> Green -> Refactor: write the new API test first and show it fails, then implement.
- This is large: if you run low on context, stop at a clean point and return CONTINUE with a handoff file at /tmp/M63zzq-T3-handoff.md (what is done, what remains, test status).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsCheckMenu.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuProposal.test.ts src/http/jobsRedGate.test.ts src/jobs/scenarios.test.ts && bun run typecheck

Return:
- Summary (name the menu-job marker you chose)
- Files changed
- Tests run (with pass/fail counts)
- Test result (PASS / FAIL / CONTINUE with handoff path)
- Red evidence
- Unresolved issues
