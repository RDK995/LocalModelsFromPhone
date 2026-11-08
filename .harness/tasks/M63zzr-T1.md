TASK — M63zzr T1: the feature's checks calls pick from the check menu when menu mode is on

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — ordinary feature work across featurePlan.ts and its deps; a stated oracle (new tests through the feature API).

Repository: /Users/ryankenny/Projects/CodingHarnessv2 (server code in server/; run commands from server/). Branch m63zzr-feature-checks-menu. Do NOT commit; the orchestrator commits.

Goal:
With the jobs option `checkMenu: true` and a feature whose project language has a check menu (TypeScript: `menuFor("typescript")` in server/src/jobs/checkMenu.ts), the feature checks call (FR112, first ask and its retries), the re-plan checks call (FR106/FR112) and the checks fix-up call (FR116, `runFeatureChecksFixUp`) in server/src/jobs/featurePlan.ts use the menu exactly as a menu job's own proposal does (FR163 (2)-(3)): the schema offers only menu phrases and the project's non-clashing library phrases (`offeredPhrases`), with no `new_step` branch; every scenario is checked by code with `checkMenuProposal` (off-menu phrase, new_step, wrong group, value count, blank rules) and a refused answer is asked again within the existing 3 tries with the refusal reason in the "turned down" line, exactly as today's refusals are. With `checkMenu` off, or a language with no menu (Python), everything is exactly as today (byte-identical schemas, instructions and prompts).

Relevant Requirements:
- .harness/requirements.md lines 2434-2449 (FR164, read (1) and (4)); FR163 (2)-(3) at lines 2368-2433 (the menu rules this reuses); AC162 at lines 3839-3844.
- Milestone: .harness/milestones.md section "## M63zzr" (criterion M63zzr-AC1).

Design (decided; follow it):
1. `FeatureQuestionDeps` (server/src/jobs/featureQuestions.ts:150) gains two optional fields: `checkMenu?: boolean` and `projectCommands?: (name: string) => MenuCommands | undefined` (type from checkMenu.ts). server/src/http/featureRoutes.ts `deps(...)` (~line 143) sets `checkMenu: options.checkMenu` and `projectCommands` reading the project's `commands` from the projects config the same way the file already resolves the project folder (return undefined when unknown). In featurePlan.ts the commands fall back to `TYPESCRIPT_COMMANDS` (server/src/jobs/createProject.ts), as jobs.ts does (`project.commands ?? TYPESCRIPT_COMMANDS`).
2. A feature is "on the menu" when `deps.checkMenu === true` and `menuFor(language)` is defined, `language` being the feature's language as `loadChecksLibrary` normalises it. Decide it once per call from deps + feature (never stored on the feature).
3. Move `checkMenuBlock` (server/src/jobs/jobs.ts ~line 352, with its `placeholderCount` dependency as needed) into checkMenu.ts as an export and import it back into jobs.ts, unchanged in output. Do not change `MENU_PROPOSAL_SYSTEM` or anything else in jobs.ts.
4. Schema: a menu variant of `featureChecksSchema` (a new exported function, or an optional argument — your choice; the existing call signature and output for non-menu stay identical) built from `menuProposalSchema(offeredAll, 2 * jobsAsked, 1)` with `job: {type: "integer"}` added to the scenario item's properties and to its `required`, and with the top-level `not_checked` property removed (a feature checks answer has no not_checked list; a `not_checked` key in a reply is ignored).
5. Validation: `validateFeatureChecks` and `keepValidChecks` gain an optional menu context `{ menu, commands }` (or equivalent). In menu mode each chunk that today goes to `checkProposal(...)` goes instead to `checkMenuProposal({feature, scenarios: chunk}, { menu, library, commands, maxScenarios: CHECK_CHUNK, minScenarios: 1 })`; a refusal becomes `the feature checks do not fit the scenario form: <reason>` exactly as today. Every caller in featurePlan.ts (runChecksCall first ask and retries, the re-plan checks, runFeatureChecksFixUp, keepValidChecks calls there and in `legacyChecksFixUp`) passes the menu context when the feature is on the menu.
6. Instructions/prompt: add menu variants of FEATURE_CHECKS_INSTRUCTION, FEATURE_REPLAN_CHECKS_INSTRUCTION and FEATURE_CHECKS_FIXUP_INSTRUCTION whose only difference is that the sentence allowing new step phrases ("You may use new step phrases (\"new_step\") where no library phrase fits, but you must not use a library phrase that checks something else.") is replaced by: "Every step must be one of the check menu steps (or the project's library steps) listed in the request, given as {\"phrase\": the phrase exactly as listed, \"args\": one value for each {string}, in order}; there are no new steps: do not use new_step, do not invent a phrase, and do not write an Examples table. Fill every value with concrete values from the owner's description and answers." Keep the existing constants unchanged. In menu mode the user message of each of those calls ends with `checkMenuBlock(menu, offered.library)`.
7. Nothing else changes: the plan call (featurePlanSchema/FEATURE_PLAN_INSTRUCTION), the re-plan job-list call, attempt counts, the saved-job-list (FR119) behaviour, records, pauses.

Acceptance Criteria:
- New test file server/src/http/featureChecksMenu.test.ts, written red first, driving the feature API with a scripted feature model (copy the setup pattern of server/src/http/featurePlanChecks.test.ts / featureReplanChecks.test.ts, with `checkMenu: true` added to the jobs options and a TypeScript project), shows:
  (a) the checks call's `format` schema has no `new_step` anywhere (JSON.stringify contains no "new_step"), its step `phrase` enum holds the menu phrases (e.g. "the file {string} contains {string}"), and the scenario item requires `job`; the checks call's user message contains the check menu block text ("The check menu");
  (b) a checks answer using `new_step` is refused (the next checks request carries the turned-down line naming "not a new step" / the menu pointer) and a following answer of menu picks with good blanks is accepted: the feature reaches `waiting_for_plan_approval` with those checks in plan.checks;
  (c) an answer with an off-menu phrase is refused with "this phrase is not on the menu", and one with a bad blank (e.g. path "../x") is refused naming the rule;
  (d) the re-plan checks call and the fix-up call also send the menu schema (no "new_step") and refuse a new_step answer (one test each is enough);
  (e) with `checkMenu` off the checks call's schema still contains "new_step" (today's behaviour unchanged).
- Existing tests' assertions unchanged (no expect line changed or removed in any existing test file).
- `bun run typecheck` passes.

Relevant Files:
- server/src/jobs/featurePlan.ts (whole file, 797 lines; schemas 1-60, validateFeatureChecks 130-188, keepValidChecks 190-227, instructions 266-336, prompts 283-350, loadChecksLibrary 430-451, runFeatureChecksFixUp 483-563, runFeaturePlan 571-797)
- server/src/jobs/checkMenu.ts (menuFor 136, offeredPhrases 199, menuProposalSchema 214, checkMenuProposal 252)
- server/src/jobs/jobs.ts lines 335-362 (MENU_PROPOSAL_SYSTEM, checkMenuBlock) — move checkMenuBlock only
- server/src/jobs/featureQuestions.ts (FeatureQuestionDeps at 150)
- server/src/http/featureRoutes.ts (deps at ~143; JobsOptions comes from server/src/http/jobRoutes.ts, which already has `checkMenu?: boolean` at ~57)
- Tests to model on: server/src/http/featurePlanChecks.test.ts, server/src/http/featureReplanChecks.test.ts, server/src/http/jobsCheckMenu.test.ts (menu replies), server/src/jobs/checkMenuProposal.test.ts

Files Allowed To Change:
- server/src/jobs/featurePlan.ts
- server/src/jobs/checkMenu.ts
- server/src/jobs/jobs.ts (only: remove checkMenuBlock and import it from checkMenu.ts)
- server/src/jobs/featureQuestions.ts
- server/src/http/featureRoutes.ts
- server/src/http/featureChecksMenu.test.ts (new)
- server/src/jobs/featurePlanMenu.test.ts (new, optional unit tests)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests; no existing test file may change.
- Red → Green → Refactor.
- Never touch the owner's server on 127.0.0.1:7789; no launchctl. No git stash/reset/checkout --/restore/clean. Do not commit.
- No shell polling loops; run commands once in the foreground. Never run the whole server suite; only the tests below.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/featureChecksMenu.test.ts src/jobs/featurePlanMenu.test.ts src/http/featurePlanChecks.test.ts src/http/featureReplanChecks.test.ts src/http/featurePlan.test.ts src/jobs/featurePlan.test.ts src/http/jobsCheckMenu.test.ts src/jobs/checkMenuProposal.test.ts && bun run typecheck
(omit src/jobs/featurePlanMenu.test.ts from the command if you did not create it)

Return:
- Summary
- Files changed
- Tests run
- Test result (with pass/fail counts)
- Unresolved issues
