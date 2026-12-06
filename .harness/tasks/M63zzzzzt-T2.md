TASK M63zzzzzt-T2   (tier: Cheap, model haiku, reason BOUNDED_LOW_RISK - one stated refusal rule in one function with exact reason text and stated test cases)

Read first: .harness/tasks/_M63zzzzzt-rules.txt (session rules, test groups).

Goal:
FR236 (2)+(3): checkMenuProposal (server/src/jobs/checkMenu.ts ~691), TypeScript menu only, turns down a scenario that has a `I run the project command {string}` step with a TEST-RUNNER command and a `the command output contains {string}` step whose text is NOT one of the runner's own total words. Built red -> green -> refactor.

Relevant Requirements:
FR236 (2) and (3), AC235 in .harness/requirements.md (grep -n 'FR236' / 'AC235'). Milestone M63zzzzzt AC2 in .harness/milestones.md (grep -n '^## M63zzzzzt').

Exact behaviour:
1. Test-runner command (compare after trimming / collapsing spaces): equal to opts.commands.unit (tidied the same way); or starts with "bun test"; or is "bun run test"; or is "bun run <name>" where opts.commands.scripts?.[name] (trimmed) starts with "bun test". Add an OPTIONAL field `scripts?: Record<string, string>` to `MenuCommands` (checkMenu.ts:478). Do not wire callers to fill it (leave callers unchanged); it is used only when given.
2. Runner total words (text trimmed): matches /^\d*\s*(pass|fail)$/i (e.g. "4 pass", "0 fail", "pass"), or contains "expect() call", or matches /^Ran \d+ tests?/. Those are accepted.
3. Reason text, exactly (with <name>, <text>, <command> filled; <command> is the command as written in the step):
   Scenario "<name>": a passing test run does not print test names, so "the command output contains "<text>"" after "<command>" can never pass; check the page or a file instead.
   Returned via the function's existing fail(...) path, like the other menu refusals. Place the check where the typed proposal is available (after checkProposal and the group moves) so scenario names/args are reliable; first such scenario wins.
4. TypeScript menu only: apply only when opts.menu is the TypeScript menu (e.g. `opts.menu === TYPESCRIPT_MENU`, or another reliable test you justify). The Python menu's behaviour is unchanged (checkMenuPythonProposal.test.ts must pass untouched). A scenario with output contains after a non-runner command (lint, typecheck, other scripts) is unchanged.
5. New test server/src/jobs/checkMenuTestRunnerOutput.test.ts (model on server/src/jobs/checkMenuProposal.test.ts; read only). Cases:
   - run j390un's rewrite: scenario "job 3: check submit button success message" with Given (TypeScript menu Given phrase, e.g. the project folder has a package.json), When `I run the project command "bun run test"`, Then `the command succeeded`, And/Then `the command output contains "success message"` -> ok false, reason equal to the exact text above;
   - same with "bun test" and with "bun test src/App.test.tsx"; and with the unit command (commands.unit set to e.g. "bun test" or "bunx vitest run" and the step using exactly that) -> turned down;
   - "bun run unit" with commands.scripts { unit: "bun test" } -> turned down; without scripts -> accepted;
   - "4 pass", "0 fail", "Ran 4 tests" -> accepted (ok true);
   - output contains "error" (or any text) after the lint command and after the typecheck command (commands.lint / commands.typecheck values) -> accepted;
   - the Python menu with an analogous scenario (if the Python menu has those phrases) -> unchanged result versus today (accepted).
   Use the real menu phrases from checkMenu.ts. Show the turn-down cases failing before the change (red evidence).

Relevant Files:
- server/src/jobs/checkMenu.ts (MenuCommands ~478, checkMenuProposal ~691, phrases ~122 and ~392)
- server/src/jobs/checkMenuProposal.test.ts, checkMenuPythonProposal.test.ts (patterns; read only)

Files Allowed To Change:
- server/src/jobs/checkMenu.ts
- server/src/jobs/checkMenuTestRunnerOutput.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Existing test files are not edited at all. All session rules apply.
- No prompt, schema, menu entry meaning text, or existing refusal text changed.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/checkMenuTestRunnerOutput.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuProposal.test.ts src/jobs/checkMenuBlanks.test.ts src/jobs/checkMenuPythonProposal.test.ts src/jobs/gateCorpus.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines)
- Test result
- Red evidence
- Setup-only edits to existing tests (should be none)
- Interpretations made
- Unresolved issues
