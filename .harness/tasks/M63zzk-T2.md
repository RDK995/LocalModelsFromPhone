TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION - a skip rule in the FR156 (2) up-front command settling, with job-API tests.

Goal:
FR157 part 2. The FR156 (2) up-front settling (`settleScenariosByCommand` in /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/jobs.ts, ~line 2210, using `commandSettledCandidates` from server/src/jobs/settledCommandScenarios.ts) sets an approved new scenario to keeps_working when its When runs the project's typecheck/lint command, its Thens only expect success, and the command passes on the untouched worktree. Add: a candidate is skipped (keeps its "new" label, no command run for it, no checks_settled_by_command event for it) when any of its Given steps names a quoted project file path that does not exist in the untouched job worktree. A "quoted project file path" is a quoted word (inside "..." or '...'; for a library-phrase step, its args are the quoted parts — see stepText in settledCommandScenarios.ts) holding a "/" or a file extension (for example "src/main.tsx", "package.json", "src/App.tsx"). Givens naming no file, or only files that exist, are settled as today. Existence is checked relative to the worktree path settleScenariosByCommand already receives. If every candidate is skipped, no command is run at all.

Live cause: Given `the project contains "src/main.tsx" and "src/App.tsx"` (files the job creates) was settled keeps_working because `bun run typecheck` passed on the empty starter. Make sure the detection handles several quoted paths in one step, and Examples-free scenarios only (candidates already exclude Examples).

Suggested shape (your choice): a pure exported helper in settledCommandScenarios.ts, e.g. `givenFilePaths(scenario): string[]`, unit-tested in server/src/jobs/settledCommandScenarios.test.ts (you may ADD tests there; do not change existing ones), plus a filter in settleScenariosByCommand using fs existence on join(worktree, path).

Unchanged (FR157 (3)): everything else in FR156 (2) (the form recognition, command run once per command, the keeps_working event and SETTLED_LABEL_WHY, the "none left new" mislabel send-back within MAX_MISLABEL_SEND_BACKS), every other check and hint, reply formats, the runner. The just-landed FR157 part 1 change in the proposal loop (commit 1ebd0df7) is not to be touched.

Relevant Requirements:
/Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 2162-2193 (FR157, part (2)) and 3422-3431 (AC155 (b)). Read them.

Acceptance Criteria (this task owns the milestone's AC3):
- M63zzk-AC3: Through the job API, an approved new scenario whose When runs the project's typecheck command and whose Then only expects success, with a Given naming a quoted file (for example "src/main.tsx") missing from the untouched worktree, keeps its new label with no checks_settled_by_command event and no command run for it; the same scenario with no file-naming Given (or naming an existing file) is still settled keeps_working.
- Tests: a NEW file /Users/ryankenny/Projects/CodingHarnessv2/server/src/http/jobsSettledMissingFile.test.ts with test names prefixed 'M63zzk-AC3', copying the fixture patterns of server/src/http/jobsSettledByCommand.test.ts (how a starter that typechecks is set up, how "no command run" is observed, how the approved checks and events are read). Cover: missing quoted file -> stays new, no event, command not run; existing quoted file (e.g. "package.json" if the starter has it) -> settled; no file-naming Given -> settled. Assert through the job API, not private functions.
- Red first: show the missing-file test failing against the unchanged code before implementing (record it in your return).

Relevant Files:
- server/src/jobs/jobs.ts (settleScenariosByCommand ~2200-2265)
- server/src/jobs/settledCommandScenarios.ts and its test server/src/jobs/settledCommandScenarios.test.ts
- server/src/http/jobsSettledByCommand.test.ts (patterns)

Files Allowed To Change:
- server/src/jobs/jobs.ts (settleScenariosByCommand only)
- server/src/jobs/settledCommandScenarios.ts
- server/src/jobs/settledCommandScenarios.test.ts (additions only)
- server/src/http/jobsSettledMissingFile.test.ts (new)

Constraints:
- No existing test may change; no existing expect line may change or be removed. If the fix needs one changed, STOP and return FAIL naming it.
- Comments tagged `M63zzk (FR157 part 2): ...`, style of the surrounding code.
- Do not commit. Obey every rule in /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzk-HARD-RULES.txt. Do not use git checkout/restore/stash to show the red run; copy files aside in /tmp instead and confirm byte-identical restore with cmp.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsSettledMissingFile.test.ts src/jobs/settledCommandScenarios.test.ts && bun test src/http/jobsSettledByCommand.test.ts src/http/jobsMislabelSendBack.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts) and the red run you saw first
- Test result
- Unresolved issues
