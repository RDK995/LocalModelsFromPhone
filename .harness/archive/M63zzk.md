## M63zzk — A feature job's proposal is never rejected for a starting step the server put in itself from a saved feature check, and a "new" typecheck or lint scenario whose Givens name a project file that does not yet exist is not settled "keeps working" by running the command

Status: DONE

### Outcome

FR157 (AC155). Fix loop round 4's fix (FR137 step 4). Run 2026-11-08T03-38-33-579Z-9omrmd, diagnosis `.harness/evidence/e2e/2026-11-08T03-38-33-579Z-9omrmd/diagnosis.md`, its proposed fix parts 1-2 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). App code. Cause: job ec20072c ("Create React entry point and static screen layout") went stuck with "The model gave no usable scenario proposal in 3 attempts.": the untestable send-back was used, so putInFeatureChecks put the saved feature checks into each reply word for word, one holding the When `the contents of "src/main.tsx" are read` recorded in red_gate_given_errors; impossibleGiven checked the whole merged proposal, so every reply was rejected for a step the model could not change. Before that, settleScenariosByCommand set "Project compiles with the static layout in place" keeps_working because typecheck passed on the empty starter, though its Given names src/main.tsx and src/App.tsx, which the job creates; two keeps_working send-backs followed. Signals: none (one subsystem, the server jobs module C16: server/src/jobs/jobs.ts proposal loop ~line 3686-3710 (putInFeatureChecks, impossibleGiven ~line 479, openUntestableSendBack ~line 321, usedUntestableSendBack ~line 334), settleScenariosByCommand ~line 2206; server/src/jobs/settledCommandScenarios.ts commandSettledCandidates; tests beside server/src/http/jobsImpossibleGiven.test.ts and server/src/http/jobsSettledByCommand.test.ts (or a new jobs API test file); 1-2 production files; 2 worker tasks; one outcome: the job is no longer stuck on a check it cannot fix). Part 1: when feature checks were put in by code (send-back not open), impossibleGiven runs only on the model-written scenarios (those after the first job.feature_checks.length); when a put-in feature check holds a recorded impossible Given/When, the proposal attempts are not spent: untestable send-back unused -> it is opened with a reason naming the check and step; used -> stuck at once with a reason naming the feature check and its step. The rejection message says "Given" or "When" by keyword. Part 2: in the up-front settling, a candidate whose Givens name a quoted project file path (a quoted word with "/" or a file extension) missing from the untouched worktree is skipped (keeps new, no command run). Unchanged: FR155 for model-written scenarios and for rewrites while the send-back is open, the FR131 single send-back limit, attempt counts, the mislabel cap, every other check and hint, reply formats, the runner. Recon (planning): red_gate_given_errors is set in tests only by jobsImpossibleGiven.test.ts, whose jobs are not feature jobs with put-in checks; jobsSettledByCommand.test.ts Givens ("the project is set up") name no file; so no existing expect line should change; if building finds one, that is a FR137 stop. No existing expect line may change. Built red, green, refactor. Focused tests and server typecheck only (`cd server && bun run typecheck`; owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR157. Traces to: FR157, AC155, FR156, FR155, FR131, FR125, FR137.

### Architecture

C16

### As-Built

.harness/as-built/M63zzk.md — RECORDED; 6 of 12 files attributed, C16 (+C9 from untracked server/scripts/e2e-runner-package.test.ts, not M63zzk's), 1 edge; 1 claim mismatch (that untracked file)

### Acceptance Criteria

- [x] **M63zzk-AC1**: Through the job API with a scripted model, a feature job that has used its untestable send-back and whose saved feature check holds a When recorded in red_gate_given_errors gets a reply whose own scenarios are valid: the reply is not rejected for the put-in step, and the job does not spend 3 proposal attempts on the same rejection; it is made stuck at once with a reason naming the feature check and the step (AC155 (a), FR157 (1)).
- [x] **M63zzk-AC2**: Through the job API, the same put-in impossible step on a feature job that has not used its untestable send-back opens that send-back (reasons name the check and the step) so the check can be rewritten; a model-written scenario holding a recorded impossible When is still rejected, and the message says "When" (a Given says "Given") (AC155 (a), FR157 (1), (3)).
- [x] **M63zzk-AC3**: Through the job API, an approved new scenario whose When runs the project's typecheck command and whose Then only expects success, with a Given naming a quoted file (for example "src/main.tsx") missing from the untouched worktree, keeps its new label with no checks_settled_by_command event and no command run for it; the same scenario with no file-naming Given (or naming an existing file) is still settled keeps_working (AC155 (b), FR157 (2)).
- [x] **M63zzk-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the milestone's focused tests (jobsImpossibleGiven.test.ts, jobsSettledByCommand.test.ts, settledCommandScenarios.test.ts, jobsUntestableSendBack.test.ts, featureJobOwnChecks.test.ts, jobsMislabelSendBack.test.ts and any new test file, in foreground groups) pass with counts recorded (AC155 (c), FR157 (3)).

### Baseline

dc4a0d7e0a256d0e94e08a3638e2ab1e17332c1c on m63zzk-put-in-step-missing-file-settle

### Evidence

Tasks:
- T0 — Archive M63zzi detail (milestones.md over 400 lines): Cheap (haiku), BOUNDED_LOW_RISK; attempt 1 PASS; c8544df0; verifier: cmp exit 0, diff only M63zzi detail + Detail pointer, 3509 -> 3453 lines; .harness/evidence/M63zzk-T0-verifier.log
- T1 — Put-in feature check not checked for an impossible step with the model's scenarios; before the proposal call a put-in check holding a recorded step opens the untestable send-back (untestable_review_sent_back, checks_sent_back_untestable) if unused, else stuck at once (failing_check scenario_proposal) naming check and step; Given/When by keyword: Mid (sonnet), ORDINARY_IMPLEMENTATION; attempt 3 PASS; 1ebd0df7; verifier: 5/0 new, 18/0 existing, tsc 0; baseline jobs.ts -> 3 of 5 new tests fail; .harness/evidence/M63zzk-T1-verifier.log
- T2 — settleScenariosByCommand skips a candidate whose Givens name a quoted file (givenFilePaths: quoted word with / or extension) missing from the worktree; no command run when all skipped: Mid (sonnet), ORDINARY_IMPLEMENTATION; attempt 3 PASS; 7b928e69; verifier: 11/0 new, 13/0 existing, tsc 0; baseline jobs.ts -> 2 of 5 new tests fail; verifier flagged the extended import line in settledCommandScenarios.test.ts (no expect line; accepted); .harness/evidence/M63zzk-T2-verifier.log

Per criterion:
- M63zzk-AC1: server/src/http/jobsPutInImpossibleStep.test.ts 'M63zzk-AC1 send-back already used: the job is stuck at once naming the check and the step, with no proposal attempts spent' (fails on baseline jobs.ts); T1 1ebd0df7; .harness/evidence/M63zzk-T1-verifier.log
- M63zzk-AC2: server/src/http/jobsPutInImpossibleStep.test.ts 'M63zzk-AC2 send-back not yet used: it is opened ...' and 'M63zzk-AC2 a model-written scenario holding a recorded impossible When ... says When' (both fail on baseline) and the Given-message guard; T1 1ebd0df7; .harness/evidence/M63zzk-T1-verifier.log
- M63zzk-AC3: server/src/http/jobsSettledMissingFile.test.ts 'M63zzk-AC3' tests: missing file keeps new, no event, no command run; existing+missing still skipped (both fail on baseline); existing file only and no file-naming Given still settled; server/src/jobs/settledCommandScenarios.test.ts 'M63zzk givenFilePaths' tests; T2 7b928e69; .harness/evidence/M63zzk-T2-verifier.log
- M63zzk-AC4: git diff dc4a0d7e -- 'server/**/*.test.ts': only settledCommandScenarios.test.ts tracked-file change = import line extended with givenFilePaths plus added tests, no expect line changed or removed; new files jobsPutInImpossibleStep.test.ts, jobsSettledMissingFile.test.ts; typecheck 0; focused counts T1 5/0 + 18/0, T2 11/0 + 13/0 (task verifiers); reviewer reruns milestone validation

### Validation

- Milestone validation for the reviewer (run once): cd server && bun test src/http/jobsPutInImpossibleStep.test.ts src/http/jobsSettledMissingFile.test.ts src/jobs/settledCommandScenarios.test.ts && bun test src/http/jobsImpossibleGiven.test.ts src/http/featureJobOwnChecks.test.ts src/http/jobsUntestableSendBack.test.ts && bun test src/http/jobsSettledByCommand.test.ts src/http/jobsMislabelSendBack.test.ts && bun run typecheck; and git diff dc4a0d7e -- 'server/**/*.test.ts' (no changed or removed expect line) Focused tests only (owner 2026-10-18); no full suite.
- Task verifiers: T0 cmp 0; T1 5/0, 18/0, tsc 0; T2 11/0, 13/0, tsc 0.

### Review

- Cycle 1: PASS — tier Mid (sonnet), reason MID_ROUTED_TASK_IN_DIFF, diff dc4a0d7e..5da22f54; AC1-AC4 all PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; focused tests 16/0, 18/0, 13/0, typecheck clean; existing test files: only the settledCommandScenarios.test.ts import line extended, no expect line changed or removed; reviewer note (not a finding): AC1's fix checks before the model call, so no reply is requested, meeting AC1's substance; no report written (PASS); log .harness/evidence/M63zzk-review.log

### Review Cycles

0

### Follow-ups

- Planned 2026-11-08 from fix loop round 4 (FR137 step 4), run 2026-11-08T03-38-33-579Z-9omrmd, diagnosis fix_kind "code"; agreement FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- milestones.md is over 400 lines: archive older settled detail as T0 at the start of this milestone, as M63zzj T0 did.
- Next after DONE: the same test feature e2e-front-end-screen runs again per routine (5); not by this milestone.
- T1 checks a put-in feature check for a recorded impossible step before the proposal model call (allowed by the T1 packet), so in AC1 no reply is requested at all; the AC1 test asserts stuck reason, failing_check scenario_proposal, fewer than 3 proposal requests and 0 proposal_rejected events (verifier notes the bound is loose; the fix makes 0). Reviewer to judge against AC1's wording 'gets a reply whose own scenarios are valid'.
- T1's new send-back branch sets untestable_review_sent_back like FR130 but does not reset reviewNote/reviewReasons or reload the job (verifier: harmless, runs at attempt 1 before any review).
- While the untestable send-back is open, a rewrite keeping the same impossible step is still rejected per attempt (FR157 (3) unchanged), so the 3-attempt path can still run there.
- milestones.md is ~3453 lines after T0; a larger archiving pass is due (not this milestone's scope).

