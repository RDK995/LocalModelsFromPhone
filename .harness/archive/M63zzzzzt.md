## M63zzzzzt — A browser objection to a feature check that only opens, types or clicks in the simulated page is set aside, and a check that looks for test names in a passing test run's output is turned down when proposed

Status: DONE

### Outcome

FR236 (AC235). Fix loop round 5's fix (FR137 steps 3 and 4). Run 2026-11-15T10-36-12-123Z-j390un, diagnosis `.harness/evidence/e2e/2026-11-15T10-36-12-123Z-j390un/diagnosis.md`, its proposed fixes 1 and 2 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: feature e2e-front-end-screen, job 3 ("Add submit button and success message", b4c0b34e) task 2 used all 5 attempts on a frozen scenario that could never pass. The feature plan's check "job 3: check submit button success message" (Given the project folder has a package.json; When I open the component in "src/App.tsx"; When I click the button with the text "Submit"; Then the page contains the text "success message") got the scenario reviewer's untestable reason "The scenario requires a browser to be opened and driven to click a button and verify text on a page, which is forbidden." FR172 (5)'s set-aside in server/src/jobs/jobs.ts (~5619-5638) filters out put-in feature checks (`!featureCheckNames.has(s.name)`), so it went to FR130's send-back (checks_sent_back_untestable 11:08:43Z); the rewrite was `When I run the project command "bun run test"` / `Then the command succeeded` / `And the command output contains "success message"`, approved after review 5's objection was set aside as unanswerable (FR217). bun test prints only totals on a pass ("4 pass", "0 fail"), so the step ken-menu.steps.ts:160 failed every attempt; task 1 (6e1dab7) had built the button, message and a passing unit test. Fix (FR236 (1)): in the FR172 (5) block, also take put-in feature checks for which isMenuInteractionScenario(check, menuPhrases) is true into the set-aside names (untestable or rule (7) only), same event kind and detail form, before FR130's send-back. Do not add isRenderStepScenario here: render-step feature checks stay on FR232 (B1)'s first-screen rule (scenarioReviewRenderStep.test.ts "today's path" cases must stay as they are). Fix (FR236 (2)): in checkMenuProposal (server/src/jobs/checkMenu.ts), TypeScript menu only, turn down a scenario holding `I run the project command {string}` with a test-runner command (equal to commands.unit after tidy, starts with "bun test", is "bun run test", or "bun run <name>" whose package.json script starts with "bun test" when the caller passes the scripts, e.g. a new optional `scripts` field on MenuCommands filled where the project's package.json is read) and `the command output contains {string}` whose text is not runner total words (/^\d*\s*(pass|fail)$/i, contains "expect() call", or /^Ran \d+ tests?/). Reason: `Scenario "<name>": a passing test run does not print test names, so "the command output contains "<text>"" after "<command>" can never pass; check the page or a file instead.` Python menu unchanged. Fix (FR236 (3)): new tests: src/http/scenarioReviewFeatureCheckInteraction.test.ts (replay of run 2026-11-15T10-36-12-123Z-j390un job 3's feature check and the reviewer's reason: one scenario_review_browser_objection_set_aside event, no checks_sent_back_untestable, check kept; a file-only feature check with the same reason still sent back) and src/jobs/checkMenuTestRunnerOutput.test.ts (the rewritten scenario turned down with the new reason, also with "bun test" and the unit command; "4 pass" / "0 fail" / "Ran 4 tests" accepted; output contains after lint or typecheck accepted). Inputs taken from the run's job file inline; no plan-reply or red-test fixtures needed. Existing test assertions: none to change. Checked at planning: scenarioReviewMenuInteraction.test.ts covers only the job's own scenarios; scenarioReviewUnanswerableObjection.test.ts AC2 (1) uses a file-only feature check (look at project files / file exists), which keeps today's send-back; scenarioReviewRenderStep.test.ts uses render steps (not interaction steps); no TypeScript proposal test or gate-corpus case pairs a test-runner command with output contains (checkMenu.test.ts 161/167 run `bun cmd-out.ts` through cucumber, not checkMenuProposal; checkMenuPython tests are the Python menu). Any existing expect line changing is a stop for the owner. Planned tasks: T1 FR236 (1) jobs.ts set-aside + replay test (Mid); T2 FR236 (2) checkMenuProposal refusal + test (Cheap); T3 AC checks and focused groups (Cheap). Signals: none (one outcome per task, 2 production files). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). The owner's real server (127.0.0.1:7789) is read-only and the fix-loop driver is not started by the build. No live step; the fix loop runs the same test again once this is DONE.

Owns: FR236. Traces to: FR236, AC235, FR172, FR130, FR131, FR217, FR232, FR137, FR150. Depends on: M63zzzzzs.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzzzt.md` — RECORDED: 4 of 83 files attributed; C16 observed (C4-C7 test-only context); 4 edges; 4 claim mismatches (C4, C5, C6, C7 crossed by a test file but not claimed; context only; C16 claim matches the diff).

### Acceptance Criteria

- [x] **M63zzzzzt-AC1**: Browser objection to a click-only feature check set aside: a replay of run 2026-11-15T10-36-12-123Z-j390un job 3's put-in feature check (open the component, click the button "Submit", page contains "success message") with the reviewer's untestable "requires a browser" reason gets one scenario_review_browser_objection_set_aside event, no checks_sent_back_untestable event, and the check is kept; a file-only feature check with the same reason is still sent back, and render-step feature checks keep FR232's rule (AC235, FR236 (1), (3)).
- [x] **M63zzzzzt-AC2**: Test-output check turned down: checkMenuProposal with the TypeScript menu turns down the run's rewritten scenario (`bun run test`, the command succeeded, output contains "success message") and the same with "bun test" or the unit command, with the plain reason naming the scenario, the text and the command; "4 pass", "0 fail" and "Ran 4 tests" are accepted, and output contains after a lint or typecheck command is accepted as before; the Python menu is unchanged (AC235, FR236 (2), (3)).
- [x] **M63zzzzzt-AC3**: Git diff of existing test files from Baseline changes no expect line; no prompt or schema changed; server typecheck and the focused test groups pass with counts recorded (AC235).

### Baseline

e1b9bad1677d88026f93b139532eed5a8c170328 on m63zzzzzt-feature-check-objection-test-output

### Evidence

- M63zzzzzt-AC1: scenarioReviewFeatureCheckInteraction.test.ts (a) replay of run j390un job 3 feature check (open src/App.tsx, click "Submit", page contains "success message") with untestable "requires a browser" reason: 1 scenario_review_browser_objection_set_aside, 0 checks_sent_back_untestable, check kept; (b) file-only feature check same reason: 1 checks_sent_back_untestable, 0 set-aside; red before change per worker ((a) failed: sent back, 3 proposal_rejected, stuck); render-step feature checks: scenarioReviewRenderStep.test.ts unchanged and passing; GA 32/0 - .harness/evidence/M63zzzzzt-T1-verifier.log (commit c8786fcc)
- M63zzzzzt-AC2: checkMenuTestRunnerOutput.test.ts (16 cases): turned down with exact reason for bun run test / bun test / bun test src/App.test.tsx / unit command / bun run unit with scripts.unit=bun test; accepted 4 pass, 0 fail, Ran 4 tests, pass, 3 expect() calls, output contains after lint and typecheck, Python menu case; red 5 fail/11 pass before change - .harness/evidence/M63zzzzzt-T2-red.log; GC 240/0 - .harness/evidence/M63zzzzzt-T2-verifier.log (commit 7f0cccb1)
- M63zzzzzt-AC3: Both verifiers: git diff of existing test files from baseline empty; no prompt/schema/existing refusal or event detail text changed; GA 32/0, GB 16/0, GC 240/0, GR (planReplay+redReplay) 16/0, typecheck exit 0 - .harness/evidence/M63zzzzzt-T1-verifier.log, .harness/evidence/M63zzzzzt-T2-verifier.log
- Tasks: T1 FR236 (1) jobs.ts set-aside + replay test — Mid, attempt 3, PASS (routed Mid: ORDINARY_IMPLEMENTATION), commit c8786fcc. T2 FR236 (2) checkMenuProposal refusal + test — Cheap, attempt 1, PASS, commit 7f0cccb1. Planned T3 (AC checks and focused groups) folded into the two verifier runs.

### Validation

- `cd server && bun test src/http/scenarioReviewFeatureCheckInteraction.test.ts src/http/scenarioReviewMenuInteraction.test.ts src/http/scenarioReviewRenderStep.test.ts src/http/scenarioReviewUnanswerableObjection.test.ts`
- `cd server && bun test src/http/featureCheckReviewSendBack.test.ts src/http/jobsUntestableSendBack.test.ts src/http/jobsPutInImpossibleStep.test.ts`
- `cd server && bun test src/jobs/checkMenuTestRunnerOutput.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuProposal.test.ts src/jobs/checkMenuBlanks.test.ts src/jobs/checkMenuPythonProposal.test.ts src/jobs/gateCorpus.test.ts`
- `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1: PASS, tier Mid (sonnet; T1 Mid-routed, T2 Cheap under the sonnet floor); scope whole milestone (`git diff e1b9bad1677d88026f93b139532eed5a8c170328 8dcf3f01`). AC1-AC3 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran: GA 32/0, GB 16/0, GC 240/0, GR (planReplay + redReplay) 16/0, typecheck 0; full suite not run (owner 2026-10-18 focused tests only). Log `.harness/evidence/M63zzzzzt-review.log`.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-15 from fix loop round 5 (FR137 steps 3 and 4), run 2026-11-15T10-36-12-123Z-j390un, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"); diagnosis fixes 1 and 2 (with their replay tests) as one milestone. 3 criteria; no complexity signals.
- Existing test assertions: none to change (checked at planning; see Outcome). Any existing expect line changing is a stop for the owner.
- Interpretation (recorded): the diagnosis's "(or isRenderStepScenario)" is left out of fix 1, because widening it to render-step feature checks would change scenarioReviewRenderStep.test.ts's "today's path" expectations; FR232 (B1) already covers the first screen job. Fix 2 covers the TypeScript menu's bun test runner only. No plan-reply or red-test fixtures added: the replay tests take the run's check and reason inline.
- Pre-existing untracked/modified files left alone and not committed (ownership unclear), as at M63zzzzzs planning.
- milestones.md: archived M63zzzzzr at this phase (moved unchanged to .harness/archive/M63zzzzzr.md; 4602 -> 4543 lines = 4602 - 72 + 13); file still far over 400 lines because of the 330+ archived summaries.
- T2 verifier note: no test exercises the opts.menu === TYPESCRIPT_MENU gate directly (the Python menu's run-command phrase differs, so the Python case passes either way), and 'first such scenario wins' has no dedicated test. Not required by the criteria; left for the reviewer.
- MenuCommands.scripts is optional and not filled by any caller yet (packet kept callers unchanged); so 'bun run <name>' is only recognised as a test runner when a caller passes scripts, or via commands.unit / 'bun run test' / 'bun test'.
- Pre-existing untracked files server/scripts/e2e-runner-package.test.ts and server/src/jobs/orkerTurn.ts (present at baseline) left alone, not committed.
