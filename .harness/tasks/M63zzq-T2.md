TASK M63zzq-T2 (tier Mid, sonnet, ORDINARY_IMPLEMENTATION: pure validation functions + schema with stated rules and tests; not mechanical)

Read and obey /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzq-HARD-RULES.txt first.

Goal:
Add the menu proposal check (pure functions, no job pipeline wiring yet): the menu proposal schema, the offered-phrase list with library clashes left out, the blank checks by code, and the `not_checked` list. A later task (T3) calls these from the job pipeline and records the `check_menu_gaps` event; T3 depends on the exact names below.

Relevant Requirements:
FR163 (2) and (3), AC161 (b), in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 2390-2414 (read 2368-2433 in full). FR66/FR71 for context only.

Acceptance Criteria:
- M63zzq-AC2: The menu proposal check accepts valid picks and refuses a `new_step`, an off-menu phrase and each bad blank (a path with `..`, a leading `/`, a path under `features/`, a bad npm name, a command that is not the project's unit, typecheck or lint command or `bun run <script>`, the scenarios command) with a reason naming the scenario, the step, the blank and the rule; the menu schema has no new_step branch and its phrase enum is the menu plus the project library phrases, minus a library phrase that clashes with a menu example; a `not_checked` list is accepted (at most 5) and returned for recording (the event itself is T3).
- No existing test's expect line changes; existing scenarios.test.ts still passes.

Design (decided; T3 depends on these names). Put everything in server/src/jobs/checkMenu.ts (already exists from T1: MenuBlank, MenuEntry, TYPESCRIPT_MENU, MENU_STEP_FILE, menuFor, menuStepFileContent — keep those unchanged). Reuse scenarios.ts types (Proposal, Step, ProposedScenario, LibraryEntry, Checked if exported) and existing helpers rather than duplicating; you may export an existing private helper from scenarios.ts if needed (no behaviour change there).
1. export type MenuCommands = { unit?: string; typecheck?: string; lint?: string; scenarios?: string }  (the project's commands, see server/src/jobs/projects.ts ~line 66 and ProjectCommands in server/src/jobs/jobs.ts ~line 445).
2. export function checkBlank(type: MenuBlank, value: string, commands: MenuCommands): string | undefined — undefined when valid, else the broken rule in plain words. Rules (FR163 (2), verbatim intent):
   path: project-relative, no leading "/", no ".." segment, no backslash, not under features/ or node_modules/ or .git/ (also not equal to those folders), non-empty, at most 200 characters.
   package: the npm name pattern of server/src/jobs/packageInstall.ts (NPM_NAME, line 32, plus its length limit 214) — export and reuse it rather than copy, if that needs only adding `export`.
   script: /^[A-Za-z0-9:_-]{1,64}$/.
   text: non-empty after trimming, at most 200 characters, no line break (\n or \r).
   command: after trimming and collapsing spaces, exactly equal to commands.unit, commands.typecheck or commands.lint (each trimmed/collapsed the same way), or `bun run <script>` where <script> passes the script rule; never equal to commands.scenarios (refuse with a rule naming the scenarios command even if it also has the bun run form).
3. export function offeredPhrases(menu: readonly MenuEntry[], library: string[]): { menu: string[]; library: string[] } — menu = every menu phrase; library = the project's library phrases minus: any equal to a menu phrase; any whose pattern matches a menu entry's example; any that a menu phrase matches when the library phrase is filled in (each {string} -> "x", each {int} -> 1, {float} -> 1.5, {word} -> x). Use the matcher scenarios.ts already uses (patternRegex; there is no @cucumber/cucumber-expressions in the server).
4. export function menuProposalSchema(offered: string[], maxScenarios = MAX_SCENARIOS, minScenarios = 1): Schema — same shape as proposalSchema (scenarios.ts line 131) but: the step is only { phrase (enum = offered), args (string array) } with no new_step branch; no `examples` property (no Scenario Outlines on a menu job: every blank is a literal the server can check, an outline placeholder would escape the blank checks); an optional top-level `not_checked`: array of strings, maxItems 5, each maxLength 200.
5. export function checkMenuProposal(value: unknown, opts: { menu: readonly MenuEntry[]; library: string[]; commands: MenuCommands; maxScenarios?: number; minScenarios?: number }): { ok: true; value: Proposal; notChecked: string[] } | { ok: false; reason: string }
   - The base shape (feature, scenarios, name, label, given/when/then arrays, scenario count) is checked the same way checkProposal does (reuse checkProposal or its parts where you can; do not change checkProposal's behaviour).
   - Refuse a step holding new_step: reason names the scenario and says menu jobs pick only listed steps, pointing at "the check menu list in the request".
   - Refuse a phrase not in offeredPhrases(...).menu or .library: same pointer.
   - Refuse a menu step whose keyword group differs from the entry's keyword (a Then phrase under given/when, etc.) with a reason naming scenario/step.
   - Refuse args count != the phrase's blanks count.
   - For a menu phrase, run checkBlank on each arg with its blank type; library phrase args are not blank-checked (they are the project's own steps).
   - Refuse `examples` present.
   - A broken blank gives a reason of this form (FR163 (2) example): `Scenario "Packages added", step "Then the package {string} is installed": "../react" is not a package name; use the npm name, such as "react"` — i.e. names the scenario, the keyword + phrase, the value, and the rule (with a short hint for each type).
   - not_checked: optional; must be an array of at most 5 non-empty strings each at most 200 characters, else refused; returned as notChecked ([] when absent). It is not part of the returned Proposal.
   - Collect all problems or return the first: follow what checkProposal does.

Tests: new file server/src/jobs/checkMenuProposal.test.ts (do NOT edit checkMenu.test.ts — another task is editing it now). Cover every refusal listed in M63zzq-AC2 by name, a valid multi-scenario proposal accepted, the reason format (scenario, step, value, rule), offeredPhrases leaving out (a) a library phrase equal to a menu phrase, (b) one matching a menu example (e.g. library 'the file {string} exists' style clash, or a library pattern like 'the file {string} contains {string}' variants), (c) keeping an unrelated library phrase; menuProposalSchema has no new_step anywhere (JSON.stringify check), no examples property, enum equals menu + kept library, not_checked maxItems 5; not_checked of 6 refused, of 5 accepted and returned.
Red -> Green -> Refactor: tests first, show they fail, then implement.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/checkMenu.ts (142 lines; read in full)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/scenarios.ts (proposalSchema line 131, step check ~line 245-272, checkProposal line 365, patternRegex, stepText ~458)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/packageInstall.ts (NPM_NAME line 32)

Files Allowed To Change:
- server/src/jobs/checkMenu.ts
- server/src/jobs/checkMenuProposal.test.ts (new)
- server/src/jobs/scenarios.ts (only adding `export` to existing helpers/types; no behaviour change)
- server/src/jobs/packageInstall.ts (only adding `export` to NPM_NAME; no behaviour change)

Constraints:
- Follow existing patterns. No new dependencies. Do not weaken tests. Do not edit existing test files. Do not commit. Do not touch .harness/. Do not touch server/check-menu/ or checkMenu.test.ts (parallel task).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/checkMenuProposal.test.ts src/jobs/scenarios.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result (PASS / FAIL / CONTINUE with handoff path)
- Red evidence
- Unresolved issues
