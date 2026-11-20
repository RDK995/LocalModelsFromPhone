TASK  M63zzzzzzw T1 — write-time refusal of impossible checks (command result with no command run; screen step with no page opened; later open step moved first)
Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — one new rule pass at the end of checkMenuProposal plus a moved-line in movedStepsDetail; clear unit-test oracle; the existing-test constraints are spelled out below.

Standing rules: read and obey /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzw-rules.txt first. (T2 and T3 are already committed; no other worker runs at the same time as you.)

Relevant Requirements:
FR259 (1) and (4), AC258. Full text: .harness/requirements.md lines 5670-5716 (part (1) ~5686-5701, part (4) ~5712-5716, including the OWNER OK quoted word for word). Milestone: .harness/milestones.md section "## M63zzzzzzw", criteria M63zzzzzzw-AC1, -AC2, -AC3 (and AC6's constraints).

Goal:
checkMenuProposal (server/src/jobs/checkMenu.ts ~line 740) gains, as its LAST rule — after the FR172 (4) group moves, FR187/FR252 attribute values, FR236 test-runner rule AND the per-blank value loop, i.e. just before the `not_checked` handling — a walk over each scenario's MENU steps in order Given, When, Then (library phrases are skipped; a step counts only if its phrase is offered on opts.menu):

(a) Command-result step needs a command. A step whose phrase is `the command output contains {string}`, `the command succeeded` or `the command failed` (TypeScript forms) or `the command output contains "{text}"`, `the command succeeded`, `the command failed` (Python forms) with no earlier `I run the project command {string}` / `I run the project command "{command}"` step in the same scenario is refused with exactly:
  Scenario "<name>": "Then <step>" checks a command's result, but this scenario runs no command before it; add 'When I run the project command ...' first, or check the page instead.
  where <step> is the step with its blanks filled (use the existing fillBlanks helper, the way FR172 moves name their step). The same scenario with a run step first passes. The FR236 rule and its reason are unchanged.

(b) Screen step needs an open page. Screen steps: `I type {string} into {string}`, `I click {string}`, `I click the button with the text {string}`, `the field {string} has the value {string}`, `the element {string} has the text {string}`, `an alert popped up with the text {string}`, `no alert popped up`, `the console logged {string}`. Open steps: `I open the component in {string}`, `I open the component {string} in {string}`, `I open the page {string}`. For the first screen step that has no earlier open step:
  - if the scenario's When group has an open step later on, move the FIRST such open step to the front of the When group (order of all other steps kept), and report it in the result's `moved`; then re-walk that scenario (after the move, checking continues, e.g. a command-result rule still applies);
  - if the scenario has no open step at all (or only one that cannot be moved because it is not in When and comes later), refuse with exactly:
  Scenario "<name>": "<kw> <step>" uses the page, but this scenario opens no page before it; add 'When I open the component in ...' or 'When I open the page ...' first.
  (<kw> is the step's group keyword Given/When/Then, <step> its filled text.)
  Rule order within a scenario: walk in order; the first impossible step decides (a move then re-walk, or a refusal). Across scenarios, the first refusal in scenario order is returned.

Reporting the move: extend MenuStepMove (checkMenu.ts ~line 701) in a backward-compatible way (e.g. optional `kind: "open-first"`; existing moves carry no kind) so movedStepsDetail(moved) gives:
  - for group moves only: EXACTLY today's string (byte-identical);
  - for open-first moves: its own plain line, e.g. `The open step "When I open the component in "src/App.tsx"" was moved to the front of When in scenario "<name>" so the page is open before it is used.` (one sentence per move);
  - both kinds: today's group-move sentence (group moves only) followed by a space and the open-first sentence(s).
  The checks_menu_steps_moved event (jobs.ts ~6373 and ~6483, featurePlan.ts ~796 / ~1003 moved_steps) already uses movedStepsDetail and `moved`; ensure an open-first move alone also produces that event (check those callers emit when `moved` is non-empty — they do via `reply.moved`/`checked.moved`; change callers only if needed).

This run's job 2 scenario must be refused: Given `the file "package.json" exists` (or whatever Given it uses — see .harness/evidence/e2e/2026-11-20T08-09-54-946Z-h2jqf4/ for the exact approved scenario; FR259 says: Given package.json; When type "Test Value 123" into "input[type=text]", click the button with the text "Submit", open the component in "src/App.tsx"; Then `the command output contains "Test Value 123"`). Expected: the open step is moved first, then (a) refuses the command-output step.

Existing tests — the ONLY permitted edits (OWNER OK, this milestone only; quoted in requirements line ~5714):
  1. server/src/jobs/checkMenuMoveGroup.test.ts: the two tests (~lines 19 and 33) whose sample uses 'the command succeeded' with no command run may have their SAMPLE scenario text tidied by adding the missing 'When I run the project command ...' step. Their expect lines stay exactly as they are (if the added step changes a `moved` list or count the test asserts, put the run step where it does not change what is asserted; if impossible, STOP and return BLOCKED with file:line).
  2. server/src/http/scenarioReviewMenuInteraction.test.ts test (4): its second-half sample check 'The files are listed' reads the screen with no open step; that one screen-reading step may be swapped for a step that does not use the screen (e.g. `the file ... exists` with a file the test project has). Test (3) gets no change. Expect lines unchanged (review-call counts etc.).
  3. server/src/jobs/checkMenuSelectorBlank.test.ts must pass UNCHANGED (that is why the new rules run after the value loop).
  Any other existing test failing because of the new rules, or any expect line needing a change: STOP and return BLOCKED naming file:line and the failing assertion.
  server/src/http/jobsImpossibleCheck.test.ts is a NEW file of this milestone (T3): its scenario ("I look at the project files" then `the command output contains "Test Value 123"`, no run step) will now be refused at write time. Change only its SET-UP so it still reaches the same locked failure output (for example stub the scenarios-check output, or freeze the scenario directly instead of going through the proposal, whatever its setup allows); keep every one of its assertions.

New tests (Red first): new file server/src/jobs/checkMenuImpossibleOrder.test.ts with cases: (a) TypeScript: each of the three command-result steps with no run step refused with the exact reason; same with `When I run the project command "bun run build"` (or a command the test's MenuCommands allow) first passes; Python menu: `the command output contains "{text}"` with no run step refused, with a run step passes; FR236 refusal still given its own reason for a test-runner run followed by an output check of other words; (b) a screen step with no open step at all refused with the exact reason (one TypeScript case for type, one for the console step); a When group with a later open step: the open step is moved to the front of When, the rest keep order, the proposal passes, `moved` holds the open-first move, and movedStepsDetail gives the new line; a group move alone gives today's exact line (assert against the existing string format); this run's job 2 scenario is refused with the command-result reason; (c) a proposal refused by an existing value check (e.g. a blank rule) that ALSO has an impossible order keeps the existing value-check reason.

Files Allowed To Change:
- server/src/jobs/checkMenu.ts (checkMenuProposal, MenuStepMove, movedStepsDetail, small helpers; TYPESCRIPT_MENU / PYTHON menu entries NOT changed)
- server/src/jobs/jobs.ts and server/src/jobs/featurePlan.ts (only if an open-first move alone would not produce the moved event; minimal)
- server/src/jobs/checkMenuImpossibleOrder.test.ts (new)
- server/src/http/jobsImpossibleCheck.test.ts (set-up only, assertions kept)
- server/src/jobs/checkMenuMoveGroup.test.ts (owner-OK sample text only)
- server/src/http/scenarioReviewMenuInteraction.test.ts (owner-OK swap in test (4) only)

Constraints:
- Follow existing repository patterns. No new dependencies. Do not weaken tests. No prompt text, reply schema, menu phrase/meaning, check name or cap changes. KNOWN_REPAIRS unchanged; no known-good reply or fixture changed.

Tests (each in the foreground, as separate runs):
- cd server && bun test src/jobs/checkMenuImpossibleOrder.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuMoveGroup.test.ts src/jobs/checkMenuSelectorBlank.test.ts src/jobs/checkMenuTestRunnerOutput.test.ts src/jobs/checkMenuProposal.test.ts src/jobs/checkMenuPythonProposal.test.ts src/jobs/checkMenuPython.test.ts
- cd server && bun test src/http/scenarioReviewMenuInteraction.test.ts src/http/jobsImpossibleCheck.test.ts src/http/featurePlanEmptyCheck.test.ts src/http/jobsPlanProjectCommand.test.ts src/http/jobsCheckMenu.test.ts src/http/jobsCheckMenuGate.test.ts src/http/jobsPythonCheckMenu.test.ts
- cd server && bun test src/jobs/checkMenuBlanks.test.ts src/jobs/checkMenuPage.test.ts src/jobs/checkMenuPlainPage.test.ts src/jobs/checkMenuPlainPageMenu.test.ts src/jobs/checkMenuInteraction.test.ts src/jobs/checkMenuAlert.test.ts src/jobs/checkMenuConsole.test.ts src/jobs/checkMenuStorage.test.ts
- cd server && bun test src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
- cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts, exit status)
- Test result (PASS / FAIL / BLOCKED)
- Unresolved issues
