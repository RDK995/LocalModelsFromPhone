## M63zzzzzzv — The TypeScript check menu can check a browser pop-up (an alert popped up with the text ..., no alert popped up), and a check step's text argument such as window.alert is no longer added to a task's file list

Status: DONE

### Outcome

FR258 (AC257). Fix loop round 1's fix (FR137 steps 3 and 4). Run 2026-11-20T07-13-30-430Z-6uslbh, diagnosis `.harness/evidence/e2e/2026-11-20T07-13-30-430Z-6uslbh/diagnosis.md`, both parts of the proposed fix as this one milestone (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: feature e2e-front-end-screen, job 3 of 3 (63d72f79) "Implement alert functionality" stuck with task_locked_check_same_failure: its approved scenario "Alert shows the input value after clicking submit" (open src/Screen.tsx, type "Hello World", click `button[type=submit]`, `Then the element "#alert-message" has the text "Hello World"`) failed twice with "the page has no element matching \"#alert-message\"" because the request asked for a `window.alert` pop-up, which puts nothing on the page; the worker built the pop-up (unit test with mocked window.alert passed). Real server idle. Cause in code: TYPESCRIPT_MENU (server/src/jobs/checkMenu.ts) and its step code (server/check-menu/typescript/ken-menu.steps.ts) have no step for a browser pop-up, so the scenario writer (qwen3.8:27b-q8_0) invented an on-page element. Second, smaller fault: plan acceptance recorded `plan_files_added: window.alert added to task 1` because collectFilePaths (server/src/jobs/settledCommandScenarios.ts ~72) considers every argument of a step, and the text blank of `the file {string} contains {string}` ("window.alert") matches FILE_EXTENSION. Fix: (1) append two Then entries to TYPESCRIPT_MENU: `an alert popped up with the text {string}` (blanks ["text"]) and `no alert popped up` (blanks []), meanings saying they check a browser pop-up (window.alert / confirm / prompt), not an element on the page; in ken-menu.steps.ts, when registerSimulatedPage sets up the simulated page (openComponent / openPage), replace window.alert, window.confirm and window.prompt with recorders keeping each message in order (confirm returns true, prompt its default or ""), record cleared in Before for each scenario; the text step passes when a recorded message equals the text (spaces collapsed, trimmed), else fails listing the recorded messages or saying none was shown; the no-alert step passes only when none was shown. Menu stays append-only; no existing phrase, meaning or step changes. The scenario review browser-objection set-aside (interactionDeps INTERACTION_STEP, jobs.ts ~6607) still sets aside a check of open/type/click plus a pop-up step. (2) in collectFilePaths, for a step whose phrase is a TYPESCRIPT_MENU or PYTHON_MENU entry, only arguments in a "path" or "pypath" blank are file paths (quoted text inside the phrase itself still considered as today); library steps and new_step text unchanged. (3) tests: menu step tests with a component calling window.alert(value) on submit (right text passes, wrong text fails listing "Hello World", no-alert fails; silent component passes no-alert; record cleared between scenarios); plan accept on this run's job 3 scenarios adds no window.alert to files, a path blank still adds its file. Existing test assertions: none to change (checked at planning: menu tests assert phrase membership, order of earlier entries and length >= 14, all kept by appending; no test of scenarioFilePaths / checkedFilePaths / plan-accept file adding expects a text-blank argument to be a file; the one text-as-path test, settledCommandScenarios.test.ts:43, is a new_step, unchanged). No known-good reply is out of date (no saved reply under .harness/e2e/known-good/ uses an alert or a text argument with a dot ending; no step's format or order changes).

Owns: FR258. Traces to: FR258, AC257, FR163, FR177, FR204, FR137, FR150. Depends on: M63zzzzzzu.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzzzzv.md` — RECORDED: C16, C9 observed; 6 of 125 files attributed; 0 edges; 3 claim mismatches (C9 via uncommitted e2e-runner-package.test.ts not claimed; ken-menu.steps.ts outside C16 Location server/src/jobs/; 120 untracked entries outside the commit range)

### Acceptance Criteria

- [x] **M63zzzzzzv-AC1**: Pop-up steps on the menu: TYPESCRIPT_MENU ends with `an alert popped up with the text {string}` (blanks ["text"]) and `no alert popped up` (blanks []), whose meanings say they check a browser pop-up (window.alert, confirm or prompt) and not an element on the page; every earlier entry is unchanged and in the same order; the menu step file defines both steps exactly once (AC257, FR258 (1)).
- [x] **M63zzzzzzv-AC2**: Pop-up steps work on the simulated page: through the menu step file run by the check runner, a component that calls window.alert(value) on submit, after `I type "Hello World" into ...` and `I click ...`, passes `an alert popped up with the text "Hello World"`, fails it with another text with a message listing "Hello World", and fails `no alert popped up`; a component that shows nothing passes `no alert popped up` and fails the text step with a message saying no alert was shown; confirm and prompt are recorded too; the record does not carry over to the next scenario; a check of open / type / click plus a pop-up step is still set aside as browser-free at scenario review (AC257, FR258 (1), (3)).
- [x] **M63zzzzzzv-AC3**: A text argument is not a file: for a menu step only "path" / "pypath" blank arguments are file paths in scenarioFilePaths / checkedFilePaths; acceptPlanReply on this run's job 3 plan reply with its approved scenarios (`the file "src/Screen.tsx" contains "window.alert"`) records no plan_files_added for window.alert and no task lists it; a scenario whose path blank names a missing file still has it added; library steps and new_step text keep today's detection (AC257, FR258 (2), (3)).
- [x] **M63zzzzzzv-AC4**: Git diff of existing test files from Baseline changes no expect line; no prompt, reply schema, existing menu phrase or meaning, check name or cap changed, KNOWN_REPAIRS unchanged and no known-good reply changed; this run's plan-replay and red-test fixtures are committed; server typecheck and the focused test groups pass with counts recorded (AC257).

### Baseline

9e9bfb43bbdb470850c0ab338e77d0be428387c2 on m63zzzzzzv-alert-check-steps

### Evidence

- T1 — pop-up check steps (AC1, AC2)   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS — commit ccc610a5. server/src/jobs/checkMenu.ts (two Then entries appended only), server/check-menu/typescript/ken-menu.steps.ts (recordPopups() from registerSimulatedPage; record cleared in Before), new server/src/jobs/checkMenuAlert.test.ts (cases a-h through the check runner; set-aside via usesInteractionSteps / isMenuInteractionScenario). Verifier: 31 pass 0 fail (checkMenuAlert, checkMenu, checkMenuPlainPageMenu, checkMenuStorage); 22 pass (jobsCheckMenu, scenarioReviewUnanswerableObjection, interactionDeps, interactionDepsPlainPage); planReplay 5 pass; redReplay 11 pass; typecheck exit 0. Log `.harness/evidence/M63zzzzzzv-T1-verifier.log`.
- T2 — text argument is not a file (AC3)   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS — commit 298f170c. server/src/jobs/settledCommandScenarios.ts (collectFilePaths: menu step arguments are files only in a path / pypath blank), new server/src/jobs/planAcceptAlertTextArg.test.ts (scenarioFilePaths / checkedFilePaths; acceptPlanReply on fixture 2026-11-20T07-13-30-430Z-6uslbh__63d72f79__plan-1.json adds no window.alert; missing path-blank src/Missing.tsx still added; library step and new_step unchanged). Verifier: 44 pass 0 fail (5 files); gateCorpus + planReplay + redReplay 177 pass; planReplay 5; redReplay 11; typecheck exit 0. Log `.harness/evidence/M63zzzzzzv-T2-verifier.log`.
- AC4: `git diff 9e9bfb43 -- '*.test.ts'` empty (both verifiers); the run's 8 fixtures are tracked (committed at planning); no fixture, known-good reply, KNOWN_REPAIRS, prompt or existing menu phrase changed.

### Validation

- `cd server && bun test src/jobs/checkMenu.test.ts src/jobs/checkMenuAlert.test.ts src/jobs/checkMenuPlainPageMenu.test.ts src/jobs/checkMenuStorage.test.ts`
- `cd server && bun test src/http/jobsCheckMenu.test.ts src/http/scenarioReviewUnanswerableObjection.test.ts src/jobs/interactionDeps.test.ts src/jobs/interactionDepsPlainPage.test.ts`
- `cd server && bun test src/jobs/planAcceptAlertTextArg.test.ts src/jobs/settledCommandScenarios.test.ts src/jobs/planAcceptNewScenarioFiles.test.ts src/jobs/taskPlanScenarioFiles.test.ts src/jobs/taskPlanCheckedFiles.test.ts`
- `cd server && bun test src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1 (whole milestone, diff 9e9bfb43..e221a226): PASS — tier Mid, model sonnet (MID_TASK_IN_DIFF: T1, T2 Mid/sonnet). AC1-AC4 all PASS. Findings 0 BLOCKER, 0 IMPORTANT, 1 OPTIONAL (misplaced trailing comment on the Before line in ken-menu.steps.ts, cosmetic). Reviewer re-ran the 5 validation groups: 31, 22, 44, 177 pass; typecheck exit 0. Log `.harness/evidence/M63zzzzzzv-review.log`.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-20 from fix loop round 1 (FR137 steps 3 and 4), run 2026-11-20T07-13-30-430Z-6uslbh, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"); both proposed parts (pop-up check steps, text argument not a file) plus regression tests as one milestone. 4 criteria; no complexity signals.
- Existing test assertions: none to change (checked at planning; see Outcome). Any existing expect line changing is a stop for the owner.
- Interpretation (recorded): the file-list fix uses the menu's own blank types (only "path" / "pypath" arguments are files) instead of the diagnosis's looks-like-a-path filter, which is narrower and keeps library steps as they are; confirm answers true and prompt its default so a component using them keeps running. New test file name src/jobs/checkMenuAlert.test.ts is a suggestion; the orchestrator may pick another.
- Fixtures: only this run's red and plan-replay fixtures committed at planning; other untracked fixtures and pre-existing untracked/modified files left alone (ownership unclear).
- Archived M63zzzzzzt to `.harness/archive/M63zzzzzzt.md` at the open of this phase (milestones.md 4952 -> 4899 lines: 65-line section replaced by a 12-line stub; archive 64 lines = section minus its trailing blank). The file stays over 400 lines: the rest are archived stubs plus M63zzzzzzu (protected, most recently settled), this milestone (active) and M64 (BLOCKED).
- T1 and T2 ran concurrently on disjoint files; each verifier was told the other's file set.
- Pre-existing untracked files outside .harness (e.g. server/src/jobs/orkerTurn.ts dated 2026-11-10, server/scripts/e2e-runner-package.test.ts dated 2026-11-07) left alone; not this milestone's.
- Review OPTIONAL (cycle 1): the Before line in server/check-menu/typescript/ken-menu.steps.ts carries a misplaced trailing comment (cosmetic, not fixed).
